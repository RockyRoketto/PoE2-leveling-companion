/* Конструктор билда: модель черновика. Без страницы и состояния, описание в docs/builder.md.
   Черновик: {cls, asc, skills:[{id, level, source?, main?, sup:[5 гнёзд, имя или null]}], goals:[узлы], sets:{узел: 1|2, если цель только одного набора оружия}, weapon, weights, name,
   base: билд, с которого начали правку (его поля, которых мастер не знает, не теряются), ui:{step, cur, sock}}.
   Функции возвращают новый черновик; тот же объект значит «ничего не изменилось» */
const SOCKETS=5;
const newDraft=()=>({cls:'',asc:'',nodes:[],skills:[],goals:[],sets:{},weapon:'',weights:'',name:'',base:null,ui:{step:'cls',cur:0,sock:0}});
const dClone=d=>JSON.parse(JSON.stringify(d));
const withUi=(d,ui)=>({...d,ui:{...d.ui,...ui}});
const padSupports=l=>[...l,...Array(Math.max(0,SOCKETS-l.length)).fill(null)];
// уровень и источник умения при добавлении: то же правило, что у PoB-импорта (уровень, на котором дорастаешь до камня нужного уровня)
function autoLevel(gem){const t=gem?.tier|0;return t>0?{level:Math.max(1,GEM_REQ[t]||0),source:{kind:'skill',gem:t}}:{level:1}}
const mainOf=d=>Math.max(0,d.skills.findIndex(s=>s.main));
/* ---------- класс, асценданси ---------- */
function setClass(d,cls){if(d.cls===cls)return d;const x=dClone(d);x.cls=cls;x.asc='';x.nodes=[];x.goals=[];x.sets={};x.weapon='';return x}
const setAsc=(d,id)=>({...d,asc:d.asc===id?'':id,nodes:[]});
function toggleAscNode(d,id,tree){const n=ascToggle(tree,d.asc,d.nodes||[],id);return n===(d.nodes||[])?d:{...d,nodes:n}}
/* ---------- умения ---------- */
function addSkill(d,gem){
  const i=d.skills.findIndex(s=>s.id===gem.en);if(i>=0)return withUi(d,{cur:i,sock:0});
  const x=dClone(d);x.skills.push({id:gem.en,...autoLevel(gem),sup:padSupports([])});if(x.skills.length===1)x.skills[0].main=true;x.ui.cur=x.skills.length-1;x.ui.sock=0;return x}
function removeSkill(d,i){const x=dClone(d);const gone=x.skills.splice(i,1)[0];if(!gone)return d;
  if(gone.main){const n=x.skills[0];if(n)n.main=true}x.ui.cur=Math.max(0,Math.min(x.ui.cur,x.skills.length-1));x.ui.sock=0;return x}
function setMain(d,i){if(!d.skills[i])return d;const x=dClone(d);x.skills.forEach((s,k)=>{if(k===i)s.main=true;else delete s.main});return x}
function moveItem(l,from,to){if(from===to||from<0||to<0||from>=l.length||to>=l.length)return l;const a=l.slice(),[v]=a.splice(from,1);a.splice(to,0,v);return a}
const moveSkill=(d,from,to)=>{const s=moveItem(d.skills,from,to);return s===d.skills?d:{...d,skills:s,ui:{...d.ui,cur:d.skills[d.ui.cur]?s.indexOf(d.skills[d.ui.cur]):0}}};
function setLevel(d,i,n){const l=Math.max(1,Math.min(100,Math.round(+n)||1));if(!d.skills[i]||d.skills[i].level===l)return d;const x=dClone(d);x.skills[i].level=l;return x}
/* ---------- гнёзда саппортов: 5 мест, пустоты убираются только в toBuild ---------- */
const emptyAfter=(sup,slot)=>{for(let k=1;k<=sup.length;k++){const i=(slot+k)%sup.length;if(sup[i]==null)return i}return slot};
const selectSocket=(d,slot)=>d.skills[d.ui.cur]&&slot>=0&&slot<d.skills[d.ui.cur].sup.length?withUi(d,{sock:slot}):d;
// саппорт в выбранное гнездо: занятое заменяется, тот же саппорт убирается, а уже стоящий в другом гнезде не дублируется
function putSupport(d,name,slot=d.ui.sock,si=d.ui.cur){
  const s=d.skills[si];if(!s||slot<0||slot>=s.sup.length)return d;
  if(s.sup[slot]!==name&&s.sup.includes(name))return d;
  const x=dClone(d),sup=x.skills[si].sup;
  if(sup[slot]===name){sup[slot]=null;x.ui.sock=slot;return x}
  sup[slot]=name;x.ui.sock=emptyAfter(sup,slot);if(sup[x.ui.sock]!=null)x.ui.sock=slot;return x}
const clearSupport=(d,slot,si=d.ui.cur)=>d.skills[si]?.sup[slot]==null?d:(x=>(x.skills[si].sup[slot]=null,x.ui.sock=slot,x))(dClone(d));
const filledSockets=s=>s.sup.filter(Boolean).length;
// быстрый ввод: имена по порядку в пустые гнёзда
function fillSupports(d,names,si=d.ui.cur){let x=d;for(const n of names){const s=x.skills[si];if(!s||!s.sup.includes(null)||s.sup.includes(n))continue;x=putSupport(x,n,s.sup.indexOf(null),si)}return x}
/* ---------- пассивки ---------- */
const toggleGoal=(d,id)=>{const{[id]:_,...sets}=d.sets||{};return{...d,sets,goals:d.goals.includes(id)?d.goals.filter(g=>g!==id):[...d.goals,id]}};
const goalSet=(d,id)=>d.sets?.[id]||0;
// оба набора -> только I -> только II -> оба; ключевой узел всегда общий
function cycleGoalSet(d,id,tree){if(!d.goals.includes(id)||isKeystone(id,tree))return d;
  const{[id]:was=0,...sets}=d.sets||{};if(was<2)sets[id]=was+1;return{...d,sets}}
