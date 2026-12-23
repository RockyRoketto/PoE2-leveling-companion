/* Несколько наборов умений и деревьев в одном коде PoB -> этапы билда. Без страницы и состояния.
   Уровни есть только в названиях, которые дал автор: «Levels 6 to 14», «Lv. 15-28», «Level 52+».
   Набор без уровня в названии («Act 2») к уровням не привязываем, он перечисляется в предупреждении */
const PST_RE=/(?<![\p{L}])(?:levels?|lvls?|lv|nivel|niveau|stufe|ур(?:овень|овни)?)\.?\s*(\d{1,3})(?:\s*(?:-|–|—|to|до|a|à|bis)\s*(\d{1,3}))?/iu;
const PST_TILL=/(?:until|till|up to|before|pre|ate|até|hasta|до)[\s-]*$/i; // «до 46 уровня»: это конец, а не начало
const CAMPAIGN_END=65; // активный набор без уровня: после кампании
const pobTitle=e=>(e.getAttribute('title')||'').replace(/\^(?:x[0-9a-f]{6}|\d)/gi,'').trim();
function stageSpan(title){
  const m=title.match(PST_RE);if(!m||PST_TILL.test(title.slice(0,m.index)))return null;
  const from=+m[1],till=m[2]?+m[2]:0;return from>=1&&from<=100&&(!till||till>=from&&till<=100)?{from,till}:null}
// -> {used:[{e, from, late}] по порядку, left:[названия невзятых], staged}. late: набор без уровня, поставлен после кампании
function pobStages(els,active){
  const all=els.map(e=>({e,title:pobTitle(e),...stageSpan(pobTitle(e))})),now=all.find(x=>x.e===active)||all[0];
  let used=[];
  for(const x of all.filter(x=>x.from)){const i=used.findIndex(y=>y.from===x.from); // два варианта одного этапа: выбранный автором
    if(i<0)used.push(x);else if(x===now)used[i]=x}
  used.sort((a,b)=>a.from-b.from);
  if(used.length<2)used=now?[{...now,from:1}]:[];
  else if(!now.from){const last=used.at(-1);used.push({...now,late:true,from:Math.min(100,Math.max(CAMPAIGN_END,last.till+1,last.from+1))})}
  return{used,left:all.filter(x=>!used.some(y=>y.e===x.e)).map(x=>x.title),staged:used.length>1}}

// parts [{from, list:[{name, level, supports, source}]}] -> skills с этапами и drop
function mergeSkillSets(parts){
  const seen=new Map();
  parts.forEach((p,i)=>{for(const x of p.list){let s=seen.get(x.name);if(!s)seen.set(x.name,s={x,i,st:[]});
    s.st.push({level:i?p.from:1,supports:x.supports||[]});s.last=i}});
  return[...seen].map(([id,s])=>{
    const from=s.i?parts[s.i].from:1,drop=s.last<parts.length-1?parts[s.last+1].from:0;
    let level=Math.max(from,s.x.level);if(drop&&level>=drop)level=from; // автор держит умение раньше, чем мы думаем
    const at=new Map();for(const x of s.st)at.set(Math.max(level,x.level),x.supports);
    const st=[...at].map(([level,supports])=>({level,supports})).filter((x,i,a)=>!i||String(x.supports)!==String(a[i-1].supports));
    const o={id,level},sup=st.at(-1).supports;
    if(s.x.source)o.source=s.x.source;
    if(sup.length)o.supports=sup;
    if(st.length>1)o.stages=st;
    if(drop)o.drop=drop;
    return o})}
