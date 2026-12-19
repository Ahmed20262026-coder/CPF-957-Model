import {fieldError} from './src/inspection.ts'
/** Sites Worker. Apply schema.sql once as a D1 migration.
 * Keep the Site owner-private until the owner has opened it to initialize access.
 * Only the trusted Sites gateway may populate the identity headers.
 */
export const VERSION = 'R06-1.2'
export const PREVIOUS_VERSION = 'R06-1.0'
const ROLES = ['pending','technician','engineer','supervisor','warehouse','procurement','admin'] as const
type Role = (typeof ROLES)[number]
type Member = { id:string; email:string; role:Role }
type Env = {DB:any; BUCKET:any}
type RecordMap = Record<string,any>
type Upload = {name:string; bytes:Uint8Array; type:string; key:string}
const MAX_FILE = 2 * 1024 * 1024
const MAX_DATA = 256 * 1024
const PRIVATE = {
  'cache-control':'private, no-store',
  'x-content-type-options':'nosniff',
  'cross-origin-resource-policy':'same-origin',
}
class Failure extends Error {
  status:number
  constructor(status:number,message:string) { super(message); this.status = status }
}
function fail(status:number,message:string):never { throw new Failure(status,message) }
function json(value:unknown,status=200) {
  return Response.json(value,{status,headers:PRIVATE})
}
function record(data:unknown):RecordMap {
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail(400,'Expected a JSON object.')
  return data as RecordMap
}
function field(raw:unknown,key:string,max:number,required=false) {
  if (raw == null && !required) return ''
  if (typeof raw !== 'string' || raw.length>max || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(raw))
    fail(400,'Invalid '+key+'.')
  const s = raw.trim()
  if (required && !s) fail(400,'Enter '+key+'.')
  return s
}
function statement(db:any,sql:string,...args:any[]) {
  const prepared=db.prepare(sql)
  return args.length ? prepared.bind(...args) : prepared
}
function identity(request:Request) {
  const id=request.headers.get('oai-authenticated-user-id')?.trim()
  const email=request.headers.get('oai-authenticated-user-email')?.trim()
  if (!id || id.length>512 || /[\s,]/.test(id) || !email || email.length>320 || !/^[^\s,@]+@[^\s,@]+$/.test(email))
    fail(401,'Sign in to this site to continue.')
  return {id,email}
}

// A single serialized SQL insert elects the first member. No client-supplied role,
// query parameter or environment fallback can grant access. All later users wait.
async function member(request:Request,env:Env):Promise<Member> {
  const {id,email}=identity(request)
  const db=env.DB
  const read=statement(db,'SELECT id,email,role FROM order_members WHERE id=?',id)
  const current=await read.first()
  if (current && current.email===email) return current
  const token=crypto.randomUUID(), now=new Date().toISOString()
  const result=await db.batch([
    statement(db,`INSERT INTO order_members (id,email,role,joined,role_token)
      VALUES (?,?,CASE WHEN EXISTS(SELECT 1 FROM order_members) THEN 'pending' ELSE 'admin' END,?,?)
      ON CONFLICT(id) DO UPDATE SET email=excluded.email`,id,email,now,token),
    statement(db,`INSERT INTO order_access_log
        (at_time,actor,actor_email,subject,subject_email,previous_role,new_role)
      SELECT joined,id,email,id,email,NULL,role FROM order_members
      WHERE id=? AND role_token=?`,id,token),
    read
  ])
  return result[2].results[0]
}

export async function authorized(request:Request,env:any):Promise<boolean> {
  try {
    const m=await member(request,env)
    return ROLES.includes(m.role) && m.role!=='pending'
  } catch { return false }
}

