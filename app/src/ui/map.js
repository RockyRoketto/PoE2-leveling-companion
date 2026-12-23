/* ---------- карта ---------- */
function split2(n){const w=n.split(' ');if(n.length<12||w.length<2)return[n];let m=1,best=99;for(let j=1;j<w.length;j++){const d=Math.abs(w.slice(0,j).join(' ').length-w.slice(j).join(' ').length);if(d<best)best=d,m=j}return[w.slice(0,m).join(' '),w.slice(m).join(' ')]}
function tMap(){
  if(inEnd())return tEnd();
  const A=DB.world.acts;if(!A.length)return'';const cur=curAct(),a=actSel||cur,id=zoneId(),nz=nextZone(),pos={};
  const cells=(A[a-1].g||[]).filter(c=>c.length===3);
  if(cells.length){const xs=[...new Set(cells.map(c=>c[1]))].sort((x,y)=>x-y),ys=[...new Set(cells.map(c=>c[0]))].sort((x,y)=>x-y);cells.forEach(c=>pos[c[2]]??=[xs.indexOf(c[1]),ys.indexOf(c[0])])}
  else A[a-1].z.filter(i=>/^G/.test(i)).sort((x,y)=>(Z()[y].t-Z()[x].t)||Z()[x].l-Z()[y].l).forEach((i,n)=>{const r=Math.floor(n/4),c=n%4;pos[i]=[r%2?3-c:c,r]});
  const P=Object.entries(pos);
  if(Math.max(...P.map(p=>p[1][1]))>7){const half=Math.ceil((Math.max(...P.map(p=>p[1][1]))+1)/2),w=Math.max(...P.map(p=>p[1][0]))+1;P.forEach(([,p])=>{if(p[1]>=half){p[0]+=w;p[1]-=half}})}
  const mx=Math.max(...P.map(p=>p[1][0])),my=Math.max(...P.map(p=>p[1][1])),W=120,H=Math.max(60,Math.min(84,(mx+1)*120/2/(my+1))),X=p=>p[0]*W+W/2,Y=p=>p[1]*H+H/2;
  const ed=new Set();P.forEach(([i])=>Z()[i].c.forEach(c=>{if(pos[c])ed.add([i,c].sort().join(' '))}));
  let g=[...ed].map(e=>{const[u,v]=e.split(' ');const on=S.seen.includes(u)&&S.seen.includes(v);return`<line x1="${X(pos[u])}" y1="${Y(pos[u])}" x2="${X(pos[v])}" y2="${Y(pos[v])}" stroke="${on?'#c99f5c':'#5d4a30'}" stroke-width="${on?3.5:2.5}" ${on?'':'stroke-dasharray="5 5"'}/>`}).join('');
  g+=P.map(([i,p])=>{const z=Z()[i],me=i===id,nx=i===nz,sn=S.seen.includes(i),b=perm(z),all=b.every(o=>S.got['b|'+i+'|'+o.n]),l=split2(zname(z));
    return`<g data-tip="zone:${i}"><rect x="${X(p)-56}" y="${Y(p)-23}" width="112" height="46" rx="${z.t?22:2}" fill="url(#${me?'zMe':sn?'zSeen':'zNew'})" stroke="${me||nx?'#f3cf88':sn?'#8a6a3c':'#4a3a26'}" stroke-width="${me?3:nx?2:1}" ${nx?'stroke-dasharray="6 4"':''}/>${l.map((t,j)=>`<text x="${X(p)}" y="${Y(p)+5.5+(j-(l.length-1)/2)*17}" text-anchor="middle" font-size="${Math.min(17,190/Math.max(...l.map(t=>t.length)))}" fill="${me?'#fff':sn||nx?'#f3e3c0':'#a39780'}">${esc(t)}</text>`).join('')}${b.length?`<circle cx="${X(p)+50}" cy="${Y(p)-19}" r="9" fill="${all?'#4c7a3e':'#d9b06c'}" stroke="#000"/><text x="${X(p)+50}" y="${Y(p)-14}" font-size="14" text-anchor="middle" fill="#000">${all?'✓':'+'}</text>`:''}</g>`}).join('');
  const bl=main(a).flatMap(i=>perm(Z()[i]).map(o=>bonus(i,o,1)));
  return`<div class="acts">${A.map(x=>`<button class="lbtn ${x.n===a?'on':''}" data-act="${x.n}">${tt('map.act',{n:x.n})}</button>`).join('')}</div><svg class="map" viewBox="0 0 ${(mx+1)*W} ${(my+1)*H}"><defs>${[['zMe','#a06f2c','#5a3c18'],['zSeen','#3d2e1d','#241a11'],['zNew','#1c1611','#110d0a']].map(([i,a,b])=>`<linearGradient id="${i}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}</defs>${g}</svg>${bl.length?`<div style="flex:none"><h3 class="rule">${tt('map.bonuses')}</h3><div class="two tight">${bl.join('')}</div></div>`:''}`}
