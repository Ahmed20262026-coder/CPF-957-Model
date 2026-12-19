import {checkProof} from './examples.mjs'
import {exportMaster, exportOrder, importOrder} from '../src/exports.ts'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import Excel from 'exceljs'

const version='R06-1.2'
const {items}=JSON.parse(await fs.readFile('public/catalog.json','utf8'))
const previous=items.filter(p=>!p.decision)
const rows=d=>items.filter(p=>p.decision===d)
const choices=rows('choice'), confirmed=rows('confirm'), held=rows('hold').concat(rows('reference'))
const released=rows('release'), allowed=items.filter(p=>!held.includes(p))
const count={
  catalog:items.length,previous:previous.length,release:released.length,
  choice:choices.length,confirm:confirmed.length,hold:rows('hold').length,reference:rows('reference').length,
  both:choices.filter(p=>p.prompt).length,options:choices.flatMap(p=>p.options).length,
  unconditional:items.filter(p=>p.verified).length,eligible:allowed.length
}
console.log('Catalog',version,count)
assert.equal(count.catalog,758)
assert.equal(items.filter(p=>!p.originalReview).length,414)
assert.equal(items.filter(p=>p.followup&&!p.adjacent).length,61)
assert.equal(count.unconditional+count.confirm+count.choice+count.hold+count.reference,758)
assert.equal(count.eligible+held.length,758)
assert.deepEqual([count.unconditional,count.choice,count.confirm,count.hold,count.reference],[526,113,77,35,7])
console.log('Blocked breakdown',rows('hold').length,'held',rows('reference').length,'reference only')
assert.equal(new Set(items.map(p=>p.id)).size,items.length)
for(const p of items){
  assert.equal(p.verified,!p.decision||p.decision==='release',p.id)
  if(p.decision)assert(p.reason&&p.parts&&p.maintenance,p.id)
  if(p.decision==='confirm')assert(p.prompt,p.id)
}
await fs.mkdir('outputs',{recursive:true})
async function save(f){
  await fs.writeFile('outputs/'+f.name,new Uint8Array(await f.arrayBuffer()))
  console.log(f.name,f.size)
  return f
}
async function workbook(file){
  const wb=new Excel.Workbook()
  await wb.xlsx.load(await file.arrayBuffer())
  return wb
}
const body=async f=>Buffer.from((await f.text()).split('\r\n\r\n')[1],'base64').toString('utf8')
// Read the sample's text streams without rendering or saving the request to a server.
async function pdfText(file){
  const raw=Buffer.from(await file.arrayBuffer()).toString('latin1')
  assert(raw.startsWith('%PDF-'))
  const stream=/stream\r?\n([\s\S]*?)\r?\nendstream/g
  let text=''
  for(const [,chunk] of raw.matchAll(stream)){
    try {
      const inflated=inflateSync(Buffer.from(chunk,'latin1')).toString('latin1')
      if(inflated.includes('BT\n'))text+=inflated.split('\n').filter(line=>line.endsWith(') Tj')).join('\n')
    }catch{ /* embedded image */ }
  }
  return text
}
const choice=choices.find(p=>!p.prompt&&!p.followup), both=choices.find(p=>p.prompt&&!p.followup)
const line=p=>({id:p.id,qty:1,locations:[p.id],
  ...(p.decision==='choice'?{option:p.options[0]}:{}),
  ...(p.prompt?{evidence:checkProof(p,1)}:{})})
const o={id:'REQ-957-01234',requester:'N. John',status:'Approved',created:new Date().toISOString(),
  equipment:'CBF-957',serial:'SN-0059562',location:'Workshop 4',workOrder:'0009076',costCenter:'00001320',
  priority:'Urgent',required:'2027-01-31',comments:'Confirm fit before release.',version,
  lines:[choice,both,confirmed[0],released[0]].map(line),
  history:[{date:'2026-12-19',by:'J.Smith',action:'review',note:'Checked.'}]}
const one=l=>({...o,lines:[l]})
const testOrder=async (format,l)=>exportOrder(format,one(l),items)
const shot='data:image/png;base64,'+(await fs.readFile('public/images/00.png')).toString('base64')
for(const format of ['pdf','pick','email']){
  const file=await save(await exportOrder(format,o,items,format==='pdf'?shot:null))
  const text=format==='email'?await body(file):await pdfText(file)
  for(const value of [version,both.options[0].mfr,both.options[0].mpn,o.lines[1].evidence])assert(text.includes(value),format+' missing '+value)
  assert(!text.includes(both.options[1].mpn),'Unselected maker number on '+format)
}
const draft={...o,status:'Draft',id:'DRAFT',lines:allowed.slice(0,33).map(line)}
assert((await pdfText(await save(await exportOrder('pdf',draft,items)))).includes('DRAFT / REVIEW ONLY'))