async function payload(request:Request,limit:number) {
  const mime=(request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()
  if (mime!=='application/json') fail(415,'Send a JSON request.')
  if (Number(request.headers.get('content-length'))>limit) fail(413,'The request is too large.')
  if (!request.body) fail(400,'Missing request data.')
  const reader=request.body.getReader()
  const decoder=new TextDecoder('utf-8',{fatal:true})
  let text='',total=0
  try {
    for (;;) {
      const {done,value}=await reader.read()
      if (done) break
      total+=value.byteLength
      if (total>limit) {
        await reader.cancel()
        fail(413,'The request is too large.')
      }
      text+=decoder.decode(value,{stream:true})
    }
    return record(JSON.parse(text+decoder.decode()))
  } catch (error) {
    if (error instanceof Failure) throw error
    fail(400,'Could not read the request JSON.')
  }
}

function attachment(raw:unknown):Upload|null {
  if (raw==null) return null
  const file=record(raw)
  const name=field(file.name,'attachment name',180,true)
  if (/[\r\n\t/\\]|[\u202A-\u202E\u2066-\u2069]/.test(name) || name.startsWith('.'))
    fail(400,'Use a plain file name without a path.')
  if (typeof file.data!=='string') fail(400,'Choose a valid attachment.')
  const comma=file.data.indexOf(',')
  const match=/^data:(image\/png|image\/jpeg|application\/pdf);base64$/i.exec(file.data.slice(0,comma))
  if (!match) fail(415,'Attach a PDF, JPEG or PNG file.')
  const type=match[1].toLowerCase(), encoded=file.data.slice(comma+1)
  if (encoded.length>4*Math.ceil(MAX_FILE/3)) fail(413,'The attachment exceeds 2 MiB.')
  if (!encoded || encoded.length%4!==0 || /[^A-Za-z0-9+/=]/.test(encoded))
    fail(400,'Invalid attachment data.')
  let binary:string
  try { binary=atob(encoded) } catch { fail(400,'Invalid attachment data.') }
  if (binary.length>MAX_FILE) fail(413,'The attachment exceeds 2 MiB.')
  const valid = type==='application/pdf' ? /\.pdf$/i.test(name) && binary.startsWith('%PDF-')
    : type==='image/jpeg' ? /\.jpe?g$/i.test(name) && binary.startsWith('\xFF\xD8\xFF')
    : /\.png$/i.test(name) && binary.startsWith('\x89PNG\r\n\x1A\n')
  if (!valid) fail(415,'The attachment name and file contents must match.')
  const bytes=new Uint8Array(binary.length)
  for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i)
  return {name,bytes,type,key:'order-files/'+crypto.randomUUID()}
}

function partKey(row:RecordMap) {
  const pn=String(row.pn||'').trim(), maker=String(row.mfr||'').trim(), mpn=String(row.mpn||'').trim()
  return (pn || (maker && mpn ? maker+'-'+mpn : '')).toUpperCase()
}

// Reject acknowledgements and placeholders without guessing a manufacturer's
// serial-number syntax. A human reviewer still checks applicability on the asset.
const VAGUE=new Set(('yes no yep yeah yesyes true false ok okay agreed agree checked check confirmed confirm confirmedyes '+
  'verified verify inspected approved matches match matching correct fine complete done reviewed pass passed '+
  'unknown none missing unknown pending tbc tbd nil na n a not applicable available provided sure looks good right '+
  'test sample placeholder serial model type id number code nameplate plate axle machine engine unit equipment '+
  'identification tag reference evidence photo attached see the is has been i have on it').split(' '))
function machineEvidence(raw:unknown,prompt:string) {
  const message='Enter the actual '+prompt+' (4–120 characters).'
  if (typeof raw!=='string') fail(400,message)
  const value=raw.trim()
  const words=value.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]
  if (value.length<4 || value.length>120 || /[\p{Cc}\p{Cf}\p{Cs}\u2028\u2029]/u.test(value) ||
      words.join('').length<3 || words.every(x=>VAGUE.has(x)) || /^(.)\1+$/u.test(words.join('')))
    fail(400,message)
  return value
}

