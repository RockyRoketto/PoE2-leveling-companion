/* ---------- прогресс и гайд каждого персонажа: чистые функции, хранилище передаётся снаружи ---------- */
const CHAR_KEYS=['seen','got','done','gear','have','gl','sup','bag','ptOff','pr','lvl','cls','deaths','alloc'];
const charBlank=()=>({seen:[],got:{},done:{},gear:{},have:{},gl:{},sup:{},bag:{},ptOff:0,pr:[0,0,0,0],lvl:1,cls:'',deaths:0,alloc:null});
// что запомнить о персонаже, с которого уходим: прогресс, открытый гайд и правки шагов к нему
const charSave=(S,custom)=>({...Object.fromEntries(CHAR_KEYS.map(k=>[k,S[k]])),build:S.build,custom:custom||null});
// saved: запись персонажа или null; ids: какие гайды есть сейчас.
// -> {state, guide}; guide null: у персонажа своего гайда ещё нет (или его удалили), открытый остаётся
function charLoad(saved,ids){
  const{build,custom,...rest}=saved||{},state=charBlank();
  for(const k of CHAR_KEYS)if(rest[k]!=null)state[k]=rest[k];
  return{state,guide:build&&ids.includes(build)?{id:build,custom:custom||null}:null}}
// чьи это гайды: {id гайда: [имена]}; chars: {имя: запись}, cur: персонаж в игре и его открытый гайд
function guideOwners(chars,cur){
  const out={},add=(id,n)=>{if(id&&n&&!(out[id]||=[]).includes(n))out[id].push(n)};
  if(cur)add(cur.build,cur.name);
  for(const[n,c]of Object.entries(chars))if(n!==cur?.name)add(c?.build,n);
  return out}
// список для экрана: records {имя: запись}, live: персонажи из лога [{name,level,cls}], cur: {name, ...charSave} или null,
// gone {имя: уровень при удалении}: удалённый не показывается, пока не получит другой уровень
function charList(records,live,cur,gone={}){
  const names=new Set([...Object.keys(records),...live.map(c=>c.name)]);if(cur?.name)names.add(cur.name);
  return[...names].map(name=>{
    const current=name===cur?.name,r=(current?cur:records[name])||{},l=live.find(c=>c.name===name)||{};
    return{name,current,lvl:(current?r.lvl:l.level??r.lvl)||0,cls:r.cls||l.cls||'',seen:r.seen||[],build:r.build||''}})
    .filter(c=>c.current||gone[c.name]!==c.lvl)
    .sort((a,b)=>b.current-a.current||a.name.localeCompare(b.name))}
// дальний акт, где персонаж побывал; 0: ещё нигде
const charAct=(seen,zones)=>seen.reduce((a,id)=>Math.max(a,zones[id]?.a||0),0);
/* записи из файла копии: берём только известные поля нужного типа */
const isMap=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
function charClean(rec){
  if(!isMap(rec))return null;
  const out={},blank=charBlank();
  for(const k of CHAR_KEYS){const v=rec[k],d=blank[k];
    if(k==='alloc'?Array.isArray(v):Array.isArray(d)?Array.isArray(v):isMap(d)?isMap(v):typeof v===typeof d)out[k]=v}
  for(const k of['seen','alloc'])if(out[k])out[k]=out[k].filter(x=>typeof x==='string');
  if(out.pr)out.pr=[0,1,2,3].map(i=>+out.pr[i]||0);
  // характеристики вещей попадают в разметку: только числа
  if(out.gear)out.gear=Object.fromEntries(Object.entries(out.gear).filter(([,g])=>isMap(g)).map(([s,g])=>
    [s,{...g,stats:Object.fromEntries(Object.entries(isMap(g.stats)?g.stats:{}).filter(([k,v])=>/^\w+$/.test(k)&&Number.isFinite(v)))}]));
  if(typeof rec.build==='string')out.build=rec.build;
  out.custom=typeof rec.custom==='string'?rec.custom:null;
  return out}
const charNameOk=n=>typeof n==='string'&&n.length>0&&n.length<=64&&n!=='__proto__'&&!/[\u0000-\u001f]/.test(n);
