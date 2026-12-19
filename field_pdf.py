"""Build the CBF-957 fillable field records. Run from the application root.

    python scripts/field_pdf.py

Requires ReportLab 4.x. No online services or customer data are used.
"""
import json
import re
from collections import Counter
from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.pdfdoc import PDFArray, PDFDictionary
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
import reportlab

W,H=A4
L,R=32,W-32
SPAN=R-L
NAVY='#122F4B'
BLUE='#0B53B3'
MID='#405972'
EDGE='#AFBFD0'
FAINT='#E0E8F0'
PAPER='#F2F7FC'
WHITE='#FFFFFF'
STATUS={
    'hold':('HOLD', '#833800', '#FFEDD6'),
    'confirm':('CONFIRM FIT', '#1D5080', '#E4F0FC'),
    'choice':('SELECT OPTION', '#145D53', '#DFF4EF'),
}
FONT='ChecklistSans'
BOLD='ChecklistBold'
for face,weight,vera in ((FONT,'Regular','Vera.ttf'),(BOLD,'Bold','VeraBd.ttf')):
    path=Path('/usr/share/fonts/truetype/open-sans')/('OpenSans-'+weight+'.ttf')
    if not path.exists():
        path=Path(reportlab.__file__).parent/'fonts'/vera
    pdfmetrics.registerFont(TTFont(face,str(path)))

def norm(value):
    return ' '.join(str(value or '').translate(str.maketrans({
        '‐':'-','‑':'-','–':'-','—':'-','−':'-',' ':' ','\u00a0':' ',
        '“':'"','”':'"','‘':"'",'’':"'",'→':'to','≤':'<=','≥':'>='
    })).split())

def width(s,sz=10,f=FONT):
    return pdfmetrics.stringWidth(s,f,sz)

def wrap(s,maxw,sz=10,f=FONT):
    out=[]
    buf=''
    for word in norm(s).split():
        if buf and width(buf+' '+word,sz,f)>maxw:
            out.append(buf)
            buf=''
        # Retain every character of a long code even when no spaces are present.
        while width(word,sz,f)>maxw:
            n=1
            while n<len(word) and width(word[:n+1],sz,f)<=maxw:n+=1
            out.append(word[:n])
            word=word[n:]
        buf=(buf+' '+word).strip()
    return out+([buf] if buf else [])

def join(bits):
    return '   /   '.join(dict.fromkeys(str(v) for v in bits if v))

def reference(p):
    refs=[]
    if p.get('pn'):refs.append('SLB '+str(p['pn']))
    # A conditional confirmation can supersede a table of alternatives.
    # Show only the reviewed pair in that case (e.g. suspended legacy hose).
    review=p['followup']
    current={k:review.get(k,p.get(k)) for k in ('mfr','mpn')}
    options=review.get('options',p.get('options')) or []
    if review['verdict']=='confirm' and current['mpn']:options=[]
    if review['verdict']=='choice' and options:current['mpn']=''
    for obj in [current]+options:
        if obj.get('mpn'):
            refs.append(norm((obj.get('mfr') or 'OEM')+' '+str(obj['mpn'])))
    if not any(o.get('mpn') for o in [current]+options):
        refs.append((current['mfr'] or 'OEM')+' code unconfirmed')
    if p.get('parent'):refs.append('Parent '+str(p['parent']))
    return join(refs)

def citations(p):
    pages=[p.get('page'),p.get('drawing')]
    pdf=list(dict.fromkeys(str(x) for x in pages if x))
    further=[str(x) for x in (p.get('mpages') or [])]
    return join([
        'Parts PDF '+', '.join(pdf) if pdf else '',
        ('Table '+str(p['table'])) if p.get('table') else ('Fig. '+str(p['figure'])) if p.get('figure') else '',
        ('Item '+str(p['item'])) if p.get('item') else '',
        'Maintenance PDF '+', '.join(further) if further else '',
    ])

def layout(p):
    f=p['followup']
    check=norm(f.get('check'))
    if not check:raise ValueError('Missing field check for '+p['id'])
    title=norm(p['name'])
    if title.endswith(' · '+p['id']):title=title[:-len(' · '+p['id'])]
    lines={
        'name':wrap(title,SPAN-209,10.2,BOLD),
        'code':wrap(reference(p),SPAN-12,9.1),
        'pages':wrap(citations(p),SPAN-12,8.35),
        'check':wrap(check,SPAN-58,9.7)
    }
    h=108+sum(len(lines[k])*lead for k,lead in [('name',13),('code',12),('pages',11),('check',13)])
    return dict(p=p,lines=lines,height=h)