type Supplier={mfr:string;mpn:string}
type Selection={id:string;option?:Supplier;evidence?:string}
function supplier(item:RecordMap,input:unknown):Supplier {
  const message='Select one listed manufacturer and part number for '+item.id+'.'
  if (!Array.isArray(item.options) || !input || typeof input!=='object' || Array.isArray(input)) fail(400,message)
  const requested=record(input)
  if (Object.keys(requested).some(k=>k!=='mfr' && k!=='mpn')) fail(400,message)
  const pair=item.options.find(o=>typeof o?.mfr==='string' && o.mfr.trim() && typeof o.mpn==='string' && o.mpn.trim() &&
    o.mfr===requested.mfr && o.mpn===requested.mpn)
  if (!pair) fail(400,message)
  // Construct the persisted selection from the server catalog only.
  return {mfr:pair.mfr,mpn:pair.mpn}
}

export function validatedLines(input:unknown,catalog:RecordMap[],version:string) {
  const legacy=version===PREVIOUS_VERSION
  if (!legacy && version!==VERSION && version!=='R06-1.1') fail(400,'Unknown catalog version.')
  if (!Array.isArray(input) || !input.length || input.length>catalog.length)
    fail(400,'Select valid catalog lines.')
  if(version!==VERSION)catalog=catalog.map(p=>p.prior||p)
  const rows=new Map<string,RecordMap>()
  const parents=new Map<string,Set<string>>()
  for (const part of catalog) {
    if (rows.has(part.id)) fail(503,'The catalog has ambiguous row identifiers.')
    rows.set(part.id,part)
    const keys=new Set([partKey(part)]), parent=String(part.parent||'').trim().toUpperCase()
    // A manufacturer-only hose is still a child of the hose kit. Do not
    // introduce 1.1 manufacturer aliases while restoring legacy orders.
    if (!legacy && part.decision==='choice' && Array.isArray(part.options)) {
      for (const opt of part.options) if (opt?.mfr && opt?.mpn) keys.add(partKey({mfr:opt.mfr,mpn:opt.mpn}))
    }
    for (const key of keys) if (key && parent && key!==parent) {
      if (!parents.has(key)) parents.set(key,new Set())
      parents.get(key)!.add(parent)
    }
  }
  const seenLines=new Set<string>(),selected=new Set<string>(),selectedRows=new Set<string>(),assemblies=new Set<string>()
  const lines=input.map((data:unknown)=>{
    const line=record(data), id=field(line.id,'catalog identifier',200,true)
    const item=rows.get(id)
    if (!item || (legacy && item.decision!=null) || (version==='R06-1.1' && item.rechecked)) fail(400,'Choose valid items for this catalog version.')
    const choice=item.decision==='choice', confirm=item.decision==='confirm'
    if (choice || confirm) {
      if (item.verified!==false) fail(400,'Catalog verification conflict for '+id+'.')
    } else if ((item.decision!=null && item.decision!=='release') || item.verified!==true) {
      fail(400,'This catalog row is on hold.')
    }
    if (!choice && line.option!==undefined) fail(400,'This item does not accept a supplier choice.')
    const option=choice?supplier(item,line.option):undefined
    const needsEvidence=confirm || (choice && Boolean(item.prompt))
    if (!needsEvidence && line.evidence!==undefined) fail(400,'This item does not require a machine identifier.')
    const evidence=needsEvidence?machineEvidence(line.evidence,item.prompt||'machine identifier'):undefined
    if ((line.pn!==undefined && line.pn!==item.pn) || (line.mfr!==undefined && line.mfr!==(option??item).mfr) ||
        (line.mpn!==undefined && line.mpn!==(option??item).mpn))
      fail(400,'Part and manufacturer details must match the catalog.')
    const key=partKey(option??item)
    if (!key) fail(400,'This item has no confirmed part number.')
    if (selectedRows.has(id)) fail(400,'Use one supplier and one line for each catalog row.')
    const error=fieldError(item,evidence||'',line.qty,option)
    if(error)fail(400,error)
    const dupKey=item.proofKind?key+'@'+item.id:key
    if (seenLines.has(dupKey)) fail(400,'Combine duplicate part numbers into one order line.')
    seenLines.add(dupKey)
    selectedRows.add(id)
    selected.add(key)
    assemblies.add(key)
    if (item.pn) assemblies.add(String(item.pn).trim().toUpperCase())
    const qty=line.qty
    const continuous=['FT','M','KG','L','LB','GAL','ML','CM','MM','IN'].includes(String(item.uom).toUpperCase())
    if (typeof qty!=='number' || !Number.isFinite(qty) || qty<=0 || qty>1000000 ||
        (!continuous && !Number.isInteger(qty)) || (continuous && Math.round(qty*1000)/1000!==qty))
      fail(400,'Enter a positive quantity for '+id+(continuous?' using up to three decimals.':' in whole units.'))
    const tags=line.locations??[]
    if (!Array.isArray(tags)) fail(400,'Supply locations as a list.')
    const locations=Array.from(new Set(tags.map((v:unknown)=>field(v,'line location',240,true))))
    const note=field(line.note,'line note',300)
    return {id,qty,locations,...(note?{note}:{}),...(option?{option}:{}),...(evidence?{evidence}:{})}
  })
  for (const key of selected) {
    const todo=[...(parents.get(key)??[])],visited=new Set([key])
    while (todo.length) {
      const parent=todo.pop()!
      if (visited.has(parent)) continue
      if (assemblies.has(parent)) fail(400,'Choose either assembly '+parent+' or its component '+key+'.')
      visited.add(parent)
      for (const next of parents.get(parent)??[]) todo.push(next)
    }
  }
  return lines
}

