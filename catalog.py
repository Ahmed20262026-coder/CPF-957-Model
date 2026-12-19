from pathlib import Path
import json,csv,re,pathlib,collections,os
root=pathlib.Path('data')
def js(x):return json.loads((root/(x+'.json')).read_text())
def rows(k):return list(csv.DictReader(open(root/'r6'/(k+'.csv'),encoding='utf-8-sig')))
def write(f,obj):pathlib.Path(f).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')))
items=js('parts')+js('hoses')
groups=rows('Assembly-register')
mesh=[x['Object'] for x in rows('Mesh-index')]
lookup=collections.defaultdict(list)
ids={}
for r in items:
 assert r['id'] not in ids,r
 ids[r['id']]=r
 if r['pn'] or r['mpn']:lookup[r['pn'] or r['mpn']].append(r)
 r['meshes']=[]
 r['tags']=[]
 if not (r['pn'] or (r['mpn'] and r['mfr'])):r['verified']=False
 assert r['group'] in {g['Group'] for g in groups}
vs=rows('Valve-register')
links=js('mapping')
for h in rows('Hose-register'):
 id=h['Model ID'];row=ids[id];m=h['GLB object'];assert m in mesh
 links[m]=dict(id=id,tag=id,verified=True,related=[],note=h['Review note'])
 row['route']=dict(manual=h['Manual nominal length (in)'],modeled=h['R06 route (m)'],delta=h['R06 difference (%)'])
for v in vs:
 m=v['GLB object'];entry=links.setdefault(m,{})
 entry.update(tag=v['Viewer ID'],verified=True,branch=v['Modeled branch'],pilot=v['Modeled pilot pair'],pn=v['12N part'],related=[v['Actuator or handle part']])
for m,e in links.items():
 assert m in mesh,m
 if not e.get('id'):
  matches=lookup[e['pn']]
  if not matches:print('Unassigned',m,e['pn']);continue
  matches=sorted(matches,key=lambda r: (r['group']!=m[:2],not r['verified']))
  e['id']=matches[0]['id']
  if len(matches)>1:e['also']=[r['id'] for r in matches[1:]]
 e['references']=[lookup[x][0]['id'] for x in e.get('related',[]) if lookup[x]]
 r=ids[e['id']]
 if e.get('verified'):
  r['meshes'].append(m)
  if e.get('tag'):r['tags'].append(e['tag'])
# Apply source corrections after the unchanged Rev 06 mesh resolution.
reviews=sum([js('reviews/'+x) for x in ['general','axle','schedules']],[])
holds={p['id'] for p in items if not p['verified']}
assert len(reviews)==len(holds)==344 and {r['id'] for r in reviews}==holds
for result in reviews:
 row=ids[result['id']]
 row['priorNote']=row['note']
 row.update(result.get('change',{}))
 row.update({k:v for k,v in result.items() if k!='change'})
 decision=row['decision']
 assert decision in ['release','choice','confirm','hold']
 assert row['parts'] and row['maintenance'] and row['reason'] and row['mpages']
 assert not row.get('relatedId') or row['relatedId'] in ids
 row['verified']=decision=='release'
 row['note']=row['reason']
 if decision=='choice':
  assert len(row['options'])>=2 and all(o['mfr'] and o['mpn'] for o in row['options'])
 if decision=='confirm':assert row['prompt']
 if decision in ('release','confirm'):assert row.get('pn') or (row.get('mpn') and row.get('mfr'))
 if decision!='hold':assert row['uom']
for ref in reviews:ids[ref['id']]['originalReview']=True
# Preserve the originally resolved identifiers on records affected by a later review.
keys=['id','verified','pn','mfr','mpn','uom','parent','options','prompt','decision']
project=lambda r,fields:{k:r[k] for k in fields if k in r}
follow=js('reviews/followup')
adjacent=js('reviews/adjacent')
assert len(follow)==61 and {f['id'] for f in follow}=={r['id'] for r in items if r.get('decision')=='hold'}
assert len({f['id'] for f in follow+adjacent})==len(follow+adjacent)
previous={}
for f in follow+adjacent:
 r=ids[f['id']]
 previous[r['id']]=project(r,keys)
 r['adjacent']=bool(f['adjacent'])
 r['followup']=f
 r['previousFinding']=r.get('reason',r.get('note',''))
 if not r.get('originalReview'):
  r.update(parts='Parts PDF 106, Fig. 3-15. '+r['raw'],maintenance='Maintenance PDF 132–133 shows the compressor air circuit. Confirm the installed end connections.',mpages=[132,133],priorNote=r['previousFinding'])
 d=r['decision']=f['verdict']
 r.update(project(f,['name','mfr','mpn','prompt','marking','proofKind','hoseInches','relatedId']))
 r['verified']=d=='release'
 r['rechecked']=True
 r['note']=r['reason']=f['reason']
 if d=='choice':
  r.update(options=f['options'],mfr='',mpn='')
  assert len(r['options'])>=2
 if d in ('release','confirm'):
  r.pop('options',None)
  assert r['uom'] and (r.get('pn') or (r.get('mfr') and r.get('mpn'))),r['id']
 if d=='confirm':assert r['prompt'] and r['proofKind']
 if d=='reference':
  target=ids[r['relatedId']]
  assert target['id']!=r['id'] and target.get('decision') not in ('hold','reference')
 if d in ('reference','hold'):assert not r['verified']
