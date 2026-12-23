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
// группы гемов активного набора -> skills. Уровень: когда персонаж дорастёт до камня нужного уровня (tier), это догадка
function pobSkills(root,bd,ctx){
  const byEff=new Map(),byName=new Map();for(const g of ctx.gems){byEff.set(g.effect,g);if(!byName.has(g.name)||byName.get(g.name).support)byName.set(g.name,g)} // Unleash: имя и у умения, и у саппорта, берём умение
  const sk=root.querySelector('Skills'),out={skills:[],granted:0};if(!sk)return out;
  const sets=xmlKids(sk,'SkillSet'),set=sets.find(s=>s.getAttribute('id')===sk.getAttribute('activeSkillSet'))||sets[0]||sk;
  const seen=new Map(),mainGroup=(+bd.getAttribute('mainSocketGroup')||1)-1;let main=null;
  xmlKids(set,'Skill').forEach((gr,gi)=>{
    if(gr.getAttribute('enabled')==='false')return;
    if(gr.getAttribute('source')){out.granted+=xmlKids(gr,'Gem').length;return} // атака оружия или умение предмета
    const gems=[];
    for(const e of xmlKids(gr,'Gem')){if(e.getAttribute('enabled')==='false')continue;
      const id=e.getAttribute('skillId')||'',d=byEff.get(id)||byName.get(e.getAttribute('nameSpec')),name=d?.name||e.getAttribute('nameSpec');
      if(!name||!d&&!e.getAttribute('gemId')){out.granted++;continue} // умение от предмета, не камень
      gems.push({name,d,sup:d?d.support:/^Support/.test(id)})}
    const act=gems.filter(g=>!g.sup),sup=[...new Set(gems.filter(g=>g.sup).map(g=>g.name))];
    act.forEach((g,i)=>{let s=seen.get(g.name);
      if(!s){const t=g.d?.tier|0;s={id:g.name,level:Math.max(1,GEM_REQ[t]||0)};if(t>0)s.source={kind:'skill',gem:t};seen.set(g.name,s);out.skills.push(s)}
      if(i===0&&sup.length&&!s.supports)s.supports=sup;
      if(gi===mainGroup&&i===(+gr.getAttribute('mainActiveSkill')||1)-1)main=s})});
  const m=main||out.skills[0];if(m)m.main=true;
  out.main=m&&byName.get(m.id);return out}

// как считать предметы: по тегам главного умения
function guessWeights(d){
  const t=new Set(`${d?.type||''}, ${d?.tags||''}`.split(/,\s*/));
  return t.has('Minion')?'minion':t.has('Spell')?'spell':t.has('Melee')?'melee':t.has('Attack')?'ranged':undefined}

/* ---------- пассивки ---------- */
// PoB не хранит порядок взятия. Идём от корня по взятым узлам: ближние цели раньше, заметные узлы раньше мелких
function pobPassives(ids,tree,root){
  const T=tree.nodes,starts=new Set(Object.values(tree.starts)),have=new Set(ids.filter(n=>T[n]&&!starts.has(n))),near=new Map();
  for(const[x,y]of tree.edges)if((have.has(x)||x===root)&&(have.has(y)||y===root))
    for(const[u,v]of[[x,y],[y,x]]){if(!near.has(u))near.set(u,[]);near.get(u).push(v)}
  const from=new Map([[root,null]]),dist=new Map([[root,0]]),q=[root];
  for(let i=0;i<q.length;i++)for(const v of near.get(q[i])||[])if(!from.has(v)){from.set(v,q[i]);dist.set(v,dist.get(q[i])+1);q.push(v)}
  const chain=n=>{const p=[];for(;n!==root;n=from.get(n))p.push(n);return p.reverse()};
  const byDist=(a,b)=>dist.get(a)-dist.get(b)||a-b,reach=q.slice(1),own=new Set(),out=[];
  const take=n=>{if(own.has(n))return;const path=chain(n);path.forEach(x=>own.add(x));out.push({to:n,path})};
  reach.filter(n=>T[n][2]>0).sort(byDist).forEach(take);
  reach.sort(byDist).forEach(take);
  const lone=[...have].filter(n=>!from.has(n)); // до корня по взятым не дойти: ядро найдёт кратчайшую дорогу
  const far=lone.filter(n=>T[n][2]>0).sort((a,b)=>a-b);far.forEach(n=>out.push({to:n}));
  return{passives:out,have,loose:lone.length-far.length,detour:far.length,dropped:ids.length-have.size-(ids.includes(root)?1:0)}}

/* ---------- сборка ---------- */
function pobToBuild(xml,ctx){
  const doc=new DOMParser().parseFromString(xml,'application/xml'),root=doc.documentElement;
  if(doc.querySelector('parsererror'))return{error:'xml'};
  if(root.tagName==='PathOfBuilding')return{error:'poe1'};
  const bd=root.tagName==='PathOfBuilding2'&&root.querySelector('Build'),cls=bd&&bd.getAttribute('className');
  if(!cls)return{error:'xml'};
  const asc=bd.getAttribute('ascendClassName'),{skills,main,granted}=pobSkills(root,bd,ctx);
  if(!skills.length)return{error:'noskills'};
  const b={format:1,name:[asc&&asc!=='None'?asc:cls,main?.name||skills[0].id].join(', '),class:cls};
  if(asc&&asc!=='None')b.ascendancy={id:asc};
  const w=guessWeights(main);if(w)b.weights=w;
  b.skills=skills;
  const tr=root.querySelector('Tree'),specs=tr?xmlKids(tr,'Spec'):[],spec=specs[(+tr?.getAttribute('activeSpec')||1)-1]||specs[0];
  let ids=(spec?.getAttribute('nodes')||'').split(',').map(Number).filter(Number.isInteger);
  const an=ascOf(ctx.tree,asc);
  if(an){const goals=ascChoices(ctx.tree,asc).map(c=>c.id).filter(n=>ids.includes(n));
    if(goals.length)b.ascendancy.nodes=goals;ids=ids.filter(n=>!an.nodes[n])}
  const w2=[{code:'levels'}];
  if(granted)w2.push({code:'granted',n:granted});
  const start=treeRoot(cls,ctx.tree);
  if(start===undefined)w2.push({code:'treeclass'}); // класса нет в данных: старт неизвестен
  else{const p=pobPassives(ids,ctx.tree,start);
    if(p.passives.length)b.passives=p.passives;else w2.push({code:'nopassives'});
    if(p.detour)w2.push({code:'detour',n:p.detour});
    if(p.loose)w2.push({code:'loose',n:p.loose});
    if(p.dropped>0)w2.push({code:'dropped',n:p.dropped});
    const added=buildRoute(b,ctx.tree).seq.filter(x=>!p.have.has(x.n)).length;
    if(added)w2.push({code:'added',n:added})} // узлы, которых игрок не брал, но которые нужны для пути
  return checkImport(b,ctx,w2)}

// общая проверка: формат, неизвестные камни, цели вне дерева
function checkImport(b,ctx,warns){
  const errors=validateBuild(b,{weights:IMPORT_WEIGHTS()});if(errors.length)return{error:'invalid',errors};
  const known=new Set(ctx.gems.flatMap(g=>[g.name,g.name.replace(/:\s*\{\d\}/,'')])),names=[...new Set(b.skills.flatMap(s=>[s.id,...s.supports||[]]).filter(n=>!known.has(n)))]; // «Spectre: {0}» приходит без места под имя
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