// These details are derived from immutable submitted rows. They cannot be
// supplied by an action or silently re-resolved against a later catalog.
export function submissionSelections(lines:Selection[]) {
  return lines.filter(l=>l.option||l.evidence).map(l=>({
    id:l.id,...(l.option?{option:l.option}:{}),...(l.evidence?{evidence:l.evidence}:{})
  }))
}

function validateOrder(input:RecordMap,catalog:RecordMap[]) {
  if (input.version && input.version!==VERSION) fail(409,'Reload the current catalog before submitting.')
  const priority=field(input.priority,'priority',24,true)
  if (!['Routine','Urgent','Breakdown'].includes(priority)) fail(400,'Choose a valid priority.')
  const required=field(input.required,'required date',10)
  if (required && (!/^\d{4}-\d{2}-\d{2}$/.test(required) || !Number.isFinite(Date.parse(required)) ||
      new Date(required).toISOString().slice(0,10)!==required)) fail(400,'Enter a valid required date.')
  const lines=validatedLines(input.lines,catalog,VERSION)
  return {
    requester:field(input.requester,'requester',180,true),
    equipment:field(input.equipment,'equipment',180,true),
    serial:field(input.serial,'serial number',120),
    location:field(input.location,'location',240,true),
    workOrder:field(input.workOrder,'work order',120,true),
    costCenter:field(input.costCenter,'cost center',120),
    priority,required,comments:field(input.comments,'comments',4000),lines
  }
}

// Role predicates are also evaluated inside the SQL statement that performs
// each write, so a role revoked while an upload is in flight cannot be used.
const STILL_ACTIVE='EXISTS (SELECT 1 FROM order_members WHERE id=? AND role=?)'
function visibility(me:Member) {
  if (me.role==='admin' || me.role==='engineer' || me.role==='supervisor') return '1=1'
  if (me.role==='technician') return 'o.user_id=?'
  if (me.role==='warehouse' || me.role==='procurement')
    return "(o.user_id=? OR o.status IN ('Approved','Allocated','Ordered','Fulfilled'))"
  return '0=1'
}
function scope(me:Member) {
  const clause=visibility(me)
  return {sql:clause+' AND '+STILL_ACTIVE,args:[...(clause.includes('?')?[me.id]:[]),me.id,me.role]}
}
function requireAdmin(me:Member) {
  if (me.role!=='admin') fail(403,'Administrator access required.')
}

