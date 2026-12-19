/* ---------- вкладка дерева ---------- */
function tTree(){
  if(!DB.tree)return'';const all=seq(),q=rest();if(!all.length)return'<div class="mu">Точный путь есть только для Следопыта.</div>';
  const T=DB.tree,N=T.nodes,own=new Set([T.root,...owned()]),plan=new Set(q.map(x=>x.n)),nx=q[0]?.n,soon=new Set(q.slice(0,8).map(x=>x.n)),f0=free();
  if(!view){const f=[...q.slice(0,7).map(x=>N[x.n]),...(own.size<7||!q.length?[N[T.root]]:[])],x=f.map(p=>p[0]),y=f.map(p=>p[1]),c=[(Math.min(...x)+Math.max(...x))/2,(Math.min(...y)+Math.max(...y))/2],w=Math.max(1700,(Math.max(...x)-Math.min(...x))*1.35,(Math.max(...y)-Math.min(...y))*2.3);view=[c[0]-w/2,c[1]-w*.33,w,w*.66]}
  const near=x=>own.has(x)||soon.has(x),way=x=>own.has(x)||plan.has(x);
  const e=T.edges.map(([a,b])=>{const o=own.has(a)&&own.has(b),p=way(a)&&way(b),s=near(a)&&near(b);return`<line x1="${N[a][0]}" y1="${N[a][1]}" x2="${N[b][0]}" y2="${N[b][1]}" stroke="${o?'#e8bd6c':s?'#b8bcff':p?'#6f5a38':'#2b241b'}" stroke-width="${o||s?16:p?11:8}"/>`}).join('');
  const c=Object.entries(N).map(([i,[x,y,t]])=>{i=+i;const inf=T.info[i],o=own.has(i),p=plan.has(i),r=t===1?62:t===2?80:42;
    if(o)return`<g ${inf?`data-tip="node:${i}"`:''}><circle cx="${x}" cy="${y}" r="${r*.6}" fill="#6b4a20" stroke="#e8bd6c" stroke-width="8"/><path d="M${x-r*.27} ${y}l${r*.2} ${r*.22}l${r*.36} ${-r*.42}" fill="none" stroke="#fff3d8" stroke-width="9"/></g>`;
    return`<g ${inf?`data-tip="node:${i}"`:''} opacity="${o||p?1:.45}"><circle cx="${x}" cy="${y}" r="${r}" fill="#0d0a08"/>${inf?.i&&p?`<image href="/data/icons/${inf.i}.webp" x="${x-r}" y="${y-r}" width="${r*2}" height="${r*2}" style="clip-path:circle(50%)" opacity="${near(i)?1:.5}"/>`:''}<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${o?'#e8bd6c':soon.has(i)?'#b8bcff':p?'#8a6a3c':'#3a3126'}" stroke-width="${o?14:10}"/>${i===nx?`<circle class="pulse" cx="${x}" cy="${y}" r="${r+26}" fill="none" stroke="#fff" stroke-width="14"/>`:''}</g>`}).join('');
  const tg=q[0]?.t,n=q.filter(x=>x.t===tg).length;
  return`<div class="acts"><span style="flex:1">Вкачано <b>${spent()}</b>${f0?`, <b class="ok">свободно ${f0}</b>`:`, следующее очко на ${S.lvl+1} уровне`}</span>${auto()?'':'<button class="lbtn" data-pt="-1" title="Вложил меньше">−</button><button class="lbtn" data-pt="1" title="Вложил больше">+</button>'}<button class="lbtn" data-a="center">К следующему</button></div>
   <svg class="tree" viewBox="${view.join(' ')}">${e}${c}</svg><div class="zm"><button class="lbtn" data-zoom=".7" title="Приблизить" aria-label="Приблизить">+</button><button class="lbtn" data-zoom="1.43" title="Отдалить" aria-label="Отдалить">−</button></div>
   ${tg?`<h3 class="rule" data-tip="node:${DB.tree.route.find(x=>x[0]===tg)[1]}">Цель: ${esc(T.pass[tg].ru)}, ещё ${n} ${pl(n,'очко','очка','очков')}</h3>`:''}
   <div class="two">${q.slice(0,4).map((x,i)=>{const f=nodeInfo(x.n);return`<div class="ln" data-tip="node:${x.n}">${im(f.i,'ic r')}<div><span class="tag">${i<f0?'сейчас':(S.lvl+1+i-f0)+' уровень'}</span><b>${esc(f.n)}</b><span class="mu">${esc(f.d[0]||'')}</span></div></div>`}).join('')}</div>`}
/* ---------- мышь в дереве ---------- */
// плитка и крупный вид показывают одно и то же место, поэтому двигаем оба
const setView=()=>document.querySelectorAll('svg.tree').forEach(s=>s.setAttribute('viewBox',view.join(' ')));
// точка под мышкой остаётся на месте, без мышки зум идёт от середины
function zoomTree(f,s,x,y){f=Math.max(900/view[2],Math.min(14000/view[2],f));const r=s.getBoundingClientRect(),k=Math.max(view[2]/r.width,view[3]/r.height),dx=x==null?0:(x-r.left-r.width/2)*k,dy=x==null?0:(y-r.top-r.height/2)*k,w=view[2]*f,h=view[3]*f;
  view=[view[0]+view[2]/2+dx*(1-f)-w/2,view[1]+view[3]/2+dy*(1-f)-h/2,w,h];setView()}
// когда листают сами плитки и дерево проезжает под мышкой, оно не перехватывает колесо
let wheelAt=0;
document.addEventListener('wheel',e=>{const s=e.target.closest?.('svg.tree');if(!s||s.closest('.tiles')&&e.timeStamp-wheelAt<250){wheelAt=e.timeStamp;return}e.preventDefault();zoomTree(e.deltaY>0?1.2:1/1.2,s,e.clientX,e.clientY)},{passive:false});
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-zoom]');if(b)zoomTree(+b.dataset.zoom,b.closest('.zm').previousElementSibling)});
document.addEventListener('pointerdown',e=>{const s=e.target.closest?.('svg.tree');if(s){const r=s.getBoundingClientRect();drag=[e.clientX,e.clientY,[...view],Math.max(view[2]/r.width,view[3]/r.height)]}});
addEventListener('pointermove',e=>{if(!drag)return;view[0]=drag[2][0]-(e.clientX-drag[0])*drag[3];view[1]=drag[2][1]-(e.clientY-drag[1])*drag[3];setView()});
addEventListener('pointerup',()=>drag=null);addEventListener('pointercancel',()=>drag=null);
