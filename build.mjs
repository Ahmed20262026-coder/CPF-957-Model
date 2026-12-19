import fs from 'node:fs/promises'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
await fs.mkdir('dist/server',{recursive:true})
await fs.cp('.openai','dist/.openai',{recursive:true})
await fs.cp('drizzle','dist/drizzle',{recursive:true})
const files=(await fs.readdir('outputs/full',{recursive:true,withFileTypes:true})).filter(x=>x.isFile()).map(x=>x.parentPath.replace('outputs/full','')+'/'+x.name).filter(x=>!x.endsWith('.zip')&&x!='/sw.js')
files.sort()
let hash=createHash('sha256')
for(const url of [...files].sort())if(url!=='/')hash.update(await fs.readFile('outputs/full'+url))
let sw=(await fs.readFile('scripts/sw.js','utf8')).replace('FILE_LIST',JSON.stringify(files.map(url=>url==='/index.html'?'/':url.replace(/\.html$/,'')))).replace('BUILD_VERSION',hash.digest('hex').slice(0,10))
await fs.writeFile('outputs/full/sw.js',sw)
const output='dist/client'
const PREPARE=(await fs.readFile('RELEASE','utf8').catch(()=> 'live')).trim()==='prepare'
const PROTECTED={}
const mime={glb:'model/gltf-binary',png:'image/png',webp:'image/webp',json:'application/json',html:'text/html; charset=utf-8',md:'text/markdown; charset=utf-8',txt:'text/plain; charset=utf-8',csv:'text/csv; charset=utf-8',zip:'application/zip',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pdf:'application/pdf'}
await fs.rm(output,{recursive:true,force:true})
await fs.mkdir(output+'/assets',{recursive:true})
for (const path of [...files,'/sw.js','/Source.zip']){
 const src='outputs/full'+path
 if(['/index.html','/mark.svg','/manifest.webmanifest','/sw.js'].includes(path)||path.startsWith('/assets/')){
  await fs.copyFile(src,output+path)
 }else{
  const b=await fs.readFile(src)
  const type=mime[path.split('.').at(-1)]
  if(!type)throw Error('Missing content type '+path)
  PROTECTED[path]=[createHash('sha256').update(b).digest('hex'),type,b.length]
 }
}
await fs.writeFile('outputs/manifest.json',JSON.stringify(PROTECTED))
PROTECTED['/release-catalog.json']=PROTECTED['/catalog.json']
await build({define:{INDEX:JSON.stringify(await fs.readFile(output+'/index.html','utf8')),PROTECTED:JSON.stringify(PROTECTED),PREPARE:JSON.stringify(PREPARE)},entryPoints:['server.ts'],format:'esm',platform:'browser',target:'es2022',bundle:true,minify:true,outfile:'dist/server/index.js'})
console.log('Worker build',PREPARE?'provisioning':'owner only',Object.keys(PROTECTED).length,'protected paths')
