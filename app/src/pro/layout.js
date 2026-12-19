// Раскладка Про-режима. Плитки: всё сразу и коротко. Вкладки: список тем слева, тема целиком справа
// ключ, название, содержимое, короткий итог для свёрнутой плитки
const MODS=[
 ['now','Сейчас',mNow,()=>doNow()[0]?.t||'всё сделано'],
 ['dmg','Урон',cDmg,()=>`<b>${n0(dmgNow().r.dps)}</b> в секунду`],
 ['def','Живучесть',cDef,()=>`<b>${n0(defNow().pool)}</b> здоровья`],
 ['res','Резисты',cRes,()=>{const t=totals();return RES.map(k=>`<b style="color:var(--${k})">${t[k]}%</b>`).join(' ')}],
 ['gear','Вещи',mGear,()=>{const n=DOLL.filter(([,k])=>!(k==='Quiver'?OFF.some(x=>S.gear[x]):S.gear[k])).length;return n?`<b class="bad">${n} ${pl(n,'слот пуст','слота пусто','слотов пусто')}</b>`:'всё надето'}],
 ['drop','Лут',mDrop,()=>last?`<b class="${last.c}">${last.big}</b>`:'ещё не было'],
 ['gems','Гемы',mGems,()=>{const a=(BUILD[S.arch]||[]).map(gemBy).filter(Boolean);return`<b>${a.filter(g=>minLvl(g)<=S.lvl).length}</b> из ${a.length} открыто`}],
 ['spirit','Дух и ауры',cSpirit,()=>`<b>${spiritHave()+(+P.sx||0)}</b>`],
 ['attr','Атрибуты под гемы',cAttr,()=>''],
 ['tree','Дерево',()=>tTree(),()=>free()?`<b class="ok">${free()} ${pl(free(),'очко','очка','очков')} свободно</b>`:`взято ${spent()}`],
 ['pass','Порядок пассивок',mPass,()=>rest()[0]?esc(nodeInfo(rest()[0].n).n):''],
 ['sum','Сумма пассивок',mSum,()=>`взято ${spent()}`],
 ['map','Карта',()=>tMap(),()=>`акт ${curAct()}`],
 ['ahead','Зоны впереди',mAhead,()=>''],
 ['doll','На тебе',mDoll,()=>''],
 ['cmp','Умения билда',mCmp,()=>''],
 ['perm','Бонусы навсегда',mPerm,()=>''],
 ['zones','Зоны',mZones,()=>esc(Z()[zoneId()]?.n||'')]];
const mod=k=>MODS.find(m=>m[0]===k),KEYS=MODS.map(m=>m[0]);
// эти блоки подробные или повторяют соседей, поэтому в плитках сначала убраны
const OFF0=['sum','attr','doll','cmp','perm','zones'];
if(!P.off||P.v!==3){P.off=[...OFF0];P.order=null;P.v=3}
if(P.view!=='tiles')P.view='tabs';
let menu=false;
const body=(k,wide)=>{roomy=!!wide;const h=`<div class="mb" data-m="${k}">${mod(k)[2]()}</div>`;roomy=false;return h};

/* ---------- плитки: все одного размера, ряды ровно по высоте окна ---------- */
// 12 плиток без остатка делятся на 2, 3, 4 и 6 столбцов
const DEF=['now','dmg','def','map','gear','drop','tree','res','gems','pass','ahead','spirit',...OFF0];
let shownCols=0,shownFit='';
const order=()=>{const o=(P.order||DEF).filter(mod);return[...o,...KEYS.filter(k=>!o.includes(k))]};
const cols=()=>{const n=Math.floor(innerWidth/S.font/28.5);return n>5?6:Math.max(1,Math.min(4,n))},tight=()=>innerWidth/S.font<104,fit=()=>cols()+'|'+tight();
const tile=(k,grip)=>`<section class="pan tile" data-tile="${k}"><header class="${grip?'grip':''}">${gly(k)}<h3>${mod(k)[1]}</h3>${grip?`<button data-x="full:${k}" title="Открыть крупно" aria-label="Открыть крупно: ${mod(k)[1]}">⤢</button><button data-x="hide:${k}" title="Убрать" aria-label="Убрать: ${mod(k)[1]}">✕</button>`:''}</header>${body(k,!grip)}</section>`;
// высота ряда по окну, неполный последний ряд делит ширину поровну
function place(){const box=$('#pro .tiles');if(!box)return;const f=S.font,g=.7*f,H=box.clientHeight-.7*f,n=innerWidth>820?Math.floor((H+g)/(23*f+g)):0;
 box.style.gridAutoRows=(n>1?Math.floor((H-g*(n-1))/n):27*f)+'px';
 const T=[...box.children].filter(t=>t!==drg?.el||!drg.on),r=T.length%shownCols;T.forEach((t,i)=>t.style.gridColumn='span '+60/(r&&i>=T.length-r?r:shownCols))}

