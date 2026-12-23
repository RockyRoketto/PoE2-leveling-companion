/* ---------- вкладка дерева ---------- */
const NODE_R=[42,62,80],SET_COL=[null,'#ff8f6b','#5fd0c0'];
let bgOf=null,bg='';
function treeBg(T){
  if(bgOf!==T){const N=T.nodes;bgOf=T;bg=`<path d="${T.edges.map(([a,b])=>`M${N[a][0]} ${N[a][1]}L${N[b][0]} ${N[b][1]}`).join('')}" fill="none" stroke="#3a3126" stroke-width="9"/><g fill="#0d0a08" stroke="#4a3f31" stroke-width="10">${Object.entries(N).map(([i,[x,y,t]])=>`<circle data-tip="node:${i}" cx="${x}" cy="${y}" r="${NODE_R[t]}"/>`).join('')}</g>`}
  return bg}
function tTree(){
  if(!DB.tree)return'';const all=seq(),q=rest();if(!all.length)return'<div class="mu">'+tt('tree.none')+'</div>';
  const T=DB.tree,N=T.nodes,root=treeRoot(build.class,T),own=new Set([root,...owned()]),plan=new Set(q.map(x=>x.n)),can=readyNow(q),nx=new Set(can.length?can.filter((x,i)=>can.findIndex(y=>y.s===x.s)===i).map(x=>x.n):q.slice(0,1).map(x=>x.n)),st=new Map(all.map(x=>[+x.n,x.s||0])),soon=new Set(q.slice(0,8).map(x=>x.n)),f0=free();
  if(!view){const f=[...q.slice(0,7).map(x=>N[x.n]),...(own.size<7||!q.length?[N[root]]:[])],x=f.map(p=>p[0]),y=f.map(p=>p[1]),c=[(Math.min(...x)+Math.max(...x))/2,(Math.min(...y)+Math.max(...y))/2],w=Math.max(1700,(Math.max(...x)-Math.min(...x))*1.35,(Math.max(...y)-Math.min(...y))*2.3);view=[c[0]-w/2,c[1]-w*.33,w,w*.66]}
  const near=x=>own.has(x)||soon.has(x),way=x=>own.has(x)||plan.has(x),apart=(a,b)=>st.get(a)&&st.get(b)&&st.get(a)!==st.get(b); // узлы разных наборов не соединяются
  const num=(i,x,y,r)=>st.get(i)?`<text x="${x+r*.8}" y="${y-r*.8}" font-size="74" font-weight="700" fill="${SET_COL[st.get(i)]}" stroke="#0d0a08" stroke-width="12" paint-order="stroke">${WSET_NAME[st.get(i)]}</text>`:'';
  // взятое и путь рисуем поверх общего фона, он одинаковый при каждой перерисовке
  const e=T.edges.filter(([a,b])=>way(a)&&way(b)&&!apart(a,b)).map(([a,b])=>{const o=own.has(a)&&own.has(b),s=near(a)&&near(b);return`<line x1="${N[a][0]}" y1="${N[a][1]}" x2="${N[b][0]}" y2="${N[b][1]}" stroke="${o?'#e8bd6c':s?'#b8bcff':'#6f5a38'}" stroke-width="${o||s?16:11}"/>`}).join('');
  const c=[...new Set([...own,...plan])].filter(i=>N[i]).map(i=>{const[x,y,t]=N[i],r=NODE_R[t];
    if(own.has(i))return`<g data-tip="node:${i}"><circle cx="${x}" cy="${y}" r="${r}" fill="#0d0a08"/><circle cx="${x}" cy="${y}" r="${r*.6}" fill="#6b4a20" stroke="${SET_COL[st.get(i)]||'#e8bd6c'}" stroke-width="8"/><path d="M${x-r*.27} ${y}l${r*.2} ${r*.22}l${r*.36} ${-r*.42}" fill="none" stroke="#fff3d8" stroke-width="9"/>${num(i,x,y,r)}</g>`;
    const ic=nodeInfo(i)?.i;
    return`<g data-tip="node:${i}"><circle cx="${x}" cy="${y}" r="${r}" fill="#0d0a08"/>${ic?`<image href="/data/icons/${ic}.webp" x="${x-r}" y="${y-r}" width="${r*2}" height="${r*2}" style="clip-path:circle(50%)" opacity="${near(i)?1:.5}"/>`:''}<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${SET_COL[st.get(i)]||(soon.has(i)?'#b8bcff':'#8a6a3c')}" stroke-width="10"/>${num(i,x,y,r)}${nx.has(i)?`<circle class="pulse" cx="${x}" cy="${y}" r="${r+26}" fill="none" stroke="#fff" stroke-width="14"/>`:''}</g>`}).join('');
  const tg=q[0]?.t,n=q.filter(x=>x.t===tg&&x.s===q[0].s).length,u=useNow(),tot=setUse(all.map(x=>x.s));
  return`<div class="acts"><span style="flex:1">${tt('tree.spent',{n:'<b>'+spent()+'</b>'})}${f0?`, <b class="ok">${tt('tree.free',{n:f0})}</b>`:`, ${tt('tree.nextAt',{n:S.lvl+1})}`}${twoSets()?[1,2].map(s=>` <span class="wsn">${setTag(s)} ${u[s]}/${tot[s]}</span>`).join(''):''}</span>${auto()?'':`<button class="lbtn" data-pt="-1" title="${tt('tree.less')}">−</button><button class="lbtn" data-pt="1" title="${tt('tree.more')}">+</button>`}<button class="lbtn" data-a="center">${tt('tree.toNext')}</button></div>
   <svg class="tree" viewBox="${view.join(' ')}">${treeBg(T)}${e}${c}</svg><div class="zm"><button class="lbtn" data-zoom=".7" title="${tt('tree.zoomIn')}" aria-label="${tt('tree.zoomIn')}">+</button><button class="lbtn" data-zoom="1.43" title="${tt('tree.zoomOut')}" aria-label="${tt('tree.zoomOut')}">−</button></div>
   ${tg?`<h3 class="rule" data-tip="node:${tg}">${esc(tt('tree.goal',{name:nodeInfo(tg).n,n}))}${setTag(q[0].s)}</h3>`:''}
   <div class="two">${q.slice(0,4).map(x=>{const f=nodeInfo(x.n);return`<div class="ln" data-tip="node:${x.n}">${im(f.i,'ic r')}<div><span class="tag">${x.lvl<=S.lvl?tt('tree.now'):tt('lvl',{n:x.lvl})}${setTag(x.s)}</span><b>${esc(f.n)}</b><span class="mu">${esc(f.d[0]||'')}</span></div></div>`}).join('')}</div>`}