async function changeRole(input:RecordMap,me:Member,db:any) {
  requireAdmin(me)
  const id=field(input.id,'member ID',512,true)
  if (id===me.id) fail(403,'An administrator cannot change their own access.')
  if (!ROLES.includes(input.role)) fail(400,'Choose a supported role.')
  const before=await statement(db,'SELECT role,role_token FROM order_members WHERE id=?',id).first()
  if (!before) fail(404,'Member not found.')
  if (before.role===input.role) return json({ok:true})
  const token=crypto.randomUUID()
  const result=await db.batch([
    statement(db,`UPDATE order_members SET role=?,role_token=?
        WHERE id=? AND role_token=? AND ${STILL_ACTIVE}`,
        input.role,token,id,before.role_token,me.id,me.role),
    statement(db,`INSERT INTO order_access_log (at_time,actor,actor_email,subject,subject_email,previous_role,new_role)
        SELECT ?,?,?,id,email,?,role FROM order_members WHERE id=? AND role_token=?`,
        new Date().toISOString(),me.id,me.email,before.role,id,token)
  ])
  if (result[0].meta.changes!==1) fail(409,'Member access changed. Refresh and try again.')
  return json({ok:true})
}

// The event can only be inserted by the matching successful change in this
// transaction. Each revision has one event, including the initial submission.
function event(db:any,id:string,token:string,me:Member,at:string,action:string,from:string|null,note:string) {
  return statement(db,`INSERT INTO order_events
     (request_id,revision,at_time,actor,actor_email,actor_role,action,from_status,to_status,note)
     SELECT id,revision,?,?,?,?,?,?,status,? FROM order_requests
     WHERE id=? AND change_token=?`,at,me.id,me.email,me.role,action,from,note,id,token)
}

async function createOrder(input:RecordMap,me:Member,env:Env,catalog:RecordMap[]) {
  const details=JSON.stringify(validateOrder(input,catalog))
  if (new TextEncoder().encode(details).length>MAX_DATA) fail(413,'There are too many order details.')
  const upload=attachment(input.file), db=env.DB
  const now=new Date().toISOString(), token=crypto.randomUUID()
  const id='CBF-'+now.slice(0,10).replaceAll('-','')+'-'+crypto.randomUUID().slice(0,8).toUpperCase()
  const base=field(input.basketRevision,'basket revision',50)
  const cleared=crypto.randomUUID()
  const commands=[
    statement(db,`INSERT INTO order_requests
      (id,user_id,created,version,status,payload,attachment,file_key,file_type,file_size,revision,change_token)
      SELECT ?,?,?,?,'Submitted',?,?,?,?,?,1,? WHERE ${STILL_ACTIVE}
      ${base?"AND EXISTS (SELECT 1 FROM order_sync WHERE user_id=? AND scope='basket' AND revision=?)":""}`,
      id,me.id,now,VERSION,details,upload?.name??null,upload?.key??null,upload?.type??null,
      upload?.bytes.length??null,token,me.id,me.role,...(base?[me.id,base]:[])),
    event(db,id,token,me,now,'submit',null,'')
  ]
  if(base)commands.push(
    statement(db,"UPDATE order_sync SET revision=?,payload='null' WHERE user_id=? AND scope='basket' AND revision=? AND EXISTS(SELECT 1 FROM order_requests WHERE change_token=?)",cleared,me.id,base,token),
    statement(db,"DELETE FROM order_sync WHERE user_id=? AND scope LIKE 'basket:%' AND EXISTS(SELECT 1 FROM order_requests WHERE change_token=?)",me.id,token))
  if (upload) {
    if (!env.BUCKET) fail(503,'Attachment storage is unavailable.')
    await env.BUCKET.put(upload.key,upload.bytes,{httpMetadata:{contentType:upload.type}})
  }
  try {
    const result=await db.batch(commands)
    if (result[0].meta.changes!==1 && base) fail(409,'Basket or access changed. Sync before submitting again.')
    if (result[0].meta.changes!==1) fail(409,'Your access changed. Refresh and try again.')
  } catch (err) {
    // Do not delete a committed attachment if a transient DB error obscured the response.
    if (upload) {
      try {
        const linked=await statement(db,'SELECT id FROM order_requests WHERE id=? AND file_key=?',id,upload.key).first()
        if (!linked) await env.BUCKET.delete(upload.key)
      } catch { /* Leave the object private if the outcome is unknown. */ }
    }
    throw err
  }
  return json({ok:true,id,...(base?{cleared}:{})})
}