const moveGoal=(d,from,to)=>{const g=moveItem(d.goals,from,to);return g===d.goals?d:{...d,goals:g}};
// сколько очков уйдёт: узлы пути, как их строит само приложение. Уровень: первое очко даётся на втором
function passiveCost(d,tree){
  const r=buildRoute({class:d.cls,passives:d.goals.map(to=>goalSet(d,to)?{to,set:goalSet(d,to)}:{to})},tree),use=setUse(r.seq.map(x=>x.s));
  return{points:setPoints(use),sets:use.slice(1),lost:r.lost,level:planRoute(r.seq).at(-1)?.lvl||0}}
/* ---------- остальное ---------- */
const setWeapon=(d,k)=>({...d,weapon:d.weapon===k?'':k});
const setWeights=(d,w)=>({...d,weights:d.weights===w?'':w});
const setName=(d,n)=>({...d,name:guideName(n)});
const draftReady=d=>!!d.cls&&d.skills.length>0;
// имя по умолчанию: асценданси (или класс) и главное умение, на языке l
function autoName(d,cat,l=I18N.lang){
  const m=d.skills[mainOf(d)],g=m&&cat.by(m.id);
  return[d.asc?ascName(d.asc,l):className(d.cls,l),g?gemName(g,l):m?.id].filter(Boolean).join(', ')}
const shownName=(d,cat,l=I18N.lang)=>d.name||autoName(d,cat,l);
/* ---------- черновик <-> билд формата 1 ---------- */
// ctx: {cat, tree, lang}. Всё, чего мастер не знает (notes, source, done, why, until...), берётся из d.base
function toBuild(d,ctx){
  const base=d.base||{},ids=new Set(d.skills.map(s=>s.id)),lang=ctx.lang||I18N.lang;
  const b={...base,format:1,class:d.cls};
  if(d.name&&d.name!==loc(base.name,lang))b.name={[lang]:d.name}; // имя правили
  else if(!d.name||!base.name)b.name={ru:autoName(d,ctx.cat,'ru'),en:autoName(d,ctx.cat,'en')};
  if(d.asc){const a=base.ascendancy?.id===d.asc?{...base.ascendancy}:{id:d.asc};
    if(d.nodes?.length)a.nodes=d.nodes.slice();else delete a.nodes;b.ascendancy=a}else delete b.ascendancy;
  const main=d.skills[mainOf(d)],mg=main&&ctx.cat.by(main.id),w=d.weights||guessWeights(mg);
  if(w)b.weights=w;else delete b.weights;
  if(d.weapon)b.weapon=base.weapon?.class===d.weapon?{...base.weapon}:{class:d.weapon};else delete b.weapon;
  if(b.weapon?.until&&!ids.has(b.weapon.until))delete b.weapon.until;
  b.skills=d.skills.map((s,i)=>{const o=(base.skills||[]).find(x=>x.id===s.id)||{},x={...o,id:s.id,level:s.level},u=s.sup.filter(Boolean);
    if(String(u)!==String(o.supports||[]))delete x.stages; // саппорты поправили: этапы автора к ним не подходят
    if(s.source)x.source=s.source;else delete x.source;
    if(u.length)x.supports=u;else delete x.supports;
    if(s.main)x.main=true;else delete x.main;
    if(x.until&&!ids.has(x.until))delete x.until;return x});
  if(d.goals.length)b.passives=d.goals.map(to=>{const p=base.class===d.cls&&base.passives?.find(p=>p.to===to)||{to},set=goalSet(d,to);
    if((p.set||0)===set)return p;const{set:_,...x}=p;return set?{...x,set}:x});else if(base.passives?.length)delete b.passives;
  if(base.notes){b.notes=base.notes.map(n=>({...n,...n.skills&&{skills:n.skills.filter(k=>ids.has(k))}}))
    .filter(n=>n.title!==undefined||!n.skills||n.skills.length).map(n=>{if(n.done?.skill&&!ids.has(n.done.skill)){const{done,...r}=n;return r}return n});
    if(!b.notes.length)delete b.notes}
  return b}
function fromBuild(b,ctx){
  const d=newDraft(),base=JSON.parse(JSON.stringify(b));
  d.base=base;d.cls=b.class;d.asc=b.ascendancy?.id||'';d.nodes=[...b.ascendancy?.nodes||[]];d.weapon=b.weapon?.class||'';d.weights=b.weights||'';d.name=loc(b.name,ctx?.lang||I18N.lang);
  d.skills=b.skills.map(s=>{const x={id:s.id,level:s.level,sup:padSupports(s.supports||[])};if(s.source)x.source=JSON.parse(JSON.stringify(s.source));if(s.main)x.main=true;return x});
  d.goals=(b.passives||[]).map(p=>p.to);d.sets=Object.fromEntries((b.passives||[]).filter(p=>p.set).map(p=>[p.to,p.set]));d.ui.step='done';return d}
// копия для другого персонажа: без id и источника, при смене класса пассивки сбрасываются
function copyDraft(d,{name,cls}={}){
  const x=dClone(d);if(x.base){delete x.base.id;delete x.base.source}
  if(name)x.name=guideName(name);
  if(cls&&cls!==x.cls){x.cls=cls;x.asc='';x.nodes=[];x.goals=[];x.sets={};x.weapon='';if(x.base){delete x.base.passives;delete x.base.ascendancy;delete x.base.weapon}}
  return x}
