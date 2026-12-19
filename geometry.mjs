import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {prepare} from '../src/lib.ts'
const c=prepare(JSON.parse(readFileSync('public/catalog.json')))
const data=readFileSync('public/equipment.glb'), geometry=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
let count=0,tris=0,match=0
const names=new Set()
geometry.scene.traverse(o=>{
 if(!o.isMesh)return
 count++;tris+=o.geometry.index.count/3
 const n=geometry.parser.json.nodes[geometry.parser.associations.get(o).nodes].name
 assert(!names.has(n));names.add(n);if(c.links[n]?.verified)match++
})
assert.equal(count,1630);assert.equal(c.groups.length,15)
assert.equal(c.hoses.length,106);assert.equal(c.valves.length,27)
for(const g of c.groups){assert(g.mesh.every(n=>names.has(n)));assert(c.find('',g.id).length>0,g.id)}
for(const t of [...c.hoses,...c.valves]){
 let m=c.tags[t];assert(names.has(m),t);assert(c.get(m));assert.equal(c.find(t)[0].id,c.get(m).id)
 if(c.valves.includes(t))assert(c.links[m].references.some(id=>c.byId[id].pn),t)
}
for(const p of c.items){
 assert(c.find(p.id).includes(p))
 if(p.verified){const l=c.add([],p,1);assert.equal(c.add(l,p,1).length,1)}else assert.throws(()=>c.add([],p,1))
}
assert.equal(c.find('H07')[0].verified,false)
assert.equal(c.find('V02')[0].pn,'554851000')
console.log({count,tris,match,tags:Object.keys(c.tags).length,groups:c.groups.length,records:c.items.length})
