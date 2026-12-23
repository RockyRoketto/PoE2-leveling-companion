/* Импорт текста гайда: произвольный текст (RU/EN) -> билд формата 1. Без страницы и состояния, описание в docs/build-format.md
   Читает: уровни («12:», «Lvl 12», «на 12 уровне», заголовок уровня), гемы по именам (en и ru из GLOSS), саппорты,
   класс и асценданси, заметные пассивки по именам, виды шагов по ключевым словам. PoB-код внутри текста даёт основу.
   Результат как у importAny: {build, warns} или {error}. warns: levels, unparsed (names — первые строки) и общие из checkImport */
const ASC_OF={Warrior:['Warbringer','Titan','Smith of Kitava'],Duelist:['Master at Arms','Knight'],Ranger:['Deadeye','Pathfinder'],Mercenary:['Witchhunter','Gemling Legionnaire','Tactician'],
  Witch:['Infernalist','Blood Mage','Lich','Abyssal Lich'],Sorceress:['Stormweaver','Chronomancer','Disciple of Varashta'],Monk:['Martial Artist','Invoker','Acolyte of Chayula'],Shadow:['Assassin','Infiltrator'],
  Huntress:['Amazon','Spirit Walker','Ritualist'],Druid:['Oracle','Shaman']};
// русские названия классов, как на poe2db; CLASS_ALSO: как ещё пишут в гайдах
const GUIDE_CLASS_RU={Ranger:'охотница',Witch:'ведьма',Warrior:'воин',Monk:'монах',Huntress:'копейщица',Druid:'друид',Sorceress:'чародейка',Mercenary:'наёмник',Duelist:'дуэлянт',Shadow:'тень'};
const CLASS_ALSO={Ranger:['рейнджер']};
// русское слово с начала (падежные хвосты можно), «тень» только целиком
const saysRu=(text,c)=>[GUIDE_CLASS_RU[c],...CLASS_ALSO[c]||[]].some(w=>w&&new RegExp('(?:^|[^\\p{L}])'+w+(w==='тень'?'(?![\\p{L}])':''),'iu').test(text));
const LV_HEAD=/^(?:lv?l|level|уровень|ур|лвл)\.?\s*(\d{1,3})(?:\s*[-–—]\s*\d{1,3})?\s*[:.)\-–—]?\s*(.*)$/iu;
const LV_TAIL=/^(\d{1,3})(?:\s*[-–—]\s*\d{1,3})?\s*(?:lv?l|level|уровн\p{L}*|ур|лвл)\.?\s*[:.)\-–—]?\s*(.*)$/iu;
const LV_NUM=/^\[?(\d{1,3})\]?\s*[:)\]–—-]\s*(.*)$/u;
const LV_IN=[/(?:^|[^\p{L}])(?:at|by|on|from)\s+(?:lvl?\.?|level)\s*(\d{1,3})(?!\d)/iu,/(?:^|[^\p{L}])(?:на|с|до)\s+(\d{1,3})\s*(?:ур\p{L}*|лвл)/iu];
const KIND_RE=[['resist',/resist|резист/i],['quest',/quest|квест/i],['passives',/passive|пассив|keystone|notable|нотабл|(?:^|[^\p{L}])нод/iu],
  ['gear',/gear|weapon|boots|helm|gloves|amulet|(?:^|[^\p{L}])ring|belt|shield|flask|armou?r|шмот|снаряж|оруж|сапог|шлем|перчатк|амулет|кольц|пояс|щит|флакон|брон/iu]];
const NODE_CACHE=new WeakMap(),isW=c=>!!c&&/[\p{L}\p{N}]/u.test(c);
const txtOf=s=>({[/[а-яё]/i.test(s)?'ru':'en']:s});

// имена (с границами слов), найденные в тексте, без перекрытий, длинные раньше. Результат: [{name,pos}]
function findNames(text,names,{lower=false,loose=false}={}){
  let m=text;const out=[];
  for(const n of names){const key=lower?n.toLowerCase():n;let i=-1;
    while((i=m.indexOf(key,i+1))>=0){const e=i+key.length;
      if(isW(m[i-1])||!loose&&isW(m[e]))continue;
      out.push({name:n,pos:i});m=m.slice(0,i)+' '.repeat(key.length)+m.slice(e)}}
  return out.sort((a,b)=>a.pos-b.pos)}
const byLen=a=>a.slice().sort((x,y)=>y.length-x.length);

function guideLexicon(ctx){
  const gem=new Map(),ru=new Map(); // имя может быть и у умения, и у саппорта (Unleash)
  for(const g of ctx.gems){if(!gem.has(g.name))gem.set(g.name,[]);gem.get(g.name).push(g)}
  if(typeof GLOSS!=='undefined')for(const[en,r]of Object.entries(GLOSS))if(gem.has(en))ru.set(r.toLowerCase(),en);
  return{gem,ru,en:byLen([...gem.keys()]),ruNames:byLen([...ru.keys()])}}
