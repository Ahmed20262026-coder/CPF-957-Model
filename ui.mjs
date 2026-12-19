import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {api} from '../api.ts'

const db=new DatabaseSync(':memory:')
db.exec('PRAGMA foreign_keys=ON;')
db.exec(readFileSync(new URL('../drizzle/0000_requests.sql',import.meta.url),'utf8'))
db.exec(readFileSync('drizzle/0001_sync.sql','utf8'))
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
import {JSDOM} from 'jsdom'
import {build} from 'esbuild'
const b=await build({entryPoints:['src/main.tsx'],bundle:true,format:'iife',target:'es2022',loader:{'.css':'empty'},define:{'import.meta.env.PROD':'false','process.env.NODE_ENV':'"production"'},write:false,plugins:[{name:'viewport-adapter',setup(x){x.onResolve({filter:/^\.\/viewer$/},()=>({path:'viewer',namespace:'qa'}));x.onLoad({filter:/.*/,namespace:'qa'},()=>({contents:'export async function createViewer(el,url,pick){ window.pick=pick;return new Proxy({},{get:(target,key)=>key==="then"?undefined:(...args)=>window.actions.push([key,...args])}) }'}))}}]})
const cat=JSON.parse(readFileSync('public/catalog.json','utf8'))
const server=JSON.parse(readFileSync('data/server.json','utf8'))
const {window:w}=new JSDOM('<div id="root"></div>',{url:'https://field.test',runScripts:'outside-only',pretendToBeVisual:true})
const doc=w.document
w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
w.HTMLDialogElement.prototype.close=function(){this.open=false}
w.actions=[]
w.fetch=async(path,o={})=>{
 if(path==='/catalog.json')return Response.json(cat)
 return await api(new Request('https://field.test'+path,{...o,headers:{...o.headers,origin:'https://field.test','oai-authenticated-user-id':'user1','oai-authenticated-user-email':'qa@example.test'}}),env,server)
}
global.window=w;global.document=doc
const {fireEvent}=await import('@testing-library/dom')
const find=selector=>doc.querySelector(selector)
const wait=(n=40)=>new Promise(r=>setTimeout(r,n))
const button=t=>[...doc.querySelectorAll('button')].find(e=>e.textContent.trim()===t||e.title===t)
const click=async x=>{const el=typeof x==='string'?button(x):x;assert(el,'No button: '+x);assert(!el.disabled,x+' disabled');fireEvent.click(el);await wait()}
const fill=async(el,v)=>{assert(el);fireEvent.change(el,{target:{value:v}});await wait()}
const item=id=>cat.items.find(p=>p.id===id)
const radios=()=>[...doc.querySelectorAll('.makers input[type=radio]')]
const proof=()=>find('.partbody input[placeholder="Enter the installed marking"]')
const buy=()=>find('.details .buy button.primary')
const inspect=async(id)=>{
 await fill(find('.query input'),id)
 await click([...doc.querySelectorAll('button.record')].find(row=>row.querySelector('small')?.textContent.includes(' · '+id)))
 assert.equal(find('.partbody h2').textContent,item(id).name)
}
try{
 w.eval(b.outputFiles[0].text)
 for(let i=0;i<100 && !w.pick;i++)await wait(40);await wait(200)
 assert.equal(doc.querySelectorAll('.assembly').length,15)
 await click('Explode');assert(find('input[type=range]'))
 await click('Reset view')
 await click(find('.quick button'));assert.equal(doc.querySelectorAll('.result').length,106)
 await click([...doc.querySelectorAll('.result')].find(el=>el.querySelector('b')?.textContent==='H07'));assert(find('.buy button.primary').disabled)
 assert.equal(buy().textContent,'On hold')
 assert.equal(radios().length,0,'Held references must not become selectable')
 assert(find('.partbody').textContent.includes(item('H07').reason))
 await click('Reset view')
 await click(find('.quick button:last-child'));assert.equal(doc.querySelectorAll('.result').length,27)
 await click('Reset view')
 await fill(find('.search input'),'V02')
 await click(find('.result'))
 assert(find('.partbody').textContent.includes('554851000'))
 assert.equal(find('.partbody select').value,'06 12N 6in 02')
 await click(find('.partbody .ref'));assert(find('.source img').src.endsWith('p24.webp'));await click('Close')
 await click('Add to cart');await click('Add to cart')
 await click(find('.partbody .result'));assert(find('.partbody').textContent.includes('445585000'));await click('Add to cart')
 await click(find('.cart'));assert.equal(doc.querySelectorAll('.order .item').length,2)
 assert.equal(find('.order .quantity input').value,'2')
 const fields=doc.querySelectorAll('.order form input')
 await fill(fields[3],'000900');await fill(fields[4],'Test base')
 await click('Submit for review');for(let i=0;i<80&&button('Confirm submission')?.disabled;i++)await wait();await click('Confirm submission');for(let i=0;i<80&&!button('Mark reviewed');i++)await wait()
 assert(find('.drawer header').textContent.includes('Submitted'),find('.drawer').textContent.slice(-190))
 await click('Mark reviewed');for(let tries=0;tries<100&&!button('Approve');tries++)await wait()
 assert(button('Approve').disabled)
 await click('Close');await click('Parts catalog')
 await fill(find('.query input'),'554851000')
 await click(find('button.record'));await click('Show in 3D')
 await click('Account and settings');await click('Dark theme');assert.equal(doc.body.dataset.theme,'dark')
 await click(find('.modal button[title="Close"]'))

 // Use a model pick and two hose locations that share a supplier code.
 const h1=item('S01'),h2=item('S02')
 assert.deepEqual(h1.options[0],h2.options[0])
 w.pick(h1.meshes[0]);await wait()
 assert.equal(find('.partbody h2').textContent,h1.name)
 assert.equal(radios().length,h1.options.length)
 assert(buy().disabled)
 await click(radios()[0]);await click(buy())
 await click(radios()[1]);await click(buy())
 assert.match(find('.toast').textContent,/different option/i)
 w.pick(h2.meshes[0]);await wait()
 assert(buy().disabled && !radios().some(r=>r.checked))
 await click(radios()[0]);await click(buy())
 assert.equal(find('.cart b').textContent,'1')
 await click('Parts catalog')
 for(const status of ['reviewed','hold','release','confirm','choice','followup','reference','inspect']) {
   await fill(find('select[aria-label="Filter records"]'),status)
   const expected=cat.items.filter(p=>status==='reviewed'?p.originalReview:status==='followup'?p.followup&&!p.adjacent:status==='inspect'?p.followup&&['confirm','choice','hold'].includes(p.decision):p.decision===status).length
   if(status==='reviewed')assert.equal(expected,344)
   assert(find('.sheet .heading p').textContent.startsWith(expected+' of '+cat.items.length+' records'))
 }
 await fill(find('select[aria-label="Filter records"]'),'all')
 const confirm=item('B1-2-040'),rim=item('B1-4-0020'),release=item('B1-11-0020')
 await inspect(confirm.id)
 assert(buy().disabled && proof() && radios().length===0)
 for(const token of ['yes','confirmed']){await fill(proof(),token);assert(buy().disabled)}
 const trailerProof='QA-BPW-019'
 await fill(proof(),'  '+trailerProof+'  ');await click(buy())
 await inspect(rim.id)
 assert.equal(proof().value,'')
 assert.equal(radios().length,rim.options.length)
 const rimProof='QA rim 14908 22.5'
 await fill(proof(),rimProof);assert(buy().disabled)
 await click(radios()[1]);assert(!buy().disabled)
 await fill(proof(),'');assert(buy().disabled)
 await fill(proof(),rimProof);await click(buy())
 await inspect(release.id)
 assert(!proof() && radios().length===0)
 await click(buy())
 await click(find('.cart'))
 const cartItems=doc.querySelectorAll('.order .item')
 assert.equal(cartItems.length,4)
 assert.equal(find('.order .quantity input').value,'2')
 for(const word of ['S01','S02',h1.options[0].mpn]) assert(cartItems[0].textContent.includes(word))
 assert(cartItems[1].textContent.includes(trailerProof))
 assert(cartItems[2].textContent.includes(rim.options[1].mpn) && cartItems[2].textContent.includes(rimProof))
 const second=doc.querySelectorAll('.order form input')
 await fill(second[3],'QA-002');await fill(second[4],'Test base')
 await click('Submit for review');for(let i=0;i<80&&button('Confirm submission')?.disabled;i++)await wait();await click('Confirm submission');for(let i=0;i<80&&!button('Mark reviewed');i++)await wait()
 assert.match(find('.drawer header').textContent,/Submitted/)
 const submitted=(await (await w.fetch('/api/state')).json()).orders.find(o=>o.workOrder==='QA-002')
 assert.deepEqual(submitted.history[0].selections,[
   {id:h1.id,option:h1.options[0]},
   {id:confirm.id,evidence:trailerProof},
   {id:rim.id,option:rim.options[1],evidence:rimProof}
 ])
 assert.deepEqual(submitted.lines[0].locations,['S01','S02'])
 assert.equal(submitted.lines[3].id,release.id)
 await click('Repeat order')
 assert.equal(doc.querySelectorAll('.batchrow').length,4)
 assert.equal(doc.querySelectorAll('.batchrow.fix').length,2)
 assert(find('.commit button').disabled)
 assert.equal(JSON.parse(w.localStorage.getItem('draft-user1')).lines.length,0)
 for(const field of doc.querySelectorAll('.batchrow input[maxlength="120"]'))await fill(field,'NEW-UNIT-009')
 await click(find('.commit button'))
 assert.equal(JSON.parse(w.localStorage.getItem('draft-user1')).lines.length,4)
 await click('Save as kit')
 await fill(find('[aria-label="Kit name"]'),'Workshop checks')
 await click('Save kit')
 assert(!w.localStorage.getItem('draft-user1-kits').includes('NEW-UNIT'))
 await click(find('.rowtools .btn:last-child'))
 await fill(find('.item input[maxlength="300"]'),'Do not omit')
 await click(find('[title="Remove"]'))
 await click('Undo removal')
 assert([...doc.querySelectorAll('.item input[maxlength="300"]')].some(el=>el.value==='Do not omit'))
 assert.equal(doc.querySelectorAll('.order .item').length,4)
 await click(find('.baskethero .actions button'))
 assert.equal(doc.querySelectorAll('.supply').length,1)
 await click('Maintenance kits')
 assert(find('.repeatrow').textContent.includes('Workshop checks'))
 await click('Review kit')
 assert.equal(doc.querySelectorAll('.batchrow').length,4)
 assert.equal(doc.querySelectorAll('.batchrow.fix').length,2)
 console.log('Repeat, evidence reset, favorites, kit save/review and undo passed')
 console.log('React DOM passed with the in-memory API and an isolated renderer adapter. Controls, tags, source page, valve, actuator, submission, review, self-approval guard, search, theme, all review filters, blocked and released parts, supplier conflict, combined locations, equipment markings, history and copying a request.')
}catch(e){console.log(doc.body.textContent.slice(-360));throw e}finally{w.close()}