const file=await save(await exportOrder('xlsx',o,items))
assert.deepEqual(await importOrder(file,items),o)
assert.deepEqual(await importOrder(file),o)
const wb=await workbook(file)
const audit=wb.getWorksheet('Line audit')
assert.equal(audit.getCell('E5').value,both.options[0].mfr)
assert.equal(audit.getCell('F5').value,both.options[0].mpn)
assert.equal(audit.getCell('F5').numFmt,'@')
assert.equal(audit.getCell('H5').value,o.lines[1].evidence)
assert.equal(audit.getCell('J5').value,both.maintenance)
assert.equal(wb.getWorksheet('_app').state,'veryHidden')
const legacy={...o,version:'R06-1.0',lines:previous.map(line)}
assert.deepEqual(await importOrder(await exportOrder('xlsx',legacy,items),items),legacy)
await assert.rejects(()=>exportOrder('email',{...legacy,lines:[line(released[0])]},items))
const full={...draft,lines:allowed.map(line)}
assert.deepEqual(await importOrder(await exportOrder('xlsx',full,items),items),full)
const forged=structuredClone(o)
delete forged.lines[1].evidence
wb.getWorksheet('_app').getCell('A1').value=JSON.stringify(forged)
const edited=new File([await wb.xlsx.writeBuffer()],'altered.xlsx')
await assert.rejects(()=>importOrder(edited,items),/4–120/)

for(const p of choices){
  const selected=line(p)
  await assert.rejects(()=>testOrder('email',{...selected,option:undefined}),/manufacturer/)
  for(const option of p.options){
    const text=await body(await testOrder('email',{...selected,option,...(p.prompt?{evidence:checkProof(p,1,option)}:{})}))
    assert(text.includes(option.mfr)&&text.includes(option.mpn),p.id)
  }
}
for(const p of items.filter(p=>p.prompt)){
  for(const evidence of [undefined,'abc','confirmed','x'.repeat(121)]){
    await assert.rejects(()=>testOrder('email',{...line(p),evidence}),/4–120/)
  }
}
for(const p of held)await assert.rejects(()=>testOrder('email',line(p)),/on hold/)
for(const format of ['xlsx','pdf','pick','email','csv']){
  for(const l of [
    line(held[0]),{...line(both),option:{...both.options[0],mpn:'UNLISTED'}},
    {...line(both),evidence:undefined},{...line(both),option:undefined},
    {...line(choice),evidence:'UNSUPPORTED'},{...line(confirmed[0]),option:both.options[0]}
  ])await assert.rejects(()=>testOrder(format,l))
}

// Positive SAP fixtures are temporary copies. The live catalog has no assigned SAP materials.
const sap={plant:'0010',storageLocation:'0004',purchasingGroup:'072',decimalComma:true}
const sitePart={...previous.find(p=>p.uom==='FT'),sap:'00000000',pn:'00023000'}
const test=one({...line(sitePart),qty:2.5})
await assert.rejects(()=>exportOrder('csv',o,items,null,sap),/Map SAP materials/)
await assert.rejects(()=>exportOrder('csv',{...test,status:'Submitted'},[sitePart],null,sap),/approved/)
await assert.rejects(()=>exportOrder('csv',{...test,workOrder:'=1+2'},[sitePart],null,sap),/unsafe/)
await assert.rejects(()=>exportOrder('csv',{...test,version:'R06-1.0'},[sitePart],null,sap),/current catalog/)
const pr=await save(await exportOrder('csv',test,[sitePart],null,sap))
assert((await pr.text()).includes('00000000;;2,5;FT;31.01.2027;0010;0004;072'))
const pm=await save(await exportOrder('csv',test,[sitePart],null,{...sap,mode:'components',itemCategory:'L',operation:'0010'}))
assert((await pm.text()).includes(';2,5;FT;L;0010;0004;0010'))
const codes=(await workbook(await exportOrder('xlsx',test,[sitePart]))).getWorksheet('Order')
assert.equal(codes.getCell('D11').value,'00023000')
assert.equal(codes.getCell('E11').value,'00000000')
assert.equal(codes.getCell('G11').value,2.5)

const master=await exportMaster(items)
assert.equal(master.name,'CBF-957-Catalog-'+version+'.xlsx')
const book=await workbook(master)
const review=book.getWorksheet('Release audit')
assert.equal(review.rowCount,items.length+3)
assert.equal(book.getWorksheet('Field review').rowCount,81)
for(const [i,p] of items.entries()){
  const row=review.getRow(i+4)
  assert.equal(row.getCell(1).value,p.id)
  assert.equal(row.getCell(3).value,p.decision||'release')
  if(p.decision){
    assert.equal(row.getCell(6).value,p.reason,p.id)
    assert.equal(row.getCell(7).value,p.parts,p.id)
    assert.equal(row.getCell(8).value,p.maintenance,p.id)
    assert.equal(row.getCell(9).text,(p.mpages||[]).join(', '),p.id)
  }
  if(p.prompt)assert.equal(row.getCell(5).value,p.prompt)
  if(p.decision==='choice')for(const option of p.options)assert(row.getCell(4).text.includes(option.mpn))
}
await save(master)
console.log('Verified release audit, selection and evidence, workbook round trips, legacy records, PDF, picking list, email and guarded SAP fixtures.')