def arrange(data):
    groups={str(g['id']):g['name'] for g in data['groups']}
    eligible={g:[] for g in groups}
    seen=set()
    for p in data['items']:
        f=p.get('followup')
        if f is None:continue
        if f['verdict'] in ('release','reference'):continue
        if f['verdict'] not in STATUS:raise ValueError('Unknown follow-up decision for '+p['id'])
        if p['id'] in seen:raise ValueError('Duplicate field record '+p['id'])
        seen.add(p['id'])
        eligible[str(p['group'])].append(layout(p))
    pages=[]
    index=[]
    for g,rows in eligible.items():
        if not rows:continue
        start=len(pages)+2
        page=[]
        used=0
        for row in rows:
            if row['height']>648:raise ValueError('Single record exceeds page: '+row['p']['id'])
            if page and (used+row['height']>648 or len(page)==3):
                pages.append((g,groups[g],page))
                page=[]
                used=0
            page.append(row)
            used+=row['height']
        if page:pages.append((g,groups[g],page))
        # Avoid a last sheet with just one short record if 2 + 2 fits.
        if len(pages)+1>start and len(pages[-1][2])==1 and len(pages[-2][2])==3:
            if pages[-2][2][-1]['height']+pages[-1][2][0]['height']<=648:
                pages[-1][2].insert(0,pages[-2][2].pop())
        index.append((g,groups[g],start,len(pages)+1,len(rows)))
    return pages,index