/* ---------- вкладки: тема, ширины столбцов, блоки, что показать в списке слева ---------- */
const GROUP=[['Путь','map','.9fr 1.1fr 1.3fr',[['now'],['zones','perm'],['map']],['now','zones']],['Бой','dmg','1fr 1fr 1fr',[['dmg','cmp'],['def','ahead'],['res','attr']],['dmg','def','res']],['Вещи','gear','1fr 1.1fr',[['doll'],['gear','drop']],['gear','drop']],['Гемы','gems','2fr 1fr',[['gems'],['spirit']],['gems','spirit']],['Пассивки','tree','1.5fr 1fr',[['tree'],['pass','sum']],['tree','pass']]];
const LINE={now:'Сейчас',zones:'Ты здесь',dmg:'Урон',def:'Живучесть',res:'Резисты',gear:'Надето',drop:'Лут',gems:'Для билда',spirit:'Дух',tree:'Очки',pass:'Дальше'};
// под меню: как далеко зашёл персонаж
const hero=()=>{const A=allPerm(),st=steps();return`<section class="pan pgr"><h3>${esc(S.name||'Персонаж')}</h3>${[[esc(S.cls||'Класс'),S.lvl+' ур.'],['Локаций пройдено',S.seen.filter(i=>Z()[i]&&!Z()[i].t).length],['Бонусов навсегда',A.filter(x=>S.got[x[3]]).length+' из '+A.length],['Шагов билда',st.filter(isDone).length+' из '+st.length],['Скорость бега','+'+totals().ms+'%'],['Смертей',S.deaths||0]].map(([a,b])=>`<span class="sl2"><i>${a}</i><span class="sm"><b>${b}</b></span></span>`).join('')}</section>`};
const groupOf=k=>GROUP.find(g=>g[3].flat().includes(k))||GROUP[0];
const VIEWS={
 tiles:()=>{shownCols=cols();return`<div class="tiles">${order().filter(k=>!P.off.includes(k)).map(k=>tile(k,1)).join('')}</div>`},
 tabs:()=>{const cur=groupOf(P.tab),t=tight(),[a,b,c]=cur[3],C=t?[[...a,...(c||[])],b]:cur[3],w=t?'1fr 1fr':cur[2];return`<div class="rail"><div class="side"><nav class="pan" aria-label="Темы">${GROUP.map(g=>`<button class="theme ${g===cur?'on':''}" data-x="tab:${g[4][0]}" ${g===cur?'aria-current="true"':''}><span class="th">${gly(g[1])}${g[0]}</span>${g[4].map(k=>`<span class="sl2"><i>${LINE[k]}</i><span class="sm">${mod(k)[3]()}</span></span>`).join('')}</button>`).join('')}</nav>${hero()}</div><div class="grp" style="--w:${w.replace(/([\d.]+)fr/g,'minmax(0,$1fr)')}">${C.map(a=>`<div class="col">${a.map(k=>tile(k)).join('')}</div>`).join('')}</div></div>`}};
const tools=()=>P.view!=='tiles'?'':`<div class="menu end"><button class="lbtn ${menu?'on':''}" data-x="menu" aria-expanded="${menu}">Какие плитки показывать</button>${menu?`<div class="pop">${KEYS.map(k=>`<button class="chk ${P.off.includes(k)?'':'in'}" data-x="hide:${k}" aria-pressed="${!P.off.includes(k)}"><span class="box">✓</span>${gly(k)}${mod(k)[1]}</button>`).join('')}<button class="lbtn" data-x="layout:">Вернуть как было</button></div>`:''}</div>`;

function renderPro(){
 if(drg?.on){drg.late=true;return}
 const el=$('#pro');if(!PRO||!DB.tree||!DB.world.acts.length){el.innerHTML='';return}
 shownFit=fit();const act=document.activeElement,id=el.contains(act)&&act.id,sel=id&&act.type==='text'?act.selectionStart:null;
 const sc={},SC='.tiles,.grp';el.querySelectorAll('[data-m]').forEach(m=>{sc[m.dataset.m]=[m.scrollTop,...[...m.querySelectorAll('.tw')].map(t=>t.scrollTop)]});const top=el.querySelector(SC)?.scrollTop||0;
 el.innerHTML=`<div class="top"><div class="seg" role="group" aria-label="Вид">${[['tiles','Плитки','всё сразу'],['tabs','Вкладки','по темам, подробно']].map(([k,n,w])=>`<button class="${P.view===k?'on':''}" data-x="view:${k}" aria-pressed="${P.view===k}">${n}<small>${w}</small></button>`).join('')}</div>${tools()}</div>${VIEWS[P.view]()}${full?`<div class="fullv"><section class="pan tile f-${full}" data-tile="${full}"><header>${gly(full)}<h3>${mod(full)[1]}</h3><button data-x="full:" title="Закрыть" aria-label="Закрыть">✕</button></header>${body(full,true)}</section></div>`:''}`;
 place();el.querySelectorAll('[data-m]').forEach(m=>{const s=sc[m.dataset.m];if(s){m.scrollTop=s[0];m.querySelectorAll('.tw').forEach((t,i)=>t.scrollTop=s[i+1]||0)}});const t=el.querySelector(SC);if(t)t.scrollTop=top;
 if(id){const n=document.getElementById(id);if(n){n.focus({preventScroll:true});if(sel!=null)n.setSelectionRange(sel,sel)}}}
