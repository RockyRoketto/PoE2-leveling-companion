exec(open('tree.py',encoding='utf-8').read())
import os,urllib.request,html
from concurrent.futures import ThreadPoolExecutor
OUT=sys.argv[1]; IDX=open(sys.argv[2],encoding='utf-8').read(); IC=os.path.join(OUT,'icons'); os.makedirs(IC,exist_ok=True)
CDN='https://cdn.poe2db.tw/image/'
rd=lambda n:open('pg/'+n+'.html',encoding='utf-8').read()
tx=lambda t:re.sub(r'\s+([.,:;%)])',r'\1',re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',t)))).strip()
urls={}
def icon(u):
    if not u: return None
    b=re.sub(r'[^A-Za-z0-9_-]','',u.split('/')[-1].rsplit('.',1)[0])
    while urls.get(b.lower(),(u,))[0]!=u: b+='_'
    urls[b.lower()]=(u,); return b.lower()
def get(u):
    for t in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=40).read()
        except Exception as e: err=e
    return None
# предметы
items={}
for c in 'Bows Quivers Body_Armours Boots Gloves Helmets Rings Amulets Belts'.split()+json.load(open('todo.json'))['cls']:
    for u,body in re.findall(r'<img[^>]*src="(https://cdn[^"]+\.webp)"[^>]*></a></div><div class="flex-grow-1 ms-2">(.{0,700})',rd(c),re.S):
        m=re.search(r'<span class="uniqueName">([^<]+)',body[:500]) or re.match(r'<a class="whiteitem[^"]*"[^>]*>([^<]+)</a>',body)
        if m: items.setdefault(html.unescape(m.group(1)),icon(u))
print('items',len(items))
# скиллы
G=dict(re.findall(r"'([^']+)':'([^']+)'",re.search(r'const GLOSS=\{(.*?)\};',IDX,re.S).group(1)))
skills={}
for en,ru in G.items():
    p='pg/'+en.replace(' ','_')+'.html'
    if not os.path.exists(p): continue
    h=open(p,encoding='utf-8').read(); i=h.find('newItemPopup'); b=h[i:i+9000]
    m=re.search(r'https://cdn[^"\' )]+skillicons/4k/[^"\' )]+\.webp',b,re.I) or re.search(r'https://cdn[^"\' )]+/(?:SkillIcons|Gems)/[^"\' )]+\.webp',b,re.I)
    t=tx(b); lv=re.search(r'Требуется: ?Уровень \((\d+)',t); d=re.search(r'secDescrText">(.*?)</div>',b,re.S)
    skills[en]={'ru':ru,'i':icon(m and m.group(0)),'lv':int(lv.group(1)) if lv else None,'d':tx(d.group(1)) if d else ''}
