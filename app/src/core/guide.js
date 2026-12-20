/* ---------- текущий билд ---------- */
const NO_BUILD={format:1,id:'',name:'',class:'',skills:[],passives:[],notes:[]};
// старые стандартные тексты шагов: если игрок их не правил, они уступают место билду
const OLD_TEXT=[2689444032,824473453];
let BUILDS=[],base=NO_BUILD,build=NO_BUILD,STEPS=[],ROUTE=[];
function loadBuilds(list){
  BUILDS=[...list,...store.get('ubuilds',[]).map(b=>({...b,user:1}))].filter(b=>{const e=validateBuild(b,{weights:Object.keys(ARCH_WEIGHTS)});if(e.length)console.warn('build',b?.id,e);return!e.length});
  const c=store.get('custom',null);if(c&&(OLD_TEXT.includes(textHash(c))||c.startsWith('1: асценданси: Создавай персонажа')||/\d: гем: Snipe \| (Один жирный|Стартовый)/.test(c)))store.set('custom',null);
  useBuild(S.build)}
function useBuild(id){
  base=BUILDS.find(b=>b.id===id)||BUILDS[0]||NO_BUILD;if(base.id)S.build=base.id;
  const c=store.get('custom',null);build=c?textToBuild(c,base):base;STEPS=buildSteps(build);ROUTE=DB.tree?buildRoute(build,DB.tree).seq:[];
  view=null;$('#custom').value=c||stepsToText(STEPS);
  $('#builds').innerHTML=BUILDS.map(b=>`<button class="lbtn ${b===base?'on':''}" data-guide="${esc(b.id)}">${esc(loc(b.name))}</button>${b.user?`<button class="lbtn" data-ubdel="${esc(b.id)}" aria-label="Удалить билд">✕</button>`:''}`).join('')}
const steps=()=>STEPS;
const skillIds=()=>build.skills.map(s=>s.id),skillOf=k=>build.skills.find(s=>s.id===k);
const isLoot=s=>s.kind==='gear'||s.kind==='resist';
const skillDone=k=>!!S.have[k]||STEPS.some(s=>S.done[s.k]&&s.skills.includes(k));
// умение больше не нужно: выучено то, что пришло ему на смену
const replaced=k=>{const u=skillOf(k)?.until;return!!u&&skillDone(u)};
const isDone=s=>{if(S.done[s.k])return true;
  if(s.skills.length)return s.skills.every(k=>S.have[k]||replaced(k));
  const d=s.done;if(!d)return false;if(d.skill)return skillDone(d.skill);
  if(d.resist){const t=totals();return['fire','cold','lightning'].every(x=>t[x]>=S.cap)}
  return(S.gear[d.slot]?.stats?.[d.stat]||0)>0};
const firstSkill=s=>s.skills.find(k=>DB.skills[k]?.i)||Object.keys(GLOSS).filter(k=>s.t.includes(k)&&DB.skills[k]?.i&&k!==build.ascendancy?.id).sort((a,b)=>s.t.indexOf(a)-s.t.indexOf(b)||b.length-a.length)[0];
const KICK={gem:'Новое умение',supports:'Саппорты',gear:'Ищи в луте',resist:'Добей',ascendancy:'Иди',quest:'Сделай',passives:'Качай'};
function stepIcon(s){const k=firstSkill(s);if(k)return im(DB.skills[k].i);
  const r=isLoot(s)?'ic':'ic r';return im(s.icon||(isLoot(s)?'ironring':'hunter'),r)}
const ruName=k=>GLOSS[k]||DB.skills[k]?.ru||k;
const R=t=>esc(String(t).replace(GL_RE,m=>GLOSS[m]));
// откуда берётся умение
const SRC_RU={skill:'неогранённый камень умения',spirit:'неогранённый камень духа'};
const srcText=k=>{const c=skillOf(k)?.source;return!c?'':SRC_RU[c.kind]&&c.gem?`${SRC_RU[c.kind]} ${c.gem} уровня или выше`:loc(c.note)};