const STAGES:Record<string,{role:Role; action:string; next:string}>={
  Submitted:{role:'engineer',action:'review',next:'Reviewed'},
  Reviewed:{role:'supervisor',action:'approve',next:'Approved'},
  Approved:{role:'warehouse',action:'allocate',next:'Allocated'},
  Allocated:{role:'procurement',action:'order',next:'Ordered'},
  Ordered:{role:'warehouse',action:'fulfill',next:'Fulfilled'}
}
async function action(input:RecordMap,me:Member,db:any) {
  const id=field(input.id,'order ID',80,true)
  const op=field(input.action,'action',24,true)
  const negative=op==='return'||op==='reject'
  const note=field(input.note,'a reason',2000,negative)
  const {sql,args}=scope(me)
  const row=await statement(db,`SELECT o.user_id,o.status,o.revision FROM order_requests o WHERE o.id=? AND ${sql}`,id,...args).first()
  if (!row) fail(404,'Order not found.')
  const stage=STAGES[row.status]
  const canReturn=row.status==='Submitted'||row.status==='Reviewed'
  if (!stage || (negative ? !canReturn : op!==stage.action))
    fail(409,'That action is unavailable at this stage. Refresh the order.')
  if (me.role!=='admin' && me.role!==stage.role) fail(403,'This action requires a different role.')
  if (op==='approve' && row.user_id===me.id) fail(403,'A different person must approve your order.')
  const next=negative ? (op==='return'?'Returned':'Rejected') : stage.next
  const token=crypto.randomUUID(), now=new Date().toISOString()
  const result=await db.batch([
    statement(db,`UPDATE order_requests SET status=?, revision=revision+1, change_token=?
       WHERE id=? AND revision=? AND status=? AND ${STILL_ACTIVE}`,
       next,token,id,row.revision,row.status,me.id,me.role),
    event(db,id,token,me,now,op,row.status,note)
  ])
  if (result[0].meta.changes!==1) fail(409,'The order or your access changed. Refresh and try again.')
  return json({ok:true})
}

async function state(me:Member,db:any,backup:boolean) {
  if (backup) requireAdmin(me)
  if (me.role==='pending') return json({me,users:[],orders:[]})
  const {sql,args}=scope(me)
  // Single D1 snapshot keeps the visible stage and its history consistent.
  const queries=[
    statement(db,`SELECT o.id,o.created,o.user_id,o.version,o.status,o.payload,o.attachment,o.file_size,o.file_type
      FROM order_requests o WHERE ${sql} ORDER BY o.created DESC,o.id DESC`,...args),
    statement(db,`SELECT e.request_id,e.at_time,e.actor_email,e.action,e.note,
      e.actor,e.actor_role,e.from_status,e.to_status,e.revision FROM order_events e
      JOIN order_requests o ON e.request_id=o.id WHERE ${sql} ORDER BY e.request_id,e.revision`,...args)
  ]
  if (me.role==='admin') queries.push(statement(db,
    `SELECT id,email,role FROM order_members WHERE ${STILL_ACTIVE} ORDER BY role='pending' DESC,email`,me.id,me.role))
  if (backup) queries.push(statement(db,
    `SELECT at_time AS date,actor,actor_email AS actorEmail,subject,subject_email AS subjectEmail,
     previous_role AS previousRole,new_role AS newRole FROM order_access_log WHERE ${STILL_ACTIVE} ORDER BY seq`,me.id,me.role))
  const [rows,events,members,access]=await db.batch(queries)
  const history=new Map<string,RecordMap[]>()
  for (const e of events.results) {
    if (!history.has(e.request_id)) history.set(e.request_id,[])
    const detail=backup?{actorId:e.actor,role:e.actor_role,from:e.from_status,to:e.to_status,revision:e.revision}:{}
    history.get(e.request_id)!.push({date:e.at_time,by:e.actor_email,action:e.action,note:e.note,...detail})
  }
  const orders=rows.results.map((row:RecordMap)=>{
    const submitted=JSON.parse(row.payload)
    const events=history.get(row.id)??[]
    const selections=submissionSelections(submitted.lines)
    if (selections.length && events[0]?.action==='submit') events[0].selections=selections
    return {
      ...submitted,id:row.id,status:row.status,userId:row.user_id,created:row.created,
      version:row.version,history:events,
      ...(row.attachment?{attachment:row.attachment}:{}),
      ...(backup && row.attachment?{attachmentType:row.file_type,attachmentBytes:row.file_size}:{}),
    }
  })
  const details=backup ? {
    exported:new Date().toISOString(),catalogVersion:VERSION,accessHistory:access.results,
    attachments:'Metadata only. Download attachment contents separately from each order.'
  } : {}
  return json({me,users:members?.results??[],orders,...details})
}

