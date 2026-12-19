import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {api,authorized} from '../api.ts'

const db=new DatabaseSync(':memory:')
db.exec('PRAGMA foreign_keys=ON;')
db.exec(readFileSync(new URL('../drizzle/0000_requests.sql',import.meta.url),'utf8'))
db.exec(readFileSync(new URL("../drizzle/0001_sync.sql",import.meta.url),"utf8"))
const objects=new Map()
let injectFailure=false
class Statement {
  constructor(sql,args=[]) { this.sql=sql; this.args=args }
  bind(...args) { return new Statement(this.sql,args) }
  first() { return db.prepare(this.sql).get(...this.args)??null }
  all() {
    const query=db.prepare(this.sql)
    if (query.columns().length!==0) return {results:query.all(...this.args),meta:{changes:0}}
    if (injectFailure && this.sql.includes('INTO order_events')) throw Error('Injected D1 failure')
    return {results:[],meta:{changes:query.run(...this.args).changes}}
  }
}
const env={
  DB:{
    prepare(sql){return new Statement(sql)},
    batch(stmts) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const results=stmts.map(x=>x.all())
        db.exec('COMMIT')
        return results
      } catch(e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  },
  BUCKET:{
    put(key,bytes) { objects.set(key,bytes);return {} },
    get(key) { return objects.has(key)?{body:objects.get(key)}:null },
    delete(key) {objects.delete(key)}
  }
}
import {createServer} from 'vite'
const catalog=JSON.parse(readFileSync('data/server.json','utf8'))
const server=await createServer({server:{host:'127.0.0.1',port:Number(process.argv[process.argv.indexOf('--port')+1])||5173,strictPort:true},plugins:[{
 name:'local-sqlite',configureServer(s){s.middlewares.use(async(req,res,next)=>{
  if(!req.url.startsWith('/api/'))return next()
  const chunks=[];for await (const chunk of req)chunks.push(chunk)
  const headers=new Headers({'oai-authenticated-user-id':'preview','oai-authenticated-user-email':'owner@preview.local','content-type':'application/json','origin':'http://localhost'})
  const response=await api(new Request('http://localhost'+req.url,{headers,method:req.method,...(chunks.length?{body:Buffer.concat(chunks)}:{})}),env,catalog)
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()))
 })}
}]})
await server.listen()
server.printUrls()
