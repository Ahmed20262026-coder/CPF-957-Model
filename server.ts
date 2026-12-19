import {api} from './api.ts'
import {ensureOwner} from './owner.ts'
import items from './data/server.json'
declare const INDEX:string
declare const PROTECTED:Record<string,[string,string,number]>
declare const PREPARE:boolean
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','cross-origin-resource-policy':'same-origin'}
const stop=(status:number)=>Response.json({error:status===401?'Sign in with the site owner account.':'Resource unavailable.'},{status,headers})
const digest=async (b:ArrayBuffer)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('')
async function initialize(req:Request,env:any){
 if(!await ensureOwner(env))return stop(409)
 const health=await env.DB.prepare('select count(*) as n from order_requests').first()
 const sample=crypto.randomUUID(),k='acceptance/'+sample
 try{
  await env.BUCKET.put(k,sample)
  const result=await env.BUCKET.get(k)
  if(!result||await result.text()!==sample)return stop(503)
 }finally{await env.BUCKET.delete(k)}
 if(await env.BUCKET.get(k))return stop(503)
 return Response.json({owner:true,requests:health.n,storage:true},{headers})
}
export default {
 async fetch(req:Request,env:any) {
  const path=new URL(req.url).pathname
  const owner=!!env.CBF_OWNER_ID && req.headers.get('oai-authenticated-user-id')?.trim()===env.CBF_OWNER_ID && !!req.headers.get('oai-authenticated-user-email')
  if(path.startsWith('/api/')){
   if(!owner)return stop(401)
   if(path==='/api/role')return stop(403)
   return api(req,env,items)
  }
  if ((path==='/'||path==='/index.html')&&req.method==='GET')return new Response(INDEX,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-cache'}})
  // Only the preparation build can populate immutable, manifest-locked objects.
  // Provisioning never grants a visitor identity or access to the request API.
  const provision=PREPARE && env.CBF_STAGE_TOKEN?.length>=48 && req.headers.get('x-cbf-release')===env.CBF_STAGE_TOKEN
  if(PREPARE && provision && req.method==='POST'&&path==='/__initialize')return initialize(req,env)
  const file=PROTECTED[path]||PROTECTED[path+'.html']
  if(file){
   if(!owner&&!provision)return stop(401)
   const [hash,type,size]=file, key='cbf-r06/'+hash
   if(PREPARE&&provision&&req.method==='POST'){
    if(Number(req.headers.get('content-length'))>size)return stop(413)
    const b=await req.arrayBuffer()
    if(b.byteLength!==size||await digest(b)!==hash)return stop(422)
    await env.BUCKET.put(key,b,{httpMetadata:{contentType:type}})
    return new Response(null,{status:204,headers})
   }
   if(!['GET','HEAD'].includes(req.method))return stop(405)
   const o=req.method==='HEAD'?await env.BUCKET.head(key):await env.BUCKET.get(key)
   if(!o||o.size!==size)return stop(503)
   return new Response(req.method==='HEAD'?null:o.body,{headers:{...headers,'content-type':type,'content-length':String(size),'x-content-sha256':hash}})
  }
  if(env.ASSETS&&(path.startsWith('/assets/')||['/mark.svg','/sw.js','/manifest.webmanifest'].includes(path)))return env.ASSETS.fetch(req)
  return stop(404)
 }
}