# локации
acts=[];zones={}
MR=re.compile(r'<img[^>]*src="[^"]*/(WorldMapContent\w+)\.webp"[^>]*></div><div class="flex-grow-1 ms-2">(.*?)(?=<div class="col"><div class="d-flex border-top|</div>\s*</div><div\s+class="card)',re.S)
slugid={}
for a in range(1,7):
    h=rd(f'Act_{a}'); tb=h[h.find('Area" class="tab-pane'):]; tb=tb[:tb.find('</tbody>')]; ids=[]
    for row in tb.split('<tr>')[1:]:
        m=re.match(r'<td><a class="WorldAreas"[^>]*href="([^"]+)">([^<]+)</a></td><td>(\d+)',row)
        if not m: continue
        sl=m.group(1).split('/')[-1]; z=rd(sl.replace('%','_')); 
        blk=next((b for b in re.split(r'(?=<span data-tabname=)',z) if re.search(r'>Id: <span[^>]*>G\d|>Id: <span[^>]*>P\d|>Act: ',b) and f'>{a}</span>' in b),z)
        idm=re.search(r'>Id: <span[^>]*>([^<]+)',blk)
        if not idm: print('no id',sl); continue
        zid=idm.group(1); slugid[sl]=zid
        obj={}
        for ic_,body in MR.findall(blk[blk.find('Objectives /'):] if 'Objectives /' in blk else ''):
            nm=tx(re.match(r'<div>(.*?)</div>',body,re.S).group(1)) if body.startswith('<div>') else ''
            if not nm: continue
            o=obj.setdefault(nm,{'n':nm,'k':ic_.replace('WorldMapContent','').replace('Done',''),'r':[]})
            for li in re.findall(r'<li>(.*?)</li>',body,re.S):
                t=tx(li); t=t.split('Даёт ',1)[-1]
                if t not in o['r']: o['r'].append(t)
        for nm,rw in re.findall(r'<span class="UniqueItem">([^<]+)</span></span>\s*\((.*?)\)',row,re.S):
            o=obj.setdefault(nm,{'n':nm,'k':'BossUpgrade','r':[]})
            if not o['r']: o['r'].append(tx(rw))
        boss=[tx(x) for x in re.findall(r'WorldMapContent(?:Act)?Boss(?:Upgrade)?\.webp"[^>]*>\s*<span class="UniqueItem">([^<]+)',row)]
        cn=re.search(r'Connections:(.*?)</div>',blk,re.S)
        zones[zid]={'n':m.group(2),'s':sl,'a':a,'l':int(m.group(3)),'t':int('town24' in row),'w':int('waypoint24' in row),'b':boss,'o':list(obj.values()),'c':re.findall(r'href="([^"]+)"',cn.group(1)) if cn else []}
        ids.append(zid)
    # сетка карты
    g=[]; i=h.find('<table class="actmap"')
    if i>0:
        for r_,tr in enumerate(re.findall(r'<tr>(.*?)</tr>',h[i:h.find('</table>',i)],re.S)):
            col=0
            for attrs,c in re.findall(r'<td([^>]*)>(.*?)</td>',tr,re.S):
                sp=re.search(r'colspan="?(\d+)',attrs); m=re.search(r'href="([^"]+)"',c)
                if m: g.append([r_,col,m.group(1).split('/')[-1]])
                elif tx(c): g.append([r_,col,tx(c),1])
                col+=int(sp.group(1)) if sp else 1
    acts.append({'n':a,'z':ids,'g':g})
for z in zones.values(): z['c']=[slugid[c.split('/')[-1]] for c in z['c'] if c.split('/')[-1] in slugid]
for A in acts:
    bad=[c for c in A['g'] if len(c)==3 and c[2] not in slugid]
    if bad: print('grid unknown act',A['n'],bad)
    A['g']=[[c[0],c[1],slugid[c[2]]] if len(c)==3 else c for c in A['g'] if len(c)==4 or c[2] in slugid]
    print('act',A['n'],len(A['z']),'grid',len([c for c in A['g'] if len(c)==3]))
# дерево: путь по порядку гайда
ROOT=50459
st=re.search(r'const PASS_STAGES=\[(.*?)\n\];',IDX,re.S).group(1)
PR=dict(re.findall(r"'([^']+)':'([^']+)'",re.search(r'const PASS_RU=\{(.*?)\};',IDX,re.S).group(1)))
stages=[];need=set()
for sid,body in re.findall(r"id:'(s\d)'(.*?)tip:",st,re.S):
    main=re.findall(r"'([^']+)'",re.search(r'main:\[(.*?)\]',body,re.S).group(1)); pts=int(re.search(r'pts:(\d+)',body).group(1))
    own={ROOT};plan=[];tg={hid(n):n for n in main}
    for n in main:
        t=hid(n)
        if t in own: plan.append([n,t,[]]); continue
        D={o:0 for o in own};pv={};q=[(0,o) for o in own];heapq.heapify(q)
        while q:
            d,u=heapq.heappop(q)
            if d>D[u]: continue
            if u==t: break
            for w in E[u]:
                if N[w][2]=='keystone': continue
                c=d+1-(0.01 if w in tg else 0)
                if c<D.get(w,1e9): D[w]=c;pv[w]=u;heapq.heappush(q,(c,w))
        p=[t]
        while p[-1] in pv: p.append(pv[p[-1]])
        p=[x for x in p[::-1] if x not in own]; own|=set(p); plan.append([n,t,p])
    need|=own; stages.append({'id':sid,'plan':plan}); print(sid,'очков пути',len(own)-1,'в гайде',pts)