async function download(url:URL,me:Member,env:Env) {
  const id=field(url.searchParams.get('id'),'order ID',80,true)
  const {sql,args}=scope(me)
  const row=await statement(env.DB,`SELECT o.attachment,o.file_key FROM order_requests o
    WHERE o.id=? AND ${sql}`,id,...args).first()
  if (!row?.file_key) fail(404,'Attachment not found.')
  const obj=await env.BUCKET.get(row.file_key)
  if (!obj) fail(404,'Attachment not found.')
  const filename=encodeURIComponent(row.attachment).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16))
  return new Response(obj.body,{headers:{
    ...PRIVATE,'content-type':'application/octet-stream',
    'content-disposition':"attachment; filename*=UTF-8''"+filename,
    'content-security-policy':"default-src 'none'; sandbox"
  }})
}

// Private snapshots. A conditional revision change and the associated chunks
// commit in one transaction. Chunking keeps full-size attachments below D1's row limit.
const scopes=['basket','favorites','kits']
function checkSnapshot(scope:string,value:any,catalog:any[]){
  const ids=new Set(catalog.map(p=>p.id))
  const invalid=()=>fail(400,'Invalid saved '+scope+'. Review the local data.')
  const listed=(id:any)=>typeof id==='string'&&ids.has(id)
  const lines=(ls:any,kit=false)=>{
    if(!Array.isArray(ls)||ls.length>catalog.length)invalid()
    for(const l of ls){
      if(!l||!listed(kit?l.code:l.id)||!Number.isFinite(l.qty))invalid()
      for(const k of ['maker','evidence','note'])if(l[k]!=null&&typeof l[k]!=='string')invalid()
      if(l.locations!=null&&(!Array.isArray(l.locations)||l.locations.some(x=>typeof x!=='string')))invalid()
      if(l.option&&(!l.option.mpn||typeof l.option.mpn!=='string'||typeof l.option.mfr!=='string'))invalid()
    }
  }
  if(scope==='basket'){
    const d=record(value)
    lines(d.lines)
    if(![VERSION,PREVIOUS_VERSION,'R06-1.1'].includes(d.version))invalid()
    for(const [k,v] of Object.entries(d))if(k!=='lines'&&k!=='file'&&typeof v!=='string')invalid()
    if(d.file)attachment(d.file)
  }else if(scope==='favorites'){
    if(!Array.isArray(value)||!value.every(listed)||new Set(value).size!==value.length)invalid()
  }else{
    if(!Array.isArray(value))invalid()
    for(const k of value){
      if(!k||typeof k.name!=='string'||!k.name.trim()||k.name.length>65)invalid()
      lines(k.lines,true)
    }
  }
}
async function syncWorkspace(body:RecordMap,me:Member,db:any,catalog:any[]){
  if(body.account!==me.id)fail(403,'Sign in with the original account.')
  const known=record(body.known)
  const commands:any[]=[]
  let revision='',scope=''
  if(body.scope!=null){
    scope=field(body.scope,'collection',20,true)
    if(!scopes.includes(scope))fail(400,'Unknown collection.')
    checkSnapshot(scope,body.value,catalog)
    const previous=field(known[scope],'revision',50)
    revision=crypto.randomUUID()
    const data=JSON.stringify(body.value)
    // Keep surrogate pairs intact across SQL text bindings.
    const parts:string[]=[]
    for(let i=0;i<data.length;){
      let end=i+400000
      if(data.charCodeAt(end-1)>=0xd800&&data.charCodeAt(end-1)<=0xdbff)end--
      parts.push(data.slice(i,end));i=end
    }
    commands.push(previous?statement(db,`UPDATE order_sync SET revision=?,payload=? WHERE user_id=? AND scope=? AND revision=? AND ${STILL_ACTIVE}`,
      revision,parts[0],me.id,scope,previous,me.id,me.role):
      statement(db,`INSERT OR IGNORE INTO order_sync SELECT ?,?,?,? WHERE ${STILL_ACTIVE}`,me.id,scope,revision,parts[0],me.id,me.role))
    const guard='EXISTS(SELECT 1 FROM order_sync WHERE user_id=? AND scope=? AND revision=?)'
    commands.push(statement(db,'DELETE FROM order_sync WHERE user_id=? AND scope LIKE ? AND '+guard,me.id,scope+':%',me.id,scope,revision))
    for(let i=1;i<parts.length;i++)commands.push(statement(db,'INSERT INTO order_sync SELECT ?,?,?,? WHERE '+guard,me.id,scope+':'+i,revision,parts[i],me.id,scope,revision))
    known[scope]=revision
  }
  commands.push(statement(db,`SELECT scope,revision,payload FROM order_sync WHERE user_id=? AND revision NOT IN (?,?,?) ORDER BY scope`,
    me.id,...scopes.map(k=>field(known[k],'revision',50))))
  const result=await db.batch(commands)
  const rows=result.at(-1).results,changes:any={}
  for(const k of scopes){
    const head=rows.find(r=>r.scope===k)
    if(head)changes[k]={rev:head.revision,value:JSON.parse(rows.filter(r=>r.revision===head.revision).map(r=>r.payload).join(''))}
  }
  return json({changes,saved:scope&&result[0].meta.changes===1?revision:''})
}