function lineGems(s,L){
  const hits=[...findNames(s,L.en),...findNames(s.toLowerCase(),L.ruNames,{lower:false,loose:true}).map(h=>({name:L.ru.get(h.name),pos:h.pos}))];
  const sup=/support|саппорт/i.test(s),pick=n=>{const c=L.gem.get(n);return c&&(c.find(g=>!!g.support===sup)||c[0])};
  return hits.sort((a,b)=>a.pos-b.pos).map(h=>pick(h.name)).filter((g,i,a)=>g&&a.indexOf(g)===i)}

// заметные узлы дерева по английским именам: имя -> id, у которых несколько копий, берём ближайший к старту класса
function nodeLexicon(tree){
  let c=NODE_CACHE.get(tree);if(c)return c;const by=new Map();
  for(const[id,v]of Object.entries(tree.en))if(tree.nodes[id]?.[2]>0&&v[0]){if(!by.has(v[0]))by.set(v[0],[]);by.get(v[0]).push(+id)}
  NODE_CACHE.set(tree,c={by,names:byLen([...by.keys()])});return c}
function nodeDist(tree,root){
  const near=new Map(),starts=new Set(Object.values(tree.starts)),d=new Map([[root,0]]),q=[root];
  for(const[x,y]of tree.edges)for(const[u,v]of[[x,y],[y,x]]){if(!near.has(u))near.set(u,[]);near.get(u).push(v)}
  for(let i=0;i<q.length;i++)for(const v of near.get(q[i])||[])if(!d.has(v)&&!starts.has(v)){d.set(v,d.get(q[i])+1);q.push(v)}
  return d}

// класс и асценданси: асценданси сильнее, он определяет класс
function guideClass(text,ctx){
  const has=n=>findNames(text,[n],{lower:false}).length||new RegExp('(?:^|[^\\p{L}])'+n+'(?![\\p{L}])','iu').test(text);
  for(const[c,list]of Object.entries(ASC_OF))for(const a of byLen(list))if(has(a)&&Object.hasOwn(ctx.tree.starts,c))return{cls:c,asc:a};
  const cls=Object.keys(ctx.tree.starts).find(c=>has(c)||saysRu(text,c));
  return{cls}}

// строка без метки уровня: [уровень или null, остаток]
function lineLevel(s){
  for(const re of[LV_HEAD,LV_TAIL,LV_NUM]){const m=s.match(re);if(m&&+m[1]>=1&&+m[1]<=100)return[+m[1],m[2].trim(),true]}
  for(const re of LV_IN){const m=s.match(re);if(m&&+m[1]>=1&&+m[1]<=100)return[+m[1],s,false]}
  return[null,s,false]}
