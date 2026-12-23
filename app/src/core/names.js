/* Имена и значки умений для трекера. Без страницы и состояния.
   data/skills.json описывает только часть умений, для остальных берём значок и русское имя из data/pro.json (poe2db).
   Нет русского имени: остаётся английское */
// -> {skills: skills.json, дополненный умениями из pro.json, ru: {английское имя: русское}}
function trackerGems(skills,pro){
  const all={...skills},ru={...pro?.ru};
  for(const g of pro?.gems||[]){const r=g.ru&&g.ru!==g.en?g.ru:'',sup=g.t==='Support';
    if(r&&(!sup||!ru[g.en]))ru[g.en]=r;
    if(!sup&&!all[g.en])all[g.en]={ru:r,i:g.i,d:''}}
  return{skills:all,ru}}
// замена английских имён русскими в тексте шага: словарь GLOSS и имена gems (умения и саппорты этого билда)
function gemText(gems=[],ru={},gloss=GLOSS){
  const map={...gloss};for(const n of gems)if(!map[n]&&ru[n])map[n]=ru[n];
  const re=new RegExp('(?<![\\w-])('+Object.keys(map).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![\\w])','g');
  return x=>String(x).replace(re,m=>map[m])}