function proOpen(k){if(!mod(k))return;if(k==='map')actSel=null;if(P.view==='tabs')P.tab=k;else full=k;saveP();renderPro()}
document.addEventListener('click',e=>{if(menu&&e.target.isConnected&&!e.target.closest('.menu')){menu=false;renderPro()}});
addEventListener('resize',()=>{if(!isPro())return;if(fit()!==shownFit)renderPro();else place()});

/* ---------- перетаскивание: плитка едет за мышкой, остальные расступаются ---------- */
let drg=null;
const still=matchMedia('(prefers-reduced-motion:reduce)');
// переставить и плавно довести соседей до новых мест
function glide(fn){
 const T=[...document.querySelectorAll('.tiles .tile')].filter(t=>t!==drg?.el),a=new Map(T.map(t=>[t,t.getBoundingClientRect()]));
 T.forEach(t=>t.getAnimations().forEach(x=>x.cancel()));fn();if(still.matches)return;
 T.forEach(t=>{const p=a.get(t),n=t.getBoundingClientRect(),x=p.left-n.left,y=p.top-n.top;if(x||y)t.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{duration:160,easing:'ease-out'})})}
function lift(){
 const{el}=drg,r=el.getBoundingClientRect();drg.on=true;drg.dx=drg.x0-r.left;drg.dy=drg.y0-r.top;drg.box=el.closest('.tiles');
 drg.gap=document.createElement('div');drg.gap.className='gap';el.before(drg.gap);el.classList.add('lift');el.style.width=r.width+'px';el.style.height=r.height+'px';place();document.body.classList.add('dragging');edge()}
// место под мышкой занимает пунктир, сама сетка не меняется
function follow(){
 const{el,gap,box,x,y,dx,dy}=drg;el.style.left=x-dx+'px';el.style.top=y-dy+'px';
 const b=box.getBoundingClientRect(),px=x-b.left,py=y-b.top+box.scrollTop,T=[...box.children].filter(t=>t!==el),hit=T.find(t=>px>=t.offsetLeft&&px<=t.offsetLeft+t.offsetWidth&&py>=t.offsetTop&&py<=t.offsetTop+t.offsetHeight);
 if(!hit||hit===gap)return;glide(()=>{T.indexOf(hit)>T.indexOf(gap)?hit.after(gap):hit.before(gap);place()})}
function edge(){if(!drg?.on)return;const b=drg.box.getBoundingClientRect(),z=60,v=drg.y<b.top+z?-(b.top+z-drg.y):drg.y>b.bottom-z?drg.y-b.bottom+z:0;if(v){const s=drg.box.scrollTop;drg.box.scrollTop+=Math.max(-18,Math.min(18,v/3));if(s!==drg.box.scrollTop)follow()}requestAnimationFrame(edge)}
function land(keep){
 const d=drg;if(!d)return;if(d.on&&keep){d.gap.replaceWith(d.el);const o=[...d.box.children].map(t=>t.dataset.tile);P.order=[...o,...order().filter(k=>!o.includes(k))];saveP()}
 drg=null;document.body.classList.remove('dragging');if(d.on)renderPro()}
$('#pro').addEventListener('pointerdown',e=>{const h=e.target.closest('.grip');if(!h||e.button||e.pointerType==='touch'||e.target.closest('button'))return;e.preventDefault();drg={el:h.parentNode,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY}});
addEventListener('pointermove',e=>{if(!drg)return;if(!e.buttons){land(true);return}drg.x=e.clientX;drg.y=e.clientY;if(!drg.on){if(Math.hypot(drg.x-drg.x0,drg.y-drg.y0)<5)return;lift()}follow()});
addEventListener('pointerup',()=>land(true));addEventListener('pointercancel',()=>land(false));addEventListener('blur',()=>land(false));
addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(drg)land(false);else if(menu){menu=false;renderPro()}else if(full){full=null;renderPro()}});