for filename,records in [('Review-61',follow),('Related-checks',adjacent)]:
 with open('public/'+filename+'.csv','w',encoding='utf-8-sig',newline='') as stream:
  cw=csv.writer(stream)
  cw.writerow(['Record','Assembly','Description','Earlier status','Decision','Internal number','Maker','OEM','Choices','Related row','Reason','Required field evidence','Reference check','Parts PDF','Maintenance PDF','Sources'])
  for f in records:
   r=ids[f['id']]
   cw.writerow([r['id'],r['group'],r['name'],previous[r['id']].get('decision','release'),r['decision'],r['pn'],r['mfr'],r['mpn'],' / '.join(o['mfr']+' '+o['mpn'] for o in r.get('options',[])),r.get('relatedId',''),r['reason'],f['check'],f['evidence'],r['page'],', '.join(map(str,r['mpages'])),' | '.join(x['title']+' '+x.get('url','') for x in f['sources'])])
for web in [Path('public/drawings/m%d.webp'%n) for record in reviews for n in record['mpages']]:
 assert web.is_file(),web
with open('public/Review-344.csv','w',encoding='utf-8-sig') as f:
 cw=csv.writer(f);cw.writerow(['Reference','Description','Old status','Current decision','SLB','Maker','OEM','Unit','Parts PDF page','Parts evidence','Maintenance PDF pages','Maintenance evidence','Previous issue','Review','Required confirmation','Choices','See also'])
 for record in reviews:
  r=ids[record['id']]
  cw.writerow([r['id'],r['name'],'Held',r['decision'],r['pn'],r['mfr'],r['mpn'],r['uom'],r['page'],r['parts'],', '.join(map(str,r['mpages'])),r['maintenance'],r['priorNote'],r['reason'],r.get('prompt',''),' / '.join(o['mfr']+' '+o['mpn'] for o in r.get('options',[])),r.get('relatedId','')])
print(collections.Counter(r.get('decision','original') for r in items))
maint=js('maintenance')
names=['Trailer chassis','Landing gear','Running gear','Forward mixer','Aft mixer','Process piping','Enclosure','Power train','Service access','Console & lights','Hopper & table','Hydraulics','Air controls','Field hose kits','Spare handling']
assemblies=[]
for i,g in enumerate(groups):
 sym=g['Group']
 refs=[(f,maint[f]) for f in re.findall(r'\d+-\d+',g['Maintenance v1.3 figures or sections']) if f in maint]
 if sym=='05':refs.append(('6.7',82))
 assemblies.append(dict(id=sym,name=names[i],manual=refs,field=g['Field checks outstanding'],changes=g['Revision 06 work'],mesh=[m for m in mesh if m[:2]==sym]))
assert len(mesh)==1630
hids=[h['Model ID'] for h in rows('Hose-register')]
assert len(hids)==106 and len(vs)==27
tags={e['tag']:n for n,e in links.items() if e.get('tag')}
assert all(t in tags for t in hids+[v['Viewer ID'] for v in vs])
with open('public/Mesh-map.csv','w',encoding='utf-8-sig') as f:
 cw=csv.writer(f);cw.writerow(['Mesh','Location','Catalog reference','SLB','Supplier','Mapping','Orderable reference','Evidence'])
 for m in mesh:
  e=links.get(m,{});r=ids.get(e.get('id'),{})
  cw.writerow([m,e.get('tag',''),r.get('id',''),r.get('pn',''),r.get('mpn',''),'Matched' if e.get('verified') else 'Context only' if e else 'No unique match',('Yes' if r.get('verified') else r.get('decision','No')) if e.get('verified') else 'No',e.get('note','')])
with open('public/Review.csv','w',encoding='utf-8-sig') as f:
 cw=csv.writer(f);cw.writerow(['Record','Description','SLB','OEM','Source PDF page','Status','Notes'])
 for r in items:
  if r.get('decision')=='hold':cw.writerow([r['id'],r['name'],r['pn'],r['mpn'],r['page'],'Manual match' if r['verified'] else 'Hold',r['note']])
out={'version':'R06-1.2','items':items,'groups':assemblies,'links':links,'hoses':hids,'valves':[v['Viewer ID'] for v in vs]}
write('public/catalog.json',out)
write('data/server.json',[{**project(r,keys+['proofKind','marking','hoseInches','rechecked']),**({'prior':previous[r['id']]} if r['id'] in previous else {})} for r in items])
print('Rows',len(items),'Orderable',sum(r['verified'] for r in items),'Mapped',sum(bool(e.get('verified')) for e in links.values()),'Context',sum(not e.get('verified') for e in links.values()),'Meshes',len(mesh),'Tagged',len(tags))
