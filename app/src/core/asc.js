/* Асценданси: узлы внутри неё, их порядок и шаги-напоминания об испытаниях. Без страницы и состояния.
   Всё из data/tree.json: asc (узлы экспорта GGG), trials и asc_ru (poe2db, tools/asc_data.py) */
const treeNow=()=>typeof DB!=='undefined'&&DB.tree||null;
const ascOf=(tree,name)=>tree?.asc?.[name];
const ascName=(name,l=I18N.lang,tree=treeNow())=>l==='ru'&&tree?.asc_ru?.names?.[name]||name;
function ascNode(tree,name,id,l=I18N.lang){
  const n=ascOf(tree,name)?.nodes[id];if(!n)return;
  const ru=l==='ru'&&tree.asc_ru?.nodes?.[id];
  return{n:ru?ru[0]:n.n,d:ru&&ru.length>1?ru.slice(1):n.d,key:!!n.t}}
const ascMax=tree=>(tree?.trials||[]).reduce((s,t)=>s+t.points,0)||8;
// дорога от уже взятого до цели: чем меньше платных узлов по пути, тем лучше
function ascPath(a,near,own,to){
  const from=new Map([...own].map(n=>[n,null])),cost=new Map([...own].map(n=>[n,0])),q=[...own];
  while(q.length){const u=q.shift();
    for(const v of near.get(u)||[]){const c=cost.get(u)+(a.nodes[v]?.f?0:1);
      if(cost.has(v)&&cost.get(v)<=c)continue;cost.set(v,c);from.set(v,u);if(a.nodes[v]?.f)q.unshift(v);else q.push(v)}}
  if(!from.has(to))return null;const p=[];for(let n=to;n!=null&&!own.has(n);n=from.get(n))p.push(n);return p.reverse()}
// цели (id узлов по порядку) -> {seq: все узлы по порядку взятия, points, lost}
function ascRoute(tree,name,goals=[]){
  const a=ascOf(tree,name),seq=[],lost=[];if(!a)return{seq,points:0,lost:[...goals]};
  const near=new Map();for(const[x,y]of a.edges)for(const[u,v]of[[x,y],[y,x]]){if(!near.has(u))near.set(u,[]);near.get(u).push(v)}
  const own=new Set([a.start]);
  for(const g of goals){
    if(!a.nodes[g]){lost.push(g);continue}
    for(const t of[...a.nodes[g].r||[],g]){if(own.has(t))continue;const p=ascPath(a,near,own,t);
      if(!p){lost.push(t);continue}for(const n of p){own.add(n);seq.push(n)}}}
  return{seq,points:seq.filter(n=>!a.nodes[n].f).length,lost}}
// что можно выбрать: заметные узлы и варианты выбора, ближние раньше. add: сколько очков добавит
function ascChoices(tree,name,goals=[]){
  const a=ascOf(tree,name);if(!a)return[];
  const now=ascRoute(tree,name,goals),have=new Set(now.seq),far=id=>ascRoute(tree,name,[id]).seq.length;
  return Object.entries(a.nodes).filter(([id,n])=>(n.t||n.p)&&+id!==a.start)
    .map(([id])=>({id:+id,on:goals.includes(+id),add:have.has(+id)?0:ascRoute(tree,name,[...goals,+id]).points-now.points,far:far(+id)}))
    .sort((x,y)=>x.far-y.far||x.id-y.id)}
// добавить или убрать цель; сверх очков не берём, из вариантов одного выбора остаётся один. Та же ссылка: ничего не изменилось
function ascToggle(tree,name,goals,id){
  if(goals.includes(id))return goals.filter(g=>g!==id);
  const a=ascOf(tree,name),n=a?.nodes[id];if(!n)return goals;
  const next=[...goals.filter(g=>!n.p||a.nodes[g]?.p!==n.p),id];
  return ascRoute(tree,name,next).points>ascMax(tree)?goals:next}
// узлы по испытаниям: каждое даёт points очков, бесплатные идут вместе с предыдущим
function ascByTrial(tree,name,goals){
  const a=ascOf(tree,name),out=(tree?.trials||[]).map(()=>[]);let spent=0,i=0,room=tree?.trials?.[0]?.points||0;
  for(const n of ascRoute(tree,name,goals).seq){
    if(!a.nodes[n].f){while(i<out.length-1&&spent>=room){i++;room+=tree.trials[i].points}spent++}
    out[i]?.push(n)}
  return out}
// сколько очков асценданси уже взято по логу игры
function ascPaid(alloc,tree){
  const paid=new Set();for(const a of Object.values(tree?.asc||{}))for(const n of Object.values(a.nodes))if(!n.f)paid.add(n.g);
  return(alloc||[]).filter(x=>paid.has(x)).length}

const TRIAL_TXT={ru:{step:(a,n)=>`Асценданси ${a}: испытание ${n}`,or:' или ',take:'Узлы: '},en:{step:(a,n)=>`Ascendancy ${a}: trial ${n}`,or:' or ',take:'Nodes: '}};
// напоминания по уровням из данных. У билда с авторским шагом (ascendancy.level) он и есть первое испытание,
// а если асценданси уже расписана в заметках билда, своих шагов не добавляем
function trialSteps(b,l,tree){
  const a=b.ascendancy;if(!a||!tree?.trials?.length||(b.notes||[]).some(n=>n.kind==='ascendancy'))return[];
  const T=TRIAL_TXT[l],where=(tree.asc_ru?.trial_names||[]).map(x=>x[l]||x.en).join(T.or),nodes=ascByTrial(tree,a.id,a.nodes||[]);
  let need=0;
  return tree.trials.map((t,i)=>{need+=t.points;
    const names=(nodes[i]||[]).map(n=>ascNode(tree,a.id,n,l).n);
    return{lvl:t.level,i,t:T.step(ascName(a.id,l,tree),i+1),w:[where,names.length?T.take+names.join(', '):''].filter(Boolean).join('. '),key:'trial'+(i+1),done:{asc:need}}})
    .filter(s=>a.level?s.i>0&&s.lvl>a.level:true)}
