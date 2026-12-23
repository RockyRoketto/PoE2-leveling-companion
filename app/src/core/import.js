/* Импортёры: PoB-код и ручной JSON -> билд формата 1. Без страницы и состояния, описание в docs/build-format.md
   ctx: {gems: data/gems.json, tree: data/tree.json}. Результат: {build, warns} или {error, errors?}.
   warns: что угадано или потеряно, [{code, n?, names?}]; тексты для них рисует интерфейс */
const IMPORT_WEIGHTS=()=>Object.keys(ARCH_WEIGHTS);
const xmlKids=(e,t)=>[...e.children].filter(c=>c.tagName===t);

/* ---------- PoB-код: base64url + zlib -> XML ---------- */
async function inflate(bytes,fmt){
  const st=new Blob([bytes]).stream().pipeThrough(new DecompressionStream(fmt));
  return new TextDecoder().decode(await new Response(st).arrayBuffer())}
async function pobDecode(code){
  let s=code.replace(/\s+/g,'').replace(/-/g,'+').replace(/_/g,'/');
  if(!s||!/^[A-Za-z0-9+/]+=*$/.test(s))throw Error('decode');
  while(s.length%4)s+='=';
  let bytes;try{bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0))}catch{throw Error('decode')}
  try{return await inflate(bytes,'deflate')}catch{}
  try{return await inflate(bytes.slice(2),'deflate-raw')}catch{throw Error('decode')}}

/* ---------- умения ---------- */
const gemTitle=g=>g.name.replace(/:\s*\{\d\}/,''); // «Spectre: {0}»: место для имени монстра
// камень данных по записи PoB: по эффекту, потом по id камня (старое имя после переименования), потом по имени
function pobGems(ctx){
  const byEff=new Map(),byGame=new Map(),byName=new Map();
  for(const g of ctx.gems){byEff.set(g.effect,g);if(g.game)byGame.set(g.game,g);if(!byName.has(g.name)||byName.get(g.name).support)byName.set(g.name,g)} // Unleash: имя и у умения, и у саппорта, берём умение
  return e=>byEff.get(e.getAttribute('skillId'))||byGame.get(e.getAttribute('gemId'))||byName.get(e.getAttribute('nameSpec'))}
const tierLevel=g=>Math.max(1,GEM_REQ[g?.tier|0]||0); // персонаж дорастёт до камня нужного уровня, это догадка
// один набор -> {list:[{name, d, level, supports, source}], granted, main}. mainGroup: номер главной группы
function pobSkillSet(set,mainGroup,find,grantLevel){
  const out={list:[],granted:0},seen=new Map();let main=null;
  xmlKids(set,'Skill').forEach((gr,gi)=>{
    if(gr.getAttribute('enabled')==='false')return;
    const src=gr.getAttribute('source')||'',gems=[];let lost=0;
    for(const e of xmlKids(gr,'Gem')){if(e.getAttribute('enabled')==='false')continue;
      const d=find(e),name=d?gemTitle(d):e.getAttribute('nameSpec');
      if(!name||!d&&!e.getAttribute('gemId')){lost++;continue} // умение от предмета, не камень
      gems.push({name,d,sup:d?d.support:/^Support/.test(e.getAttribute('skillId')||'')})}
    const act=gems.filter(g=>!g.sup),sup=[...new Set(gems.filter(g=>g.sup).map(g=>g.name))];
    // атака оружия, умение предмета или дерева: берём, только если в него вставлены саппорты или оно главное
    if(src&&!(/^(Tree|Item):/.test(src)&&act.length&&(sup.length||gi===mainGroup))){out.granted+=gems.length+lost;return}
    out.granted+=lost;
    act.forEach((g,i)=>{let s=seen.get(g.name);
      if(!s){const t=g.d?.tier|0;s={name:g.name,d:g.d,level:src?grantLevel(src,gems.filter(x=>x.sup)):tierLevel(g.d)};
        if(src)s.source={kind:src.startsWith('Tree')?'passive':'item'};else if(t>0)s.source={kind:'skill',gem:t};
        seen.set(g.name,s);out.list.push(s)}
      if(i===0&&sup.length&&!s.supports)s.supports=sup;
      if(gi===mainGroup&&i===(+gr.getAttribute('mainActiveSkill')||1)-1)main=s})});
  out.main=main||out.list[0];return out}
// когда появляется умение от дерева или вещи: узел асценданси ждёт своего испытания, иначе по первому саппорту
function pobGrantLevel(tree){return(src,sups)=>{
  const id=+(src.match(/^Tree:(\d+)/)?.[1]||0),asc=Object.keys(tree.asc||{}).find(k=>tree.asc[k].nodes[id]);
  if(asc&&tree.trials?.length){const i=ascByTrial(tree,asc,[id]).findIndex(l=>l.includes(id));return tree.trials[Math.max(0,i)].level}
  return sups.length?Math.min(...sups.map(x=>tierLevel(x.d))):1}}
