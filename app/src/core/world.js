/* ---------- локация ---------- */
const Z=()=>DB.world.zones;
// английское имя локации: из slug страницы poe2db (оригинал игры), русское из данных
const zname=z=>I18N.lang==='en'&&z.s?z.s.replace(/_/g,' '):z.n;
function zoneId(){
  // карты и убежища нет в кампании, а испытание в эндгейме уже не она: по названию с локацией не путаем
  const k=areaKind(S.areaId);if(k==='map'||k==='boss'||k==='hideout'||k==='trial'&&inEnd())return null;
  if(Z()[S.areaId])return S.areaId;return Object.keys(Z()).find(i=>(Z()[i].n===S.zone||Z()[i].s?.replace(/_/g,' ')===S.zone)&&(S.area==null||Z()[i].t||Z()[i].l===S.area))||null}
// имя цели, награды и босса на языке интерфейса; английское (e, re, be) есть не у всех, тогда русское
const oname=o=>I18N.lang==='en'&&o.e||o.n,orew=o=>I18N.lang==='en'&&o.re||o.r,bosses=z=>I18N.lang==='en'&&z.be||z.b;
const perm=z=>z.o.map(o=>{const q=o.r.map((x,i)=>[x,o.re?.[i]]).map(([x,e])=>[x.replace(/^два /,'2 ').replace(/оч(ка|ки) пассивных умений для набора оружия/i,'очка пассивок для оружия').replace('Разблокирован верстак для разборки','Верстак для разборки'),e]).filter(([x])=>/сопротивл|дух[ау]|здоров|ман[аы]|брон|очк|верстак|Лютня|Реликви/i.test(x)&&!/^Разбит/.test(x));
  return{n:o.n,e:o.e,k:o.k,r:q.map(x=>x[0]),re:q.every(x=>x[1])?q.map(x=>x[1]):undefined}}).filter(o=>o.r.length);
const main=a=>Object.entries(Z()).filter(([i,z])=>z.a===a&&!z.t&&/^G\d/.test(i)).sort((x,y)=>x[1].l-y[1].l).map(x=>x[0]);
// в эндгейме кампания позади: дальше не зовём и акты не считаем
const inEnd=()=>reachedEnd([S.areaId,...S.seen,...(S.mapIds||[])].filter(Boolean));
const curAct=()=>{const z=Z()[zoneId()];return inEnd()?6:z?z.a:Math.max(1,...S.seen.map(i=>Z()[i]?.a||1))};
function nextZone(){if(inEnd())return;for(let i=curAct();i<=6;i++){const n=main(i).find(x=>!S.seen.includes(x)&&x!==zoneId());if(n)return n}}
const verb=o=>/Boss/.test(o.k||Object.values(Z()).flatMap(z=>z.o).find(x=>x.n===o.n)?.k||'')?'kill':'find';
const bonus=(id,o,full)=>{const k='b|'+id+'|'+o.n;return`<button class="ln ${S.got[k]?'got':''}" data-got="${esc(k)}"><span class="box">✓</span><div><b>${esc(orew(o).join(', '))}</b><span class="mu">${tt('verb.'+verb(o))}: ${esc(oname(o)+(full?', '+zname(Z()[id]):''))}</span></div></button>`};

/* ---------- дерево ---------- */
const seq=()=>ROUTE;
// помощник присылает вкачанное из лога игры; без него считаем по уровню
const auto=()=>Array.isArray(S.alloc)&&!!DB.tree?.ids;
const owned=()=>auto()?new Set(S.alloc.map(x=>DB.tree.ids[x]).filter(Boolean)):new Set(seq().slice(0,Math.max(0,Math.min(seq().length,planned()+S.ptOff))).map(x=>x.n));
// билд с двумя наборами оружия: узел билда знает свой набор, в логе игры набора нет
const twoSets=()=>hasSets(ROUTE),setOfNode=n=>ROUTE.find(x=>x.n===+n)?.s||0;
// сколько узлов взято к началу уровня по плану, без лога игры
const planned=()=>twoSets()?ROUTE.filter(x=>x.lvl<S.lvl).length:S.lvl-2;
const useNow=()=>{const o=owned();return setUse(ROUTE.filter(x=>o.has(x.n)).map(x=>x.s))};
// очки наборов: по уровню, по отмеченным наградам или по уже взятым узлам, смотря чего больше
const setCap=u=>Math.max(wsetAt(S.lvl),2*Object.entries(Z()).flatMap(([i,z])=>z.o.filter(o=>S.got['b|'+i+'|'+o.n]&&o.r.some(r=>/набора оружия/.test(r)))).length,u[1],u[2]);
const spent=()=>{const u=useNow();// в логе бывают и пассивки не из дерева персонажа (атлас): в счёт идут только известные id
  return(auto()?S.alloc.filter(x=>!/ascend/i.test(x)&&DB.tree.ids[x]).length:owned().size)-Math.min(u[1],u[2])};
const free=()=>{const n=S.lvl-1+(twoSets()?setCap(useNow()):0)-spent();return S.lvl<2?0:Math.max(n,auto()&&!S.fresh?1:0)};
// что осталось взять, по порядку, с уровнем; lvl не выше нынешнего: можно сейчас
const rest=()=>{const o=owned(),use=useNow();return planRoute(seq().filter(x=>!o.has(x.n)),{lvl:S.lvl,pts:free(),use,cap:setCap(use),sets:twoSets()})};
const readyNow=q=>q.filter(x=>x.lvl<=S.lvl);
const setTag=s=>s?` <span class="ws ws${s}">${esc(tt('wset.n',{n:WSET_NAME[s]}))}</span>`:'';
const nodeInfo=n=>nodeText(n,build.class,DB.tree);