# единый маршрут без сбросов: только то, что остаётся в финальной версии билда
fin={x[0] for x in stages[-1]['plan']}; own={ROOT}; route=[]; seen=set()
for S_ in stages:
    for n,t,_ in S_['plan']:
        if n not in fin or n in seen: continue
        seen.add(n)
        if t in own: continue
        D={o:0 for o in own};pv={};q=[(0,o) for o in own];heapq.heapify(q)
        while q:
            d,u=heapq.heappop(q)
            if d>D[u]: continue
            if u==t: break
            for w in E[u]:
                if N[w][2]=='keystone': continue
                if d+1<D.get(w,1e9): D[w]=d+1;pv[w]=u;heapq.heappush(q,(d+1,w))
        p=[t]
        while p[-1] in pv: p.append(pv[p[-1]])
        p=[x for x in p[::-1] if x not in own]; own|=set(p); route.append([n,t,p])
need|=own; print('маршрут',len(own)-1,[(r[0],len(r[2])) for r in route])
def hov(n):
    u=N[n][3].replace('&amp;','&'); u='https://poe2db.tw/ru/hover'+u if u.startswith('?') else u
    b=get(u)
    if not b: return n,None
    t=b.decode('utf-8'); nm=re.search(r'class="lc">(.*?)</span>\s*</div>',t,re.S); im=re.search(r'https://cdn[^"\' ]+skillicons/passives/[^"\' ]+\.webp',t,re.I)
    return n,{'n':tx(nm.group(1)) if nm else '?','d':[tx(x) for x in re.findall(r'<div class="implicitMod">(.*?)</div>',t,re.S)],'i':im and im.group(0)}
with ThreadPoolExecutor(5) as ex: H=dict(ex.map(hov,need))
print('hover',len(H),'нет',[n for n in H if not H[n]])
info={n:{'n':v['n'],'d':v['d'],'i':icon(v['i'])} for n,v in H.items() if v}
P={}
for en in list(PR)+[]:
    h=rd(en.replace(' ','_')); i=h.find('newItemPopup'); b=h[i:i+6000]
    im=re.search(r'https://cdn[^"\' ]+skillicons/passives/[^"\' ]+\.webp',b,re.I)
    ds=[tx(x) for x in re.findall(r'<div class="(?:implicitMod|explicitMod)">(.*?)</div>',b,re.S)] or [tx(x) for x in re.findall(r'<li>(.*?)</li>',b,re.S)][:6]
    P[en]={'ru':PR[en],'d':ds,'i':icon(im and im.group(0))}
R=6500; rx,ry=N[ROOT][:2]
vis={n for n,v in N.items() if n in need or (E[n] and v[0]>-1500 and v[1]>-3500 and v[0]**2+v[1]**2<11000**2)}
tree={'root':ROOT,'route':route,'info':info,'pass':P,'nodes':{n:[int(N[n][0]),int(N[n][1]),'bnk'.index(N[n][2][0])] for n in vis},'edges':[[a,b] for a in vis for b in E[a] if a<b and b in vis]}
miss_=[]
def dl(kv):
    k,(u,)=kv; p=os.path.join(IC,k+'.webp')
    if os.path.exists(p): return
    b=get(u)
    if b and b[:4]==b'RIFF': open(p,'wb').write(b)
    else: miss_.append(u)
with ThreadPoolExecutor(6) as ex: list(ex.map(dl,list(urls.items())))
for n,o in (('items',items),('skills',skills),('world',{'acts':acts,'zones':zones}),('tree',tree)):
    json.dump(o,open(os.path.join(OUT,n+'.json'),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('icons',len(urls),'fail',len(miss_),miss_[:5])
