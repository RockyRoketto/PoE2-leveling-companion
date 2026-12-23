/* Импортёр файла .build (встроенный планировщик PoE 2) -> билд формата 1. Без страницы и состояния.
   Гемы: id из файла это gameId из данных PoB (gems.json game), пассивки: tree.ids и asc[..].nodes[..].g.
   Описание в docs/build-format.md */
// по описанию GGG всё кроме name необязательно, пассивки и саппорты бывают строкой-id
const isGameBuild=o=>!!o&&typeof o==='object'&&o.format===undefined&&(typeof o.ascendancy==='string'||
  Array.isArray(o.passives)&&o.passives.some(p=>typeof p==='string'||typeof p?.id==='string')||
  Array.isArray(o.skills)&&o.skills.some(s=>String(s?.id??s).startsWith('Metadata/'))||Array.isArray(o.inventory_slots));
const gbObj=x=>typeof x==='string'?{id:x}:x;
// разметка вида <b>{<m>{текст}}
function plainText(s){let x=String(s??''),was;do{was=x;x=x.replace(/<[^<>{}]*>\{([^{}]*)\}/g,'$1')}while(x!==was);return x.replace(/\r/g,'').trim()}
const GB_SLOT={Weapon1:'Weapon',Offhand1:'Offhand',Weapon2:'Weapon 2',Offhand2:'Offhand 2',Helm1:'Helmet',BodyArmour1:'Body',Gloves1:'Gloves',Boots1:'Boots',Amulet1:'Amulet',Ring1:'Ring 1',Ring2:'Ring 2',Belt1:'Belt',Flask1:'Flask'};
// level_interval: [с, по], одно число (с этого уровня) или ничего (всегда)
const gbSpan=x=>{const v=x?.level_interval,[a,b]=Array.isArray(v)?v:[v],lv=n=>Math.max(1,Math.min(100,n|0||1));return[lv(a),b===undefined?100:lv(b)]};
// отрезки, на которых набор саппортов один и тот же: у саппорта может быть свой интервал
function gbSupports(list,from,till){
  const own=list.map(x=>[x.name,...gbSpan(x.e)]),at=new Set([from]);
  for(const[,a,b]of own){if(a>from&&a<=till)at.add(a);if(b<till&&b>=from)at.add(b+1)}
  return[...at].sort((a,b)=>a-b).map(l=>({level:l,supports:[...new Set(own.filter(([,a,b])=>a<=l&&l<=b).map(x=>x[0]))]}))}

// одно умение встречается по разу на каждый отрезок уровней: собираем их в этапы
function gbSkills(list,ctx){
  const byGame=new Map(ctx.gems.filter(g=>g.game).map(g=>[g.game,g])),unknown=new Set(),seen=new Map();
  const gem=id=>{const g=byGame.get(id);if(!g)unknown.add(String(id).split('/').pop());return g};
  const name=g=>g.name.replace(/:\s*\{\d\}/,''); // «Spectre: {0}»: место для имени монстра
  let top=0;const timed=(list||[]).some(e=>gbObj(e)?.level_interval!==undefined);
  for(const e of(list||[]).map(gbObj)){const g=gem(e?.id);
    const sup=(e?.support_skills||[]).map(gbObj).map(x=>{const s=gem(x?.id);return s&&{name:name(s),e:x}}).filter(Boolean);
    if(!g)continue;
    let[from,till]=gbSpan(e);const t=g.tier|0;
    if(!timed&&t>0)from=Math.max(1,GEM_REQ[t]||0); // уровней в файле нет: по уровню камня, как у кода PoB
    let s=seen.get(name(g));if(!s)seen.set(name(g),s={g,stages:[],till:0});
    s.stages.push(...gbSupports(sup,from,Math.max(from,till)));s.till=Math.max(s.till,till);top=Math.max(top,till)}
  const skills=[...seen].map(([id,s])=>{
    const st=s.stages.sort((a,b)=>a.level-b.level).filter((x,i,a)=>!i||String(x.supports)!==String(a[i-1].supports));
    const x={id,level:st[0].level},t=s.g.tier|0,last=st.at(-1).supports;
    if(t>0)x.source={kind:'skill',gem:t};
    if(last.length)x.supports=last;
    if(st.length>1)x.stages=st;
    if(s.till<top)x.drop=s.till+1; // дальше автор его не держит
    return x});
  const main=skills.find(s=>!s.drop)||skills[0];if(main)main.main=true;
  return{skills,main:main&&seen.get(main.id).g,unknown:[...unknown],timed}}

// порядок из файла: цепочки мелких узлов заканчиваются заметным, он и есть цель.
// Узел, до которого ещё не дотянуться, ждёт соседа из файла: лишних узлов программа тогда не добавляет
function gbPassives(ids,tree,own0){
  const near=new Map(),own=new Set(own0),out=[],left=ids.filter(n=>!own.has(n));
  for(const[x,y]of tree.edges)for(const[u,v]of[[x,y],[y,x]]){if(!near.has(u))near.set(u,[]);near.get(u).push(v)}
  let run=[];
  const flush=()=>{if(run.length){out.push({to:run.at(-1),path:run});run=[]}};
  while(left.length){
    const i=left.findIndex(n=>(near.get(n)||[]).some(m=>own.has(m))),[n]=left.splice(Math.max(0,i),1);
    own.add(n);
    if(i<0){flush();out.push({to:n})}else{run.push(n);if(tree.nodes[n][2]>0)flush()}}
  flush();return out}