function pobSkills(root,bd,ctx){
  const sk=root.querySelector('Skills');if(!sk)return{skills:[],granted:0,left:[]};
  const sets=xmlKids(sk,'SkillSet'),active=sets.find(s=>s.getAttribute('id')===sk.getAttribute('activeSkillSet'))||sets[0]||sk;
  const st=pobStages(sets.length?sets:[sk],active),find=pobGems(ctx),grant=pobGrantLevel(ctx.tree),group=(+bd.getAttribute('mainSocketGroup')||1)-1;
  const parts=st.used.map(x=>({from:x.from,now:x.e===active,...pobSkillSet(x.e,x.e===active?group:0,find,grant)})).filter(p=>p.list.length);
  const skills=mergeSkillSets(parts),held=n=>skills.find(s=>s.id===n&&!s.drop);
  const from=[parts.find(p=>p.now),parts.at(-1)].map(p=>p?.main).find(x=>x&&held(x.name))||parts.at(-1)?.list[0];
  if(from)skills.find(s=>s.id===from.name).main=true;
  return{skills,main:from?.d,granted:Math.max(0,...parts.map(p=>p.granted)),left:st.left,staged:parts.length>1}}

// как считать предметы: по тегам главного умения
function guessWeights(d){
  const t=new Set(`${d?.type||''}, ${d?.tags||''}`.split(/,\s*/));
  return t.has('Minion')?'minion':t.has('Spell')?'spell':t.has('Melee')?'melee':t.has('Attack')?'ranged':undefined}

/* ---------- сборка ---------- */
const POB_TREE=[1,0]; // первая версия дерева, узлы которой есть в данных; в более старых часть узлов другая
function pobToBuild(xml,ctx){
  const doc=new DOMParser().parseFromString(xml,'application/xml'),root=doc.documentElement;
  if(doc.querySelector('parsererror'))return{error:'xml'};
  if(root.tagName==='PathOfBuilding')return{error:'poe1'};
  const bd=root.tagName==='PathOfBuilding2'&&root.querySelector('Build'),cls=bd&&bd.getAttribute('className');
  if(!cls)return{error:'xml'};
  const{skills,main,granted,left,staged}=pobSkills(root,bd,ctx);
  const tr=root.querySelector('Tree'),specs=tr?xmlKids(tr,'Spec'):[],active=specs[(+tr?.getAttribute('activeSpec')||1)-1]||specs[0];
  const trees=pobStages(specs,active);
  // умения идут по этапам кампании: ведём её дерево, а не эндгеймовое, которое потребует переучивания
  if(staged&&trees.staged&&trees.used.at(-1).late)trees.left.push(trees.used.pop().title);
  const spec=trees.used.at(-1)?.e;
  const nodesOf=s=>(s?.getAttribute('nodes')||'').split(',').filter(Boolean).map(Number).filter(Number.isInteger);
  let ids=nodesOf(spec);
  if(!skills.length&&!ids.some(n=>ctx.tree.nodes[n]))return{error:'noskills'}; // без умений билд полезен, только если есть дерево
  const asc=pobAscName(bd,spec,ctx.tree,spec===active);
  const b={format:1,name:[asc||cls,skills.find(s=>s.main)?.id].filter(Boolean).join(', '),class:cls};
  if(asc)b.ascendancy={id:asc};
  const w=guessWeights(main);if(w)b.weights=w;
  b.skills=skills;
  if(ascOf(ctx.tree,asc))for(const x of trees.used.slice().reverse()){ // в последнем дереве автор мог их не отметить
    const mine=pobAscNodes(nodesOf(x.e),ctx.tree,asc),goals=ascChoices(ctx.tree,asc).map(c=>c.id).filter(n=>mine.includes(n));
    if(goals.length){b.ascendancy.nodes=goals;break}}
  const inAsc=n=>Object.values(ctx.tree.asc||{}).some(a=>a.nodes[n]);ids=ids.filter(n=>!inAsc(n)); // узлы асценданси, в том числе прежней
  const w2=[];
  if(!skills.length)w2.push({code:'emptyskills'});else if(!staged)w2.push({code:'levels'});
  const rest=[...new Set([...left,...trees.left].filter(Boolean))];
  if(staged||trees.staged||rest.length)w2.push(rest.length?{code:'setsleft',n:rest.length,names:rest.slice(0,6)}:{code:'setsused'});
  if(granted)w2.push({code:'granted',n:granted});
  const v=(spec?.getAttribute('treeVersion')||'').split('_').map(Number);
  if(v.length>1&&(v[0]<POB_TREE[0]||v[0]===POB_TREE[0]&&v[1]<POB_TREE[1]))w2.push({code:'oldtree',names:[v.slice(0,2).join('.')]});
  const setOf=new Map([1,2].flatMap(k=>xmlKids(spec||bd,'WeaponSet'+k).flatMap(nodesOf).map(n=>[n,k]))), // узлы наборов есть и в общем списке
    third=new Set(xmlKids(spec||bd,'WeaponSet3').flatMap(nodesOf)),extra=ids.filter(n=>third.has(n)).length;
  if(extra){ids=ids.filter(n=>!third.has(n));w2.push({code:'weaponset',n:extra})}
  const start=treeRoot(cls,ctx.tree);
  if(start===undefined)w2.push({code:'treeclass'}); // класса нет в данных: старт неизвестен
  else{const steps=trees.used.map(x=>new Set(nodesOf(x.e))),rank=n=>steps.findIndex(s=>s.has(n)),p=pobSetPassives(ids,setOf,ctx.tree,start,rank);
    if(p.passives.length)b.passives=p.passives;else w2.push({code:'nopassives'});
    const spent=new Set(steps.flatMap(s=>[...s]).filter(n=>ctx.tree.nodes[n]&&!p.have.has(n)&&!third.has(n)&&!Object.values(ctx.tree.starts).includes(n)));
    if(spent.size)w2.push({code:'respec',n:spent.size});
    if(p.detour)w2.push({code:'detour',n:p.detour});
    if(p.loose)w2.push({code:'loose',n:p.loose});
    if(p.dropped>0)w2.push({code:'dropped',n:p.dropped});
    const added=buildRoute(b,ctx.tree).seq.filter(x=>!p.have.has(x.n)).length;
    if(added)w2.push({code:'added',n:added})} // узлы, которых игрок не брал, но которые нужны для пути
  return checkImport(b,ctx,w2)}

