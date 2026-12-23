/* ---------- прогресс и гайд каждого персонажа: чистые функции, хранилище передаётся снаружи ---------- */
const CHAR_KEYS=['seen','got','done','gear','have','gl','sup','bag','ptOff','pr'];
const charBlank=()=>({seen:[],got:{},done:{},gear:{},have:{},gl:{},sup:{},bag:{},ptOff:0,pr:[0,0,0,0]});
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