// заметный узел без единого соседа в файле взят не с дерева, а с амулета (помазание): дорогу к нему не строим.
// gaps: сколько узлов файла не нашлось в дереве, такой разрыв ещё может быть настоящей дорогой
function gbAnointed(b,ids,tree,gaps){
  const has=new Set(ids),tied=new Set(Object.values(tree.starts));
  for(const[x,y]of tree.edges){if(has.has(x))tied.add(y);if(has.has(y))tied.add(x)}
  const extra=new Map();for(const x of buildRoute(b,tree).seq)if(!has.has(x.n))extra.set(x.t,(extra.get(x.t)||0)+1);
  return b.passives.map(p=>p.to).filter(n=>tree.nodes[n][2]===1&&!tied.has(n)&&(extra.get(n)||0)>gaps)}

// класс: по асценданси, без неё по единственному старту рядом с узлами файла
function gbClass(asc,ids,tree){
  if(asc)return tree.asc[asc].cls;
  const near=new Set(ids);
  const at=new Set();for(const[x,y]of tree.edges){if(near.has(x))at.add(y);if(near.has(y))at.add(x)}
  const found=Object.entries(tree.starts).filter(([,n])=>at.has(n));
  return found.length===1?found[0][0]:undefined}

function gbGear(list){
  return(list||[]).map(e=>{const[from,till]=gbSpan(e),lines=plainText(e?.additional_text).split('\n').map(l=>l.trim()).filter(Boolean);
    const stats=lines.map(l=>l.match(/^\d+\.\s*(.+)$/)?.[1]).filter(Boolean),base=lines[0]&&!/^(\d+\.|-{3}|Stat Priority)/.test(lines[0])?lines[0]:'';
    const x={slot:GB_SLOT[e?.inventory_id]||String(e?.inventory_id||'?'),level:from};
    if(till<100)x.till=till;
    if(e?.unique_name)x.unique=String(e.unique_name);
    if(base)x.base=base;
    if(stats.length)x.stats=stats;
    return x})}

function importGameBuild(o,ctx){
  const asc=Object.keys(ctx.tree.asc||{}).find(k=>ctx.tree.asc[k].id===o.ascendancy),warns=[];
  const{skills,main,unknown,timed}=gbSkills(o.skills,ctx);
  if(!skills.length)return{error:'noskills'};
  const ascIds=new Map(Object.entries(asc?ctx.tree.asc[asc].nodes:{}).map(([k,n])=>[n.g,+k]));
  const ids=[],setOf=new Map(),mine=[],lostIds=[],spent=[],other=[];
  const list=(o.passives||[]).map(gbObj).filter(p=>p&&typeof p.id==='string'&&!p.id.startsWith('QuestFlag')), // QuestFlag: пассивные награды заданий, не узлы дерева
    end=Math.max(0,...list.map(p=>gbSpan(p)[1]));
  for(const p of list){
    if(p.weapon_set>2)other.push(p.id); // третий набор трекер не ведёт
    else if(ascIds.has(p.id))mine.push(ascIds.get(p.id));
    else if(!Object.hasOwn(ctx.tree.ids,p.id))lostIds.push(p.id);
    else if(gbSpan(p)[1]<end)spent.push(p.id); // взяты временно, потом переучены
    else{const n=ctx.tree.ids[p.id],s=p.weapon_set||0;setOf.set(n,setOf.has(n)&&setOf.get(n)!==s?0:s);if(!ids.includes(n))ids.push(n)}} // узел в обоих наборах общий
  const cls=gbClass(asc,ids,ctx.tree);if(!cls)return{error:'noclass'};
  if(!timed)warns.push({code:'levels'});
  if(other.length)warns.push({code:'weaponset',n:other.length});
  if(o._skipped?.length)warns.push({code:'stagefiles',n:o._used,names:o._skipped});
  const b={format:1,name:guideName(plainText(o.name))||[asc||cls,skills[0].id].join(', '),class:cls};
  if(asc){b.ascendancy={id:asc};
    const goals=mine.filter(n=>{const d=ctx.tree.asc[asc].nodes[n];return d.t||d.p});
    if(mine.length)b.ascendancy.nodes=goals.length?goals:mine}
  const w=guessWeights(main);if(w)b.weights=w;
  b.skills=skills;
  const start=treeRoot(cls,ctx.tree),passives=start===undefined?[]:orderSets(ids,setOf,ctx.tree,start,(l,own)=>({passives:gbPassives(l,ctx.tree,own)})).flatMap(p=>p.passives);
  if(passives.length){b.passives=passives;const off=gbAnointed(b,ids,ctx.tree,lostIds.length);
    if(off.length){b.passives=passives.filter(p=>!off.includes(p.to));if(!b.passives.length)delete b.passives;
      warns.push({code:'anoint',n:off.length,names:off.map(n=>nodeText(n,cls,ctx.tree)?.n||String(n))})}}
  else if(ids.length)warns.push({code:'treeclass'});
  const gear=gbGear(o.inventory_slots);if(gear.length)b.gear=gear;
  if(o.ascendancy&&!asc)warns.push({code:'noasc',names:[String(o.ascendancy)]});
  if(unknown.length)warns.push({code:'gameids',n:unknown.length,names:unknown});
  if(lostIds.length)warns.push({code:'nodeids',n:lostIds.length,names:lostIds.slice(0,6)});
  if(spent.length)warns.push({code:'respec',n:spent.length});
  if(b.passives){const added=buildRoute(b,ctx.tree).seq.filter(x=>!ids.includes(x.n)).length;if(added)warns.push({code:'added',n:added})}
  return checkImport(b,ctx,warns)}