// общая проверка: формат, неизвестные камни, цели вне дерева
function checkImport(b,ctx,warns){
  const errors=validateBuild(b,{weights:IMPORT_WEIGHTS()});if(errors.length)return{error:'invalid',errors};
  const known=new Set(ctx.gems.flatMap(g=>[g.name,gemTitle(g)])),names=[...new Set(b.skills.flatMap(s=>[s.id,...s.supports||[]]).filter(n=>!known.has(n)))]; // «Spectre: {0}» приходит без места под имя
  if(names.length)warns.push({code:'unknowngems',names});
  const lost=buildRoute(b,ctx.tree).lost;if(lost.length)warns.push({code:'lost',n:lost.length});
  return{build:b,warns}}

async function importPob(code,ctx){
  let xml;try{xml=await pobDecode(code)}catch{return{error:'decode'}}
  return pobToBuild(xml,ctx)}

function importJson(text,ctx){
  const t=text.replace(/^\uFEFF/,'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  let b;try{b=JSON.parse(t)}catch{return{error:'json'}}
  if(isGameBuild(b))return importGameBuild(b,ctx); // файл .build из планировщика игры
  return checkImport(b,ctx,[])}

// ссылка: читаем только pobb.in, остальные не трогаем. ctx.fetchLink(url) -> {code,url,title} или {error}, его даёт интерфейс
const POBBIN_RE=/^https:\/\/pobb\.in\/[A-Za-z0-9_-]{4,40}\/?$/;
async function importLink(url,ctx){
  if(!POBBIN_RE.test(url)||!ctx.fetchLink)return{error:'link'};
  const l=await ctx.fetchLink(url);if(!l||l.error)return{error:l?.error?'link.'+l.error:'link.network'};
  const r=await importPob(l.code,ctx);
  if(r.build)r.build.source={site:'pobb.in',url:l.url||url};
  return r}

// что бы ни вставили: JSON, XML от PoB, его код или текст гайда (guideimport.js)
async function importAny(text,ctx){
  const t=text.replace(/^\uFEFF/,'').trim();
  if(!t)return{error:'empty'};
  if(/^https?:\/\/\S+$/i.test(t))return importLink(t,ctx);
  if(/^(\{|```)/.test(t))return importJson(t,ctx);
  if(t[0]==='<')return pobToBuild(t,ctx);
  if(/^[A-Za-z0-9_\-+/=\s]+$/.test(t)&&!/[ \t]/.test(t))return importPob(t,ctx); // код без пробелов, возможно с переносами
  return importGuide(t,ctx)}
