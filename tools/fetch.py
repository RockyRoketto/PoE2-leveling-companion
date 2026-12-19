import re,os,sys,json,urllib.request,urllib.parse,time
from concurrent.futures import ThreadPoolExecutor
sys.stdout.reconfigure(encoding='utf-8')
idx=open(sys.argv[1],encoding='utf-8').read()
slug=lambda n:n.replace(' ','_')
P=re.search(r'const PASS_RU=\{(.*?)\};',idx,re.S).group(1); G=re.search(r'const GLOSS=\{(.*?)\};',idx,re.S).group(1)
names=re.findall(r"'([^']+)':'",P)+re.findall(r"'([^']+)':'",G)
zones=[]
for a in range(1,7):
    h=open(f'pg/Act_{a}.html',encoding='utf-8').read()
    tb=h[h.find('Area" class="tab-pane'):]; tb=tb[:tb.find('</tbody>')]
    zones+=re.findall(r'<tr><td><a class="WorldAreas"[^>]*href="([^"]+)"',tb)
cls='Wands Staves Sceptres Spears Shields Foci Bucklers Quarterstaves One_Hand_Maces Two_Hand_Maces Crossbows Life_Flasks Mana_Flasks Charms Talismans Jewels'.split()
todo=[z.split('/')[-1] for z in zones]+[slug(n) for n in names]+cls
json.dump({'zones':zones,'names':names,'cls':cls},open('todo.json','w'))
def f(n):
    p='pg/'+n.replace('%','_')+'.html'
    if os.path.exists(p) and os.path.getsize(p)>5000: return n,1
    for t in range(3):
        try:
            b=urllib.request.urlopen(urllib.request.Request('https://poe2db.tw/ru/'+n,headers={'User-Agent':'Mozilla/5.0'}),timeout=40).read()
            open(p,'wb').write(b); return n,1
        except Exception as e:
            r=repr(e)
            if '404' in r: break
            time.sleep(1+t)
    return n,r
with ThreadPoolExecutor(5) as ex: R=list(ex.map(f,dict.fromkeys(todo)))
print(len(R),[r for r in R if r[1]!=1]); print(len(zones))