/* ---------- мышь в дереве ---------- */
// плитка и крупный вид показывают одно и то же место, поэтому двигаем оба
const setView=()=>document.querySelectorAll('svg.tree').forEach(s=>s.setAttribute('viewBox',view.join(' ')));
// точка под мышкой остаётся на месте, без мышки зум идёт от середины
function zoomTree(f,s,x,y){f=Math.max(900/view[2],Math.min(30000/view[2],f));const r=s.getBoundingClientRect(),k=Math.max(view[2]/r.width,view[3]/r.height),dx=x==null?0:(x-r.left-r.width/2)*k,dy=x==null?0:(y-r.top-r.height/2)*k,w=view[2]*f,h=view[3]*f;
  view=[view[0]+view[2]/2+dx*(1-f)-w/2,view[1]+view[3]/2+dy*(1-f)-h/2,w,h];setView()}
// когда листают сами плитки и дерево проезжает под мышкой, оно не перехватывает колесо
let wheelAt=0;
document.addEventListener('wheel',e=>{const s=e.target.closest?.('svg.tree');if(!s||s.closest('.tiles')&&e.timeStamp-wheelAt<250){wheelAt=e.timeStamp;return}e.preventDefault();zoomTree(e.deltaY>0?1.2:1/1.2,s,e.clientX,e.clientY)},{passive:false});
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-zoom]');if(b)zoomTree(+b.dataset.zoom,b.closest('.zm').previousElementSibling)});
document.addEventListener('pointerdown',e=>{const s=e.target.closest?.('svg.tree');if(s){const r=s.getBoundingClientRect();drag=[e.clientX,e.clientY,[...view],Math.max(view[2]/r.width,view[3]/r.height)]}});
addEventListener('pointermove',e=>{if(!drag)return;view[0]=drag[2][0]-(e.clientX-drag[0])*drag[3];view[1]=drag[2][1]-(e.clientY-drag[1])*drag[3];setView()});
addEventListener('pointerup',()=>drag=null);addEventListener('pointercancel',()=>drag=null);
