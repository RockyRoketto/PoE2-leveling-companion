/* Формат билда: проверка и мелкие чтения. Без страницы и состояния, описание в docs/build-format.md */
const BUILD_FORMAT=1;
const KINDS=['gem','supports','gear','resist','ascendancy','quest','passives','note'];
const SOURCES=['skill','spirit','passive','quest','item'];
const loc=(x,l=I18N.lang)=>x==null?'':typeof x==='string'?x:x[l]||x.en||x.ru||'';
// ключ шага не зависит от языка, иначе отметки слетят при его смене
const keyText=x=>x==null?'':typeof x==='string'?x:x.ru||x.en||'';
const textHash=s=>{let h=5381;for(const c of s)h=(h*33+c.codePointAt(0))>>>0;return h};

const isText=x=>typeof x==='string'&&!!x||!!x&&typeof x==='object'&&!Array.isArray(x)&&['ru','en'].some(l=>x[l])&&Object.values(x).every(v=>typeof v==='string');
const isLvl=x=>Number.isInteger(x)&&x>=1&&x<=100;
// саппорты на уровне персонажа: у билда с этапами (skills[].stages) свои на каждый, иначе один список
const supAt=(s,lvl)=>{if(!s?.stages?.length)return s?.supports||[];return(s.stages.filter(x=>x.level<=lvl).at(-1)||s.stages[0]).supports};
// пустой список: билд можно показывать
function validateBuild(b,o={}){
  const E=[],bad=(p,m)=>E.push(p+': '+m);
  if(!b||typeof b!=='object'||Array.isArray(b))return['build: not an object'];
  if(b.format!==BUILD_FORMAT)return[`format: expected ${BUILD_FORMAT}, got ${b.format}`];
  const list=(p,v)=>{if(v===undefined)return[];if(!Array.isArray(v)){bad(p,'not a list');return[]}return v.filter((x,i)=>{const ok=x&&typeof x==='object';if(!ok)bad(`${p}[${i}]`,'not an object');return ok})};
  const opt=(p,v)=>{if(v!==undefined&&!isText(v))bad(p,'not a text')};
  const icon=(p,v)=>{if(v!==undefined&&!/^[a-z0-9_-]+$/i.test(v))bad(p,'not an icon name')};
  if(!isText(b.name))bad('name','missing');
  if(typeof b.class!=='string'||!b.class)bad('class','missing');
  if(b.source!==undefined&&!(b.source&&typeof b.source==='object'&&typeof b.source.site==='string'&&/^https:\/\/pobb\.in\/[A-Za-z0-9_-]+$/.test(b.source.url)))bad('source','expected {site, url} of pobb.in');
  if(b.weights!==undefined&&o.weights&&!o.weights.includes(b.weights))bad('weights','unknown '+b.weights);
  const ids=new Set(),skills=list('skills',b.skills);
  if(!Array.isArray(b.skills))bad('skills','missing');
  skills.forEach((s,i)=>{const p=`skills[${i}]`;
    if(typeof s.id!=='string'||!s.id)bad(p,'no id');else if(ids.has(s.id))bad(p,'duplicate '+s.id);ids.add(s.id);
    if(!isLvl(s.level))bad(p+'.level','expected 1-100');opt(p+'.why',s.why);
    if(s.supports!==undefined&&!(Array.isArray(s.supports)&&s.supports.every(x=>typeof x==='string'&&x)))bad(p+'.supports','not a list of names');
    if(s.source!==undefined){const c=s.source;
      if(!c||!SOURCES.includes(c.kind))bad(p+'.source.kind','unknown');
      else{opt(p+'.source.note',c.note);if(c.gem!==undefined&&!(Number.isInteger(c.gem)&&c.gem>=1&&c.gem<=20))bad(p+'.source.gem','expected 1-20')}}});
  list('skills',b.skills).forEach((s,i)=>{const p=`skills[${i}]`;if(s.drop!==undefined&&!isLvl(s.drop))bad(p+'.drop','expected 1-100');
    if(s.stages!==undefined&&!(Array.isArray(s.stages)&&s.stages.every(x=>x&&isLvl(x.level)&&Array.isArray(x.supports)&&x.supports.every(n=>typeof n==='string'&&n))))bad(p+'.stages','expected [{level, supports}]')});
  list('gear',b.gear).forEach((g,i)=>{const p=`gear[${i}]`;if(typeof g.slot!=='string'||!g.slot)bad(p,'no slot');if(!isLvl(g.level))bad(p+'.level','expected 1-100');
    if(['unique','base'].some(k=>g[k]!==undefined&&typeof g[k]!=='string'))bad(p,'not a text');
    if(g.stats!==undefined&&!(Array.isArray(g.stats)&&g.stats.every(x=>typeof x==='string')))bad(p+'.stats','not a list')});
  const ref=(p,v)=>{if(v!==undefined&&!ids.has(v))bad(p,'no such skill in the build: '+v)};
  skills.forEach((s,i)=>{ref(`skills[${i}].until`,s.until);if(s.until!==undefined&&s.until===s.id)bad(`skills[${i}].until`,'points to itself')});
  const a=b.ascendancy;if(a!==undefined){if(!a||typeof a.id!=='string'||!a.id)bad('ascendancy','no id');else{if(a.level!==undefined&&!isLvl(a.level))bad('ascendancy.level','expected 1-100');opt('ascendancy.title',a.title);opt('ascendancy.why',a.why);icon('ascendancy.icon',a.icon);if(a.nodes!==undefined&&!(Array.isArray(a.nodes)&&a.nodes.every(x=>Number.isInteger(x)&&x>=0)))bad('ascendancy.nodes','not a list of node ids')}}
  const w=b.weapon;if(w!==undefined){if(!w||typeof w.class!=='string')bad('weapon','no class');else{ref('weapon.until',w.until);opt('weapon.why',w.why)}}
  const id=x=>Number.isInteger(x)&&x>=0;
  list('passives',b.passives).forEach((g,i)=>{const p=`passives[${i}]`;if(!id(g.to))bad(p,'no target node');if(g.set!==undefined&&g.set!==1&&g.set!==2)bad(p+'.set','expected 1 or 2');
    if(g.path!==undefined&&!(Array.isArray(g.path)&&g.path.length&&g.path.every(id)&&g.path[g.path.length-1]===g.to))bad(p+'.path','must end with the target')});
  list('notes',b.notes).forEach((n,i)=>{const p=`notes[${i}]`,sk=n.skills;
    if(!isLvl(n.level))bad(p+'.level','expected 1-100');if(!KINDS.includes(n.kind))bad(p+'.kind','unknown '+n.kind);
    if(sk!==undefined&&!Array.isArray(sk))bad(p+'.skills','not a list');else(sk||[]).forEach(x=>ref(p+'.skills',x));
    if(n.title===undefined?!sk?.length:!isText(n.title))bad(p+'.title','missing');opt(p+'.why',n.why);icon(p+'.icon',n.icon);
    const d=n.done;if(d!==undefined){if(!d||typeof d!=='object')bad(p+'.done','not an object');else if(d.skill!==undefined)ref(p+'.done.skill',d.skill);else if(!(d.slot&&d.stat)&&d.resist!==true&&!Number.isInteger(d.asc))bad(p+'.done','unknown condition')}});
  return E}
