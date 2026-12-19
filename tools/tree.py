import re,sys,json,heapq,itertools
sys.stdout.reconfigure(encoding='utf-8')
h=open('pg/Vile_Wounds.html',encoding='utf-8').read(); i=h.find('id="passive_skill_tree"'); s=h[i:h.find('</svg>',i)]
N={}
for c,x,y,r,n,hv in re.findall(r'<circle class="([^"]*)" cx="(-?[\d.]+)" cy="(-?[\d.]+)" r="(\d+)" id="n(\d+)" data-hover="([^"]*)"',s): N[int(n)]=(float(x),float(y),c.strip(),hv)
E={n:set() for n in N}; miss=set()
for a,b in re.findall(r"id='c(\d+)-(\d+)'",s):
    a,b=int(a),int(b)
    for q in(a,b):
        if q not in N: miss.add(q); E.setdefault(q,set())
    E[a].add(b);E[b].add(a)
def hid(n):
    t=open('pg/'+n.replace(' ','_')+'.html',encoding='utf-8').read(); return int(re.search(r'PassiveSkillsHash</div>\s*<div class="value">(\d+)',t).group(1))
