import {readFileSync as read,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {prepare,ready,version,hasRoute} from '../src/lib.ts'
import {validatedLines} from '../api.ts'
import {checkProof} from './examples.mjs'
const c=prepare(JSON.parse(read('public/catalog.json')))
const db=JSON.parse(read('data/server.json'))
const main=c.find('','','followup'),extra=c.find('','','adjacent')
assert.deepEqual([main.length,extra.length,c.find('','','inspect').length,c.find('','','reviewed').length],[61,17,68,344])
const index=c.byId
for(const rows of [main,extra]){
 const counts=['release','choice','confirm','reference','hold'].map(d=>rows.filter(p=>p.decision===d).length)
 assert.deepEqual(counts,rows===main?[3,1,22,7,28]:[0,0,10,0,7])
 for(const p of rows){
  const f=p.followup
  assert(f.check&&f.reason&&f.sources.length&&f.evidence)
  assert.equal(f.verdict,p.decision)
  if(p.relatedId&&p.decision==='reference'){assert(hasRoute(index[p.relatedId]));assert.notEqual(p.id,p.relatedId)}
  for(const s of f.sources){if(s.url)assert.equal(new URL(s.url).protocol,'https:')}
  for(const n of p.mpages)assert(existsSync('public/drawings/m'+n+'.webp'))
  if(!hasRoute(p))continue
  const o=p.decision==='choice'?p.options[0]:undefined
  const e=p.prompt?checkProof(p,1,o):undefined
  assert(ready(p,o,e,1),p.id)
  const line=c.add([],p,1,p.id,o,e)
  assert.equal(validatedLines(line,db,version)[0].id,p.id)
  if(rows===main)assert.throws(()=>validatedLines(line,db,'R06-1.1'))
 }
}
for(const p of c.items.filter(p=>p.verified||p.decision==='choice'||p.decision==='confirm'))assert(p.uom&&p.id)
function fail(id,proof){
 const p=index[id],o=p.decision==='choice'?p.options[0]:undefined
 assert(!ready(p,o,proof,1),id+' accepted '+proof)
 assert.throws(()=>validatedLines([{id,qty:1,option:o,evidence:proof}],db,version))
}
for(let i=25;i<=32;i++){
 const p=index['H'+i],n=p.hoseInches
 assert.equal(p.mfr,'Aeroquip')
 assert.equal(n,[25,26,29,30].includes(i)?120:36)
 for(const proof of ['H00 | '+n+' in | P1 | P2 | IMG1',p.id+' | '+(n+1)+' in | P1 | P2 | IMG1',p.id+' | '+n+' in | P1 | P1 | IMG1',p.id+' | '+n+' in | P1 | P2 | unknown'])fail(p.id,proof)
}
for(const [k,e] of [['FIT-AL-10','37 | ABC | DOC1'],['FIT-AL-10','45 | R225-0606-040404B | DOC2'],['FIT-H-23','9833485 | filled | IMG2'],['FIT-H-23','9768610 | filled | IMG3'],['BBPW-76-440','18 mm | IMG4'],['BBPW-76-460','M136x2.5 | IMG5'],['BBPW-76-510','M10x18 | IMG6'],['B1-17-0060','25 | DOC7']])fail(k,e)
let pair=[]
for(const id of ['H25','H26'])pair=c.add(pair,index[id],1,id,undefined,checkProof(index[id]))
assert.equal(pair.length,2)
assert.deepEqual(validatedLines(pair,db,version),pair)
const oldH05=db.find(r=>r.id==='H05').prior
const legacy=[{id:'H05',qty:1,option:oldH05.options[0]}]
assert.equal(validatedLines(legacy,db,'R06-1.1')[0].id,'H05')
assert.throws(()=>validatedLines(legacy,db,version))
for(const name of ['Field-checklist','Related-checklist'])assert(read('public/'+name+'.pdf').includes(Buffer.from('/AcroForm')))
for(const [name,count] of [['Review-344',344],['Review-61',61],['Related-checks',17]]){
 const html=read('public/'+name+'.html','utf8')
 assert.equal((html.match(/<article /g)||[]).length,count)
 for(const [,href] of html.matchAll(/href="(\/[^"#]+)"/g))assert(existsSync('public'+href)||existsSync('public'+href+'.html'),href)
}
console.log('61 holds plus 17 related records checked. Invalid tag, length, port, thread, gauge, cut quantity, stale selection and seat evidence blocked. All verified links exist.')
