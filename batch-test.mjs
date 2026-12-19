import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {review,readBulk,parsePaste,template,candidates,fromLine} from '../src/batch.ts'
import {prepare,blank} from '../src/lib.ts'
import Excel from 'exceljs'
const c=prepare(JSON.parse(readFileSync('public/catalog.json','utf8')))
const check=(text,d=blank())=>review(c,d,parsePaste(text))
const first=check('V02, 1\nV02,2')
assert.equal(first.errors,0)
assert.equal(first.lines[0].qty,3)
const d={...blank(),lines:first.lines}
for(const code of ['H07','B1-10-0050','unknown','501044000','V02,0','V02,1.5','H25','V02,-2']){
 const r=check('FIT-P-04,2\n'+code,d)
 assert.equal(r.errors,1,code)
 assert.equal(r.lines,d.lines)
}
assert.throws(()=>parsePaste('V02\n'.repeat(501)))
assert.equal(parsePaste('V02\n'.repeat(500)).length,500)
assert.equal(review(c,d,[{code:'V02',qty:1,unit:'GAL'}]).errors,1)
const hose='H25,1,,H25 | 120 in | VAL2 | FWD2 | IMG-72'
assert.equal(check(hose).errors,0)
assert.equal(review(c,blank(),check(hose).lines.map(fromLine)).errors,1)
assert.match(check('B1-8-060\n'+hose).entries[1].issue,/assembly/)
assert.equal(check('FIT-H-23,1,9768610,9768610 | dry | IMG-2').errors,0)
assert.ok(candidates(c,'501044000').length>1)
const wb=new Excel.Workbook()
await wb.xlsx.load(await (await template()).arrayBuffer())
const ws=wb.getWorksheet('Order')
ws.addRow(['V02',2]);ws.addRow(['FIT-P-04',3])
const file=async()=>new File([await wb.xlsx.writeBuffer()],'bulk.xlsx')
const valid=await file()
const r=review(c,blank(),await readBulk(valid,c))
assert.equal(r.errors,0);assert.deepEqual(r.lines.map(l=>l.qty),[2,3])
mkdirSync('outputs',{recursive:true})
writeFileSync('outputs/bulk.xlsx',Buffer.from(await valid.arrayBuffer()))
ws.getCell('B2').value={formula:'1+2',result:3}
await assert.rejects(async()=>readBulk(await file(),c),/formula/)
ws.getCell('B1').value='Unrelated'
await assert.rejects(async()=>readBulk(await file(),c),/Quantity/)
await assert.rejects(readBulk(new File(['a'],'test.xls'),c),/xlsx/)
console.log('Bulk, ambiguity, held, quantities, conflict, evidence reset and Excel tests passed')
