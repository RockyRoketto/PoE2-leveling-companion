/* Пассивки и асценданси из PoB -> цели билда. Без страницы и состояния, описание в docs/build-format.md */
// PoB не хранит порядок взятия. Идём от корня по взятым узлам: ближние цели раньше, заметные узлы раньше мелких.
// rank(n): номер этапа, на котором автор берёт узел; узлы раннего этапа идут раньше
// own0: уже взятое (общие узлы, когда раскладываем набор оружия), busy: узлы другого набора
function pobPassives(ids,tree,root,rank=()=>0,own0=new Set([root]),busy=new Set()){
  const T=tree.nodes,starts=new Set(Object.values(tree.starts)),have=new Set(ids.filter(n=>T[n]&&!starts.has(n))),near=new Map();
  for(const[x,y]of tree.edges)for(const[u,v]of[[x,y],[y,x]]){if(!near.has(u))near.set(u,[]);near.get(u).push(v)}
  const own=new Set(own0),out=[];
  const chain=(from,n)=>{const p=[];for(;n!=null&&!own.has(n);n=from.get(n))p.push(n);return p.reverse()};
  const take=(from,n)=>{if(own.has(n))return;const path=chain(from,n);path.forEach(x=>own.add(x));out.push({to:n,path})};
  // всё, до чего можно дойти от корня по узлам из ok
  const walk=ok=>{const from=new Map([[root,null]]),dist=new Map([[root,0]]),q=[root];
    for(let i=0;i<q.length;i++)for(const v of near.get(q[i])||[])if(!from.has(v)&&ok(v)){from.set(v,q[i]);dist.set(v,dist.get(q[i])+1);q.push(v)}
    const l=q.slice(1).sort((a,b)=>dist.get(a)-dist.get(b)||a-b);
    l.filter(n=>T[n][2]>0).forEach(n=>take(from,n));l.forEach(n=>take(from,n))};
  for(const r of[...new Set([...have].map(rank))].sort((a,b)=>a-b))walk(n=>own0.has(n)||have.has(n)&&rank(n)<=r);
  // заметные узлы, отрезанные от корня (дерево поменялось с патчем): ближний по числу лишних узлов, дорога по взятым бесплатна
  const reach=locked=>{const cost=new Map([...own].map(n=>[n,0])),from=new Map([...own].map(n=>[n,null])),q=[...own];
    while(q.length){const u=q.shift();if(T[u]?.[2]===2&&!own.has(u)&&!have.has(u))continue; // через чужой keystone не идём
      for(const v of near.get(u)||[]){if(starts.has(v)||busy.has(v)||!T[v]||tree.lock[v]&&!locked&&!have.has(v))continue;
        const c=cost.get(u)+(have.has(v)?0:1);if(cost.has(v)&&cost.get(v)<=c)continue;
        cost.set(v,c);from.set(v,u);if(have.has(v))q.unshift(v);else q.push(v)}}
    return{cost,from}};
  let left=[...have].filter(n=>T[n][2]>0&&!own.has(n)).sort((a,b)=>a-b),detour=0;
  while(left.length){
    let r=reach(false);if(!left.some(n=>r.cost.has(n)))r=reach(true);
    const n=left.filter(x=>r.cost.has(x)).sort((a,b)=>r.cost.get(a)-r.cost.get(b)||a-b)[0];
    if(n===undefined){left.forEach(to=>out.push({to}));detour+=left.length;break}
    if(r.cost.get(n))detour++;
    take(r.from,n);left=left.filter(x=>!own.has(x))}
  walk(n=>have.has(n)||own.has(n)); // мелкие узлы, до которых теперь можно дойти
  return{passives:out,have,loose:[...have].filter(n=>T[n][2]===0&&!own.has(n)).length,detour,dropped:ids.length-have.size-(ids.includes(root)?1:0)}}

// то же с наборами оружия. setOf: Map узел -> 1 или 2
function pobSetPassives(ids,setOf,tree,root,rank){
  const parts=orderSets(ids,setOf,tree,root,(l,own,busy)=>pobPassives(l,tree,root,rank,own,busy)),sum=k=>parts.reduce((a,p)=>a+p[k],0);
  return{passives:parts.flatMap(p=>p.passives),have:new Set(ids.filter(n=>tree.nodes[n]&&!Object.values(tree.starts).includes(n))),loose:sum('loose'),detour:sum('detour'),dropped:sum('dropped')}}

// асценданси: имя из билда, а если сайт его не знает («None»), то id из самого дерева
function pobAscName(bd,spec,tree,active){
  const byId=Object.keys(tree?.asc||{}).find(k=>tree.asc[k].id===spec?.getAttribute('ascendancyInternalId')),name=bd.getAttribute('ascendClassName');
  return byId&&(!active||!name||name==='None')?byId:name&&name!=='None'?name:undefined}
// у асценданси-замены (Abyssal Lich) PoB пишет номера узлов исходной: ищем узел на том же месте
function pobAscNodes(ids,tree,name){
  const a=ascOf(tree,name);if(!a)return[];
  const plain=g=>g.replace('AscendancyAlt','Ascendancy').replace(/_+$/,''),side=(z,n)=>z.edges.flatMap(([x,y])=>x===n?[y]:y===n?[x]:[]);
  const twin=n=>{const z=Object.values(tree.asc).find(q=>q!==a&&q.cls===a.cls&&q.start===a.start&&q.nodes[n]);if(!z)return;
    const same=m=>+Object.keys(a.nodes).find(k=>!a.nodes[k].t&&plain(a.nodes[k].g)===plain(z.nodes[m].g));
    if(!z.nodes[n].t)return same(n);
    const small=side(z,n).find(m=>m!==z.start&&!z.nodes[m].t&&same(m)&&side(z,m).includes(z.start))??side(z,n).find(m=>m!==z.start&&!z.nodes[m].t&&same(m));
    return small===undefined?undefined:side(a,same(small)).find(k=>a.nodes[k].t)};
  return[...new Set(ids.map(n=>a.nodes[n]?n:twin(n)).filter(n=>n!==undefined&&!Number.isNaN(n)))]}
