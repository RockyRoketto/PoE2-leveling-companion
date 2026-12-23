/* ---------- локация ---------- */
const Z=()=>DB.world.zones;
// английское имя локации: из slug страницы poe2db (оригинал игры), русское из данных
const zname=z=>I18N.lang==='en'&&z.s?z.s.replace(/_/g,' '):z.n;
function zoneId(){if(Z()[S.areaId])return S.areaId;return Object.keys(Z()).find(i=>(Z()[i].n===S.zone||Z()[i].s?.replace(/_/g,' ')===S.zone)&&(S.area==null||Z()[i].t||Z()[i].l===S.area))||null}
// имя цели, награды и босса на языке интерфейса; английское (e, re, be) есть не у всех, тогда русское
const oname=o=>I18N.lang==='en'&&o.e||o.n,orew=o=>I18N.lang==='en'&&o.re||o.r,bosses=z=>I18N.lang==='en'&&z.be||z.b;
const perm=z=>z.o.map(o=>{const q=o.r.map((x,i)=>[x,o.re?.[i]]).map(([x,e])=>[x.replace(/^два /,'2 ').replace(/оч(ка|ки) пассивных умений для набора оружия/i,'очка пассивок для оружия').replace('Разблокирован верстак для разборки','Верстак для разборки'),e]).filter(([x])=>/сопротивл|духа|здоров|очк|верстак|Лютня|Реликви/i.test(x)&&!/^Разбит/.test(x));
  return{n:o.n,e:o.e,k:o.k,r:q.map(x=>x[0]),re:q.every(x=>x[1])?q.map(x=>x[1]):undefined}}).filter(o=>o.r.length);
const main=a=>Object.entries(Z()).filter(([i,z])=>z.a===a&&!z.t&&/^G\d/.test(i)).sort((x,y)=>x[1].l-y[1].l).map(x=>x[0]);
const curAct=()=>{const z=Z()[zoneId()];return z?z.a:Math.max(1,...S.seen.map(i=>Z()[i]?.a||1))};
function nextZone(){for(let i=curAct();i<=6;i++){const n=main(i).find(x=>!S.seen.includes(x)&&x!==zoneId());if(n)return n}}
const verb=o=>/Boss/.test(o.k||Object.values(Z()).flatMap(z=>z.o).find(x=>x.n===o.n)?.k||'')?'kill':'find';
const bonus=(id,o,full)=>{const k='b|'+id+'|'+o.n;return`<button class="ln ${S.got[k]?'got':''}" data-got="${esc(k)}"><span class="box">✓</span><div><b>${esc(orew(o).join(', '))}</b><span class="mu">${tt('verb.'+verb(o))}: ${esc(oname(o)+(full?', '+zname(Z()[id]):''))}</span></div></button>`};

/* ---------- дерево ---------- */
const seq=()=>ROUTE;
// помощник присылает вкачанное из лога игры; без него считаем по уровню
const auto=()=>Array.isArray(S.alloc)&&!!DB.tree?.ids;
const owned=()=>auto()?new Set(S.alloc.map(x=>DB.tree.ids[x]).filter(Boolean)):new Set(seq().slice(0,Math.max(0,Math.min(seq().length,S.lvl-2+S.ptOff))).map(x=>x.n));
const rest=()=>{const o=owned();return seq().filter(x=>!o.has(x.n))};
const spent=()=>auto()?S.alloc.filter(x=>!/ascend/i.test(x)).length:owned().size;
const free=()=>S.lvl<2?0:auto()?Math.max(S.lvl-1-spent(),S.fresh?0:1):Math.max(0,S.lvl-1-spent());
const nodeInfo=n=>nodeText(n,build.class,DB.tree);
