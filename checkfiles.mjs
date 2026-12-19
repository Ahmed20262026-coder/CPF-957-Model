import {readFileSync as read,existsSync as has,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import worker from '../dist/server/index.js'
const r=await worker.fetch(new Request('https://portal.test/'),{})
assert.equal(await r.text(),read('outputs/full/index.html','utf8'))
assert.equal((await worker.fetch(new Request('https://portal.test/api/state'),{})).status,401)
const z=await JSZip.loadAsync(read('outputs/full/Source.zip'))
for(const f of JSON.parse(read('outputs/full/resources.json')))z.file('public/'+f,read('outputs/full/'+f))
for(const f of ['public/catalog.json','public/equipment.glb','src/main.tsx','src/orders.tsx','src/viewer.ts','src/exports.ts','scripts/test.mjs','package-lock.json','.openai/hosting.json','public/Master-catalog.xlsx','README.md'])assert(z.file(f),f)
for(const [k,v] of Object.entries(z.files))if(!v.dir)assert((await v.async('nodebuffer')).equals(read(k)),k)
for(const m of read('src/orders.tsx','utf8').split('const guides=')[1].split('\n')[0].matchAll(/,'([^']+\.[a-z]+)'/g))assert(has('outputs/full/'+m[1]),m[1])
console.log('Verified built Worker shell, anonymous denial, source reconstruction, asset integrity and guide links.')