const cleanLine=l=>l.replace(/https?:\/\/\S+/g,'').replace(/\*\*|__|`/g,'').replace(/^[\s>*•·#-]+/,'').replace(/^[-–—]\s+/,'').trim();
function splitTitle(s){const m=s.match(/^(.{4,70}?)(?:\s—\s|\s\|\s|:\s|\.\s)(.+)$/);
  if(m)return[m[1],m[2]];if(s.length<=70)return[s,''];
  const cut=s.slice(0,70).replace(/\s\S*$/,'');return[cut+'…',s]}

function guideToBuild(text,ctx,base){
  const L=guideLexicon(ctx),NL=nodeLexicon(ctx.tree),warns=[],unparsed=[];
  const {cls,asc}=guideClass(text,ctx),klass=base?.class||cls;
  if(!klass)return{error:'noclass'};
  const skills=new Map((base?.skills||[]).map(s=>[s.id,s])),goals=[],seenGoal=new Set(),notes=[];
  const mentions=new Map(),mainHint=new Set();let head,cur=null,last=null,guessed=0,ascn=base?.ascendancy||(asc?{id:asc}:undefined);
  for(const raw of text.split(/\r?\n/)){
    const line=cleanLine(raw);if(!line)continue;
    if(/^\s*#/.test(raw)&&!head){head=line;continue} // заголовок гайда: имя билда
    let[lvl,s,explicit]=lineLevel(line);
    if(lvl&&!s){cur=lvl;continue} // заголовок уровня: уровень для следующих строк
    let forced;const tg=s.match(/^(\p{L}+)\s*:\s*(.+)$/u);
    if(tg&&typeof tagKind==='function'&&tagKind(tg[1].toLowerCase()))[forced,s]=[tagKind(tg[1].toLowerCase()),tg[2]];
    if(!explicit&&lvl==null)lvl=cur;
    const gems=lineGems(s,L),act=gems.filter(g=>!g.support),sup=gems.filter(g=>g.support).map(g=>g.name);
    const nodes=NL.names.length?findNames(s,NL.names).filter(h=>h.name.length>=6||forced==='passives'||KIND_RE[2][1].test(s)):[];
    const asc2=ascn&&s.toLowerCase().includes(ascn.id.toLowerCase())&&(forced==='ascendancy'||/ascend|асцен|аскен|трайл|испытан|trial|labyrinth|lab\b/i.test(s));
    if(!act.length&&!sup.length&&!nodes.length&&!forced&&!asc2&&lvl==null&&!KIND_RE.some(k=>k[1].test(s))){if(s.length>3)unparsed.push(line);continue}
    for(const h of nodes)if(!seenGoal.has(h.name)){seenGoal.add(h.name);goals.push(h.name)}
    if(asc2&&!(act.length&&forced==='gem')){if(ascn&&!ascn.level&&lvl)ascn={...ascn,level:lvl};
      if(ascn&&s.length>8&&!ascn.why)ascn={...ascn,why:txtOf(s)};continue}
    if(act.length&&(!forced||forced==='gem'||forced==='supports'||forced==='note')){
      let first=true;
      for(const g of act){let sk=skills.get(g.name);mentions.set(g.name,(mentions.get(g.name)||0)+1);
        if(!sk){let l=lvl;if(l==null){l=Math.max(1,GEM_REQ[g.tier|0]||1);guessed++}
          sk={id:g.name,level:l};if(g.tier>0&&!lvl)sk.source={kind:'skill',gem:g.tier};skills.set(g.name,sk)}
        else if(lvl&&base&&!sk.guided){sk.level=lvl;if(sk.drop<=lvl)delete sk.drop;if(sk.source?.gem&&sk.source.kind==='skill'&&!sk.source.note)delete sk.source}
        sk.guided=true;
        if(first&&sup.length)delete sk.stages; // саппорты из текста важнее этапов из PoB
        if(first&&sup.length)sk.supports=[...new Set([...sk.supports||[],...sup])];
        if(first&&s.length>g.name.length+3&&!sk.why)sk.why=txtOf(s.replace(g.name,'').replace(/^[\s:—|,.-]+/,'').trim()||s);
        if(/main|основн|главн/i.test(s))mainHint.add(g.name);first=false;last=sk}
      continue}
    if(!act.length&&sup.length&&last&&forced!=='gear'){delete last.stages;last.supports=[...new Set([...last.supports||[],...sup])];continue}
    if(lvl==null){if(!forced&&!nodes.length){unparsed.push(line);continue}lvl=1} // шаг без уровня: считаем с первого
    let kind=forced&&forced!=='gem'?forced:KIND_RE.find(k=>k[1].test(s))?.[0]||(nodes.length?'passives':'note');
    if(kind==='gem')kind='note';
    const[title,why]=splitTitle(s),n={level:lvl,kind,title:txtOf(title)};if(why)n.why=txtOf(why);
    if(kind==='resist')n.done={resist:true};else if(kind==='gear'&&/boots|сапог/i.test(s))n.done={slot:'Boots',stat:'ms'};
    notes.push(n)}
  guessed+=base?[...skills.values()].filter(s=>!s.guided).length:0; // умения из PoB, которых гайд не назвал: уровень остался догадкой
  const list=[...skills.values()].map(({guided,...s})=>s);
  if(!list.length)return{error:'noskills'};
  if(!list.some(s=>s.main)){const best=[...mainHint,...[...mentions].sort((a,b)=>b[1]-a[1]).map(x=>x[0])][0];(list.find(s=>s.id===best)||list[0]).main=true}
  const mainId=list.find(s=>s.main).id,main=ctx.gems.find(g=>g.name===mainId&&!g.support)||ctx.gems.find(g=>g.name===mainId),b={...base,format:1,class:klass};
  b.name=base?.name||(head&&txtOf(head))||[ascn?.id||klass,main?.name].filter(Boolean).join(', ');
  if(ascn)b.ascendancy=ascn;const w=guessWeights(main);if(w&&!b.weights)b.weights=w;
  b.skills=list;if(notes.length)b.notes=notes;else delete b.notes;
  const root=treeRoot(klass,ctx.tree);
  if(root===undefined)warns.push({code:'treeclass'});
  else if(goals.length){const dist=nodeDist(ctx.tree,root),pass=[];
    for(const g of goals){const to=NL.by.get(g).filter(n=>dist.has(n)).sort((a,b)=>dist.get(a)-dist.get(b)||a-b)[0];if(to!==undefined&&!pass.some(p=>p.to===to))pass.push({to})}
    if(pass.length)b.passives=[...base?.passives||[],...pass.filter(p=>!base?.passives?.some(x=>x.to===p.to))]}
  if(guessed)warns.push({code:'levels',n:guessed});
  if(unparsed.length)warns.push({code:'unparsed',n:unparsed.length,names:unparsed.slice(0,4).map(x=>x.length>50?x.slice(0,50)+'…':x)});
  return checkImport(b,ctx,warns)}

// PoB-код внутри текста гайда: основа билда (класс, умения, пассивки), гайд даёт уровни и шаги
async function importGuide(text,ctx){
  let base;
  for(const tok of text.match(/[A-Za-z0-9_\-+/=]{120,}/g)||[]){const r=await importPob(tok,ctx);if(r.build){base=r.build;break}}
  const r=guideToBuild(text,ctx,base);
  if(r.error==='noskills'&&base)return{build:base,warns:[]};
  return r}
