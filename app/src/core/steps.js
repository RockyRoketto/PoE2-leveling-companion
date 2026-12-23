/* Генератор шагов: билд -> список по уровням. Без страницы и состояния */
const STEP_TXT={ru:{and:' и ',sup:['Саппорт','Саппорты'],asc:'Асценданси: '},en:{and:' and ',sup:['Support','Supports'],asc:'Ascendancy: '}};
const joinAnd=(a,l)=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+STEP_TXT[l].and+a[a.length-1];
const sentence=(...p)=>p.filter(Boolean).reduce((a,x)=>a?a+(/[.!?]$/.test(a)?' ':'. ')+x:x,'');
// шаг: lvl, kind, t что сделать, w зачем, skills, k ключ отметки, icon, done условие
function buildSteps(b,l=I18N.lang,tree=treeNow()){
  const T=STEP_TXT[l],notes=b.notes||[],told=new Set(notes.flatMap(n=>n.kind==='gem'&&n.skills||[])),out=[];
  const add=(lvl,kind,t,w,x={})=>out.push({lvl,kind,t,w,skills:[],...x,k:`s|${lvl}|${x.key??t}`});
  const a=b.ascendancy;if(a?.level)add(a.level,'ascendancy',loc(a.title,l)||T.asc+ascName(a.id,l,tree),loc(a.why,l),{key:keyText(a.title)||a.id,icon:a.icon,done:tree?.trials?.length?{asc:tree.trials[0].points}:undefined});
  for(const x of trialSteps(b,l,tree))add(x.lvl,'ascendancy',x.t,x.w,{key:x.key,done:x.done});
  for(const s of b.skills){if(s.step===false||told.has(s.id))continue;const u=s.stages?.[0]?.supports||s.supports||[];
    add(s.level,'gem',s.id,sentence(loc(s.why,l),u.length?`${T.sup[+(u.length>1)]} ${joinAnd(u,l)}`:''),{skills:[s.id]})}
  for(const s of b.skills){if(s.step===false||told.has(s.id))continue; // смена саппортов по уровням
    (s.stages||[]).forEach((x,i)=>{if(i&&x.supports.length)add(x.level,'supports',s.id,`${T.sup[+(x.supports.length>1)]} ${joinAnd(x.supports,l)}`,{skills:[s.id],key:'sup:'+s.id})})}
  for(const n of notes)add(n.level,n.kind,loc(n.title,l)||joinAnd(n.skills,l),loc(n.why,l),{skills:n.skills||[],key:keyText(n.title)||n.skills.join('+'),icon:n.icon,done:n.done});
  return out.map(({key,...s},i)=>[s,i]).sort((x,y)=>x[0].lvl-y[0].lvl||x[1]-y[1]).map(x=>x[0])}

/* ---------- шаги текстом: «уровень: тег: что сделать | зачем» ---------- */
// метки видов шагов: пишем на языке интерфейса, читаем и русские, и английские
const KIND_LIST=['gem','supports','gear','resist','ascendancy','quest','passives'];
const kindTag=k=>k==='note'?'':tHas('kindtag.'+k)?tt('kindtag.'+k):'';
const tagKind=g=>KIND_LIST.find(k=>I18N.langs.some(l=>I18N.d[l]['kindtag.'+k]===g));
const SPLIT=/^(.{4,60}?)(?:\s—\s|\.\s|:\s)(.+)$/; // строка без «|»: первая фраза и есть дело
const stepsToText=S=>S.map(s=>`${s.lvl}: ${kindTag(s.kind)?kindTag(s.kind)+': ':''}${s.t}${s.w?' | '+s.w:SPLIT.test(s.t)?' |':''}`).join('\n');
const parseLines=txt=>txt.split('\n').map(l=>l.match(/^\s*(\d+)\s*[:–-]\s*(?:(\p{L}+)\s*:\s*)?(.+)$/iu)).filter(Boolean).map(m=>{
  let t=m[3],w='';const p=t.match(/^(.*?)\s+\|(?:\s+(.*))?$/);if(p)[,t,w]=p;else{const c=t.match(SPLIT);if(c)[,t,w]=c}
  const tag=(m[2]||'').toLowerCase(),kind=tagKind(tag)||'note';
  return{lvl:Math.max(1,Math.min(100,+m[1])),kind,t:tag&&kind==='note'?tag+': '+t:t,w:w||''}});