export async function api(request:Request,env:any,catalog:any[]):Promise<Response> {
  try {
    const url=new URL(request.url)
    const path=url.pathname
    const write=['/api/sync','/api/order','/api/action','/api/role'].includes(path)
    if (!write && !['/api/state','/api/file','/api/backup'].includes(path)) fail(404,'Unknown endpoint.')
    if (request.method!==(write?'POST':'GET')) fail(405,'Method not allowed.')
    if (write && request.headers.get('origin')!==url.origin) fail(403,'Use this site to make changes.')
    const me=await member(request,env)
    if (!ROLES.includes(me.role)) fail(403,'Access denied.')
    if (path==='/api/state') return await state(me,env.DB,false)
    if (me.role==='pending') fail(403,'An administrator must grant access first.')
    if (path==='/api/backup') return await state(me,env.DB,true)
    if (path==='/api/file') return await download(url,me,env)
    const body=await payload(request,path==='/api/sync'?4*1024*1024:path==='/api/order'?MAX_DATA+4*Math.ceil(MAX_FILE/3)+512:16384)
    if (path==='/api/sync') return await syncWorkspace(body,me,env.DB,catalog)
    if (path==='/api/role') return await changeRole(body,me,env.DB)
    if (path==='/api/order') return await createOrder(body,me,env,catalog)
    return await action(body,me,env.DB)
  } catch (e) {
    if (e instanceof Failure) return json({error:e.message},e.status)
    return json({error:'Request storage is unavailable. Refresh before retrying.'},503)
  }
}