class Form:
    def __init__(self,data,path):
        self.supplement=data.get('scope',False)
        self.pages,self.index=arrange(data)
        self.version=norm(data['version'])
        self.parent={}
        self.c=Canvas(str(path),pagesize=A4,pageCompression=1,invariant=1)
        self.c.setTitle('CBF-957 | Field verification checklist | '+self.version)
        self.c.setAuthor('CBF-957 Parts Portal')
        self.c.setSubject('Visual observations and document references for manual review')
        self.c.setViewerPreference('DisplayDocTitle','true')
        self.c.showOutline()

    def box(self,x,y,w,h,colour,r=0):
        self.c.setFillColor(HexColor(colour))
        self.c.roundRect(x,H-y-h,w,h,r,stroke=0,fill=1)

    def text(self,x,y,s,sz=10,f=FONT,ink=NAVY,align='left',maxw=None):
        s=str(s)
        if maxw and width(s,sz,f)>maxw+0.05:raise ValueError('Text overflow: '+s)
        self.c.setFillColor(HexColor(ink))
        self.c.setFont(f,sz)
        {'left':self.c.drawString,'right':self.c.drawRightString,'center':self.c.drawCentredString}[align](x,H-y,s)

    def para(self,x,y,s,w,sz=10,lead=14,f=FONT,ink=MID):
        for line in wrap(s,w,sz,f):
            self.text(x,y,line,sz,f,ink,maxw=w)
            y+=lead
        return y

    def entry(self,key,title,x,y,w,h=22,limit=24,multi=False,shared=False):
        form=self.c.acroForm
        form.textfield(name=key,tooltip=title,x=x,y=H-y-h,width=w,height=h,
            fontName='Helvetica',fontSize=10,fillColor=HexColor('#F9FBFD'),
            borderColor=HexColor('#8CA6BF'),textColor=HexColor('#122F4B'),
            borderWidth=.65,maxlen=limit,fieldFlags='multiline doNotScroll' if multi else 'doNotScroll',
            annotationFlags='print')
        if not shared:return
        # One logical field with a widget per sheet. A change to the unit or
        # checker on any page is shared across the entire inspection record.
        widget=form.fields.pop()
        attrs=self.c._doc.idToObject[widget.name].dict
        inheritable={k:attrs.pop(k) for k in ('FT','T','TU','DA','Ff','V','DV','MaxLen') if k in attrs}
        if key not in self.parent:
            kids=PDFArray([])
            root=form.getRef(PDFDictionary(dict(inheritable,Kids=kids)))
            form.fields.append(root)
            self.parent[key]=(root,kids)
        root,kids=self.parent[key]
        kids.sequence.append(widget)
        attrs['Parent']=root

    def labelled(self,key,label,x,y,w,limit,shared=False):
        self.text(x,y,label,min(8.5,8.5*w/width(label,8.5,BOLD)),BOLD,MID,maxw=w)
        self.entry(key,label,x,y+5,w,limit=limit,shared=shared)

    def identity(self,y):
        self.labelled('unit_serial','Unit serial number',L,y,182,26,True)
        self.labelled('checker','Recorded by',L+194,y,196,30,True)
        self.labelled('date','Date (YYYY-MM-DD)',L+402,y,SPAN-402,10,True)

    def header(self,num,category,title):
        c=self.c
        self.box(L,23,5,13,BLUE)
        self.text(L+12,34,'CBF-957',10.5,BOLD,BLUE)
        self.text(L+72,34,category.upper(),8.8,BOLD,MID)
        self.text(R,34,self.version,9.5,BOLD,MID,'right')
        self.text(L,64,title,22.5,BOLD,NAVY,maxw=SPAN)
        self.box(L,790,SPAN,.8,EDGE)
        self.text(L,807,'Observation record only. No authority to release, order or install parts.',8.5,BOLD,MID)
        self.text(R,807,f'Page {num} of {len(self.pages)+1}',9,BOLD,NAVY,'right')
        self.text(L,820,'CBF-957    /    Parts Manual v1.1    /    Maintenance Manual v1.3    /    Page references use PDF numbering.',7.7,FONT,MID)

    def cover(self):
        c=self.c
        c.bookmarkPage('overview')
        c.addOutlineEntry('Inspection record','overview')
        self.header(1,'Parts verification','Related components' if self.supplement else 'Field verification checklist')
        counts=Counter(row['p']['followup']['verdict'] for _,_,rows in self.pages for row in rows)
        count=sum(counts.values())
        self.text(L,86,f'{count} checks across {len(self.index)} assemblies. Use one copy for each unit.',10.6,FONT,MID)
        self.identity(112)
        self.labelled('site','Site or base',L,157,182,26)
        self.labelled('asset','Equipment tag',L+194,157,196,28)
        self.labelled('work_order','Work order',L+402,157,SPAN-402,18)
        self.box(L,202,SPAN,81,PAPER,5)
        self.box(L,202,3,81,BLUE)
        self.text(L+14,220,'Visual checks only',11.3,BOLD)
        y=self.para(L+14,238,'Use existing records or markings visible from an approved safe position. Follow site access and isolation rules. Leave guards, covers, hoses and fittings in place. Do not operate equipment for this check. If access is unsafe or identification is unclear, mark Unverified and refer the item for review.',SPAN-28,9.65,13)
        assert y<=288
        self.text(L,308,'Where to check',13,BOLD)
        self.text(R,308,'Select an assembly to open its first page.',8.8,FONT,MID,'right')
        ncols=1 if len(self.index)<=5 else 2
        nrows=(len(self.index)+ncols-1)//ncols
        limit=118
        step=min(22,limit/max(nrows,1))
        if step<12:raise ValueError('Index exceeds an A4 page')
        colw=(SPAN+14)/ncols-14
        for i,(g,name,start,end,qty) in enumerate(self.index):
            x=L+(i//nrows)*(colw+14)
            y=330+(i%nrows)*step
            self.text(x,y,g,9,BOLD,BLUE)
            self.text(x+22,y,norm(name),9.5,BOLD,NAVY,maxw=colw-124)
            self.text(x+colw-61,y,f'{qty} '+('item' if qty==1 else 'items'),8.6,FONT,MID,'right')
            pages=f'{start}-{end}' if start!=end else str(start)
            self.text(x+colw,y,'p. '+pages,9,BOLD,BLUE,'right')
            self.box(x,y+4,colw,.6,FAINT)
            c.linkRect('', 'group'+g,(x,H-y-4,x+colw,H-y+10),relative=0,thickness=0)
        if not count:self.text(L,330,'No field checks are pending in this catalog.',10,FONT,MID)
        self.text(L,466,'Catalog restrictions',13,BOLD)
        rules=[
            ('hold','Keep blocked. Route discrepancies to engineering for documented resolution.'),
            ('confirm','Record the installed marking or the vehicle-specific evidence requested.'),
            ('choice','Identify one listed maker and part number. Include fit evidence if requested.'),
        ]
        for i,(mode,label) in enumerate(rules):
            y=480+i*24
            name,ink,bg=STATUS[mode]
            self.box(L,y,113,18,bg,3)
            self.text(L+56.5,y+12.5,f'{name}   {counts[mode]}',8.4,BOLD,ink,'center')
            self.text(L+124,y+12.5,label,9.45,FONT,NAVY,maxw=SPAN-124)
        self.text(L,574,'Verification handoff',13,BOLD)
        y=self.para(L,592,'Mark Captured for legible evidence, Conflict for a discrepancy or Unverified for missing information. Record the photo or document ID. Keep evidence with the work order. See the catalog for supplier sources. A reviewer can acknowledge this record only. All ordering and engineering approvals remain separate.',SPAN,9.7,13.5)
        assert y<644
        self.text(L,650,'Open items, responsible person and next action',8.7,BOLD,MID)
        self.entry('next_action','Open items, responsible person and next action',L,656,SPAN,47,210,True)
        self.labelled('reviewer','Review acknowledged by',L,723,182,26)
        self.labelled('review_ref','Review record or signature',L+194,723,196,30)
        self.labelled('review_date','Review date (YYYY-MM-DD)',L+402,723,SPAN-402,10)
        self.text(L,772,'Save a copy in a PDF form reader or print the relevant sheets. A typed name records acknowledgement only.',8.65,FONT,MID)
        c.showPage()

    def row(self,row,top,h):
        p=row['p']
        code=p['id']
        lines=row['lines']
        verdict=p['followup']['verdict']
        badge,ink,bg=STATUS[verdict]
        self.box(L,top,SPAN,.95,EDGE)
        self.text(L+4,top+17,code,9.1,BOLD,BLUE,maxw=92)
        self.box(R-99,top+5,99,17,bg,3)
        self.text(R-49.5,top+17,badge,8.45,BOLD,ink,'center')
        y=top+17
        for line in lines['name']:
            self.text(L+100,y,line,10.2,BOLD,NAVY)
            y+=13
        y+=3
        for line in lines['code']:
            self.text(L+4,y,line,9.1,FONT,NAVY)
            y+=12
        for line in lines['pages']:
            self.text(L+4,y,line,8.35,FONT,MID)
            y+=11
        y+=5
        self.text(L+4,y,'CHECK',8.6,BOLD,BLUE)
        for line in lines['check']:
            self.text(L+49,y,line,9.7,FONT,NAVY)
            y+=13
        y+=5
        self.text(L+4,y,'Observed marking, location or discrepancy',8.45,BOLD,MID)
        self.text(L+355,y,'Photo or document ID',8.45,BOLD,MID)
        left=top+h-y
        fh=min(65,left-39)
        assert fh>=37,(code,fh)
        self.entry(code+'_observation',code+' observed marking, location or discrepancy',L+4,y+5,340,fh,135 if fh>=50 else 90,True)
        self.entry(code+'_reference',code+' photo or document ID',L+355,y+5,SPAN-359,fh,62 if fh>=50 else 40,True)
        y=y+fh+22
        self.text(L+4,y,'Evidence',8.8,BOLD,MID)
        for idx,label in enumerate(('Captured','Conflict','Unverified')):
            x=L+68+idx*91
            self.c.acroForm.radio(name=code+'_disposition',value=label,tooltip=code+' evidence disposition',
                x=x,y=H-y-2,size=10.4,borderWidth=.8,borderColor=HexColor('#52728E'),
                textColor=HexColor(BLUE),fillColor=HexColor(WHITE),fieldFlags='radio noToggleToOff',annotationFlags='print')
            self.text(x+15,y,label,8.9,FONT)
        if verdict=='hold':self.text(R-4,y,'No release from field evidence',8.25,BOLD,ink,'right')
        assert y<top+h-6

    def render(self):
        self.cover()
        prior=None
        for n,(g,name,rows) in enumerate(self.pages,2):
            if g!=prior:
                self.c.bookmarkPage('group'+g)
                self.c.addOutlineEntry(g+'  '+name,'group'+g)
                prior=g
            self.header(n,'Field verification',g+'   '+name)
            self.identity(84)
            self.text(L,128,'Use visible markings or existing records only. Leave equipment untouched. Record references exactly as seen.',8.8,FONT,MID)
            y=137
            extra=min(25,(648-sum(row['height'] for row in rows))/len(rows))
            for row in rows:
                h=row['height']+extra
                self.row(row,y,h)
                y+=h
            assert y<=785.01
            self.c.showPage()
        self.c.save()
        print('Field checklist:',sum(len(r) for _,_,r in self.pages),'items,',len(self.pages)+1,'pages')

if __name__=='__main__':
    root=Path('public')
    catalog=json.loads((root/'catalog.json').read_text(encoding='utf8'))
    for scope,label in [(False,'Field-checklist'),(True,'Related-checklist')]:
        data={**catalog,'items':[p for p in catalog['items'] if p.get('followup') and bool(p.get('adjacent'))==scope],'scope':scope}
        Form(data,root/(label+'.pdf')).render()