// правленый текст заменяет шаги, остальное (умения, пассивки, оружие) берётся из билда
function textToBuild(txt,base){
  const was=buildSteps(base),{level,title,why,...asc}=base.ascendancy||{};
  const notes=parseLines(txt).map(s=>{const o=was.find(x=>x.kind===s.kind&&x.t===s.t),n={level:s.lvl,kind:s.kind,title:{[I18N.lang]:s.t}};
    if(s.w)n.why={[I18N.lang]:s.w};
    const sk=s.kind==='gem'?base.skills.map(x=>x.id).filter(x=>s.t.includes(x)):[];if(sk.length)n.skills=sk;
    if(o?.icon)n.icon=o.icon;
    const d=o?.done||(s.kind==='resist'?{resist:true}:s.kind==='gear'&&/сапоги|boots/i.test(s.t)?{slot:'Boots',stat:'ms'}:null);if(d)n.done=d;
    return n});
  return{...base,...(base.ascendancy?{ascendancy:asc}:{}),skills:base.skills.map(s=>({...s,step:false})),notes}}

/* ---------- порядок пассивок ---------- */
// старт зависит от класса; у незнакомого класса его нет
const treeRoot=(cls,tree)=>Object.hasOwn(tree.starts,cls)?tree.starts[cls]:undefined;
// цель без пути: кратчайшая дорога от уже взятого. По пути не берём keystone, чужие старты и закрытые узлы;
// закрытые только если иначе не дойти, то есть сама цель за ними
// busy: узлы другого набора оружия, через них не пройти
const pathTo=(to,own,near,tree,busy)=>findPath(to,own,near,tree,false,busy)||findPath(to,own,near,tree,true,busy);
function findPath(to,own,near,tree,locked,busy=new Set()){
  const starts=new Set(Object.values(tree.starts));if(starts.has(to)||busy.has(to))return null;
  const from=new Map([...own].map(n=>[n,null])),q=[...own];
  for(let i=0;i<q.length;i++){const u=q[i];if(u===to)break;
    for(const v of near.get(u)||[])if(!from.has(v)&&!busy.has(v)&&(v===to||tree.nodes[v]?.[2]!==2&&!starts.has(v)&&(locked||!tree.lock[v]))){from.set(v,u);q.push(v)}}
  if(!from.has(to))return null;const p=[];for(let n=to;n!=null&&!own.has(n);n=from.get(n))p.push(n);return p.reverse()}
// -> {seq:[{n узел, t цель}], lost:[цели, до которых не дойти]}
// у узла одного набора оружия ещё s набор и p узел, на котором он держится. Общие идут первыми: порядок по уровням даёт planRoute
function buildRoute(b,tree){
  const root=treeRoot(b.class,tree),near=new Map(),seq=[],lost=[],starts=new Set(Object.values(tree.starts));
  if(root===undefined)return{seq,lost:(b.passives||[]).map(g=>g.to)};
  const all=new Set([root]),mine=[all];
  for(const[x,y]of tree.edges)for(const[u,v]of[[x,y],[y,x]]){if(!near.has(u))near.set(u,[]);near.get(u).push(v)}
  const goals=b.passives||[],setOf=g=>!g.set||isKeystone(g.to,tree)||goals.some(x=>x.to===g.to&&x.set!==g.set)?0:g.set; // цель в обоих наборах общая
  for(const s of[0,1,2])for(const g of goals){if(setOf(g)!==s)continue;
    const own=mine[s]||=new Set(all),busy=s===2&&mine[1]?new Set([...mine[1]].filter(n=>!all.has(n))):undefined;if(own.has(g.to))continue;
    const ok=g.path?.filter(n=>!own.has(n)),have=new Set(own),fits=ok?.every(n=>{const r=tree.nodes[n]&&!starts.has(n)&&!busy?.has(n)&&!(s&&isKeystone(n,tree))&&(near.get(n)||[]).some(m=>have.has(m));have.add(n);return r});
    const p=fits?ok:tree.nodes[g.to]?pathTo(g.to,own,near,tree,busy):null; // дерево поменялось: ищем дорогу заново
    if(!p){lost.push(g.to);continue}
    for(const n of p){const x={n,t:g.to};if(s){x.s=s;x.p=near.get(n).find(m=>own.has(m))}own.add(n);seq.push(x)}}
  return{seq,lost}}
