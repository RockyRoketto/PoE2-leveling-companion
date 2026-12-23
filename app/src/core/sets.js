/* Два набора оружия: узлы только одного набора. Без страницы и состояния, описание в docs/build-format.md.
   Узел набора держится на общих узлах и узлах своего набора. Одно очко даёт по узлу в каждом наборе,
   поэтому уходит «общие + больший из двух наборов» (так же считает Path of Building) */
// сколько очков наборов дают задания к уровню; они входят и в общий счёт очков
const WSET_POINTS=[[16,4],[33,8],[46,12],[54,16],[61,20],[65,24]],WSET_MAX=24,WSET_NAME=['I+II','I','II'];
const wsetAt=lvl=>WSET_POINTS.filter(x=>x[0]<=lvl).at(-1)?.[1]||0;
const hasSets=seq=>seq.some(x=>x.s);
const isKeystone=(n,tree)=>tree.nodes[n]?.[2]===2; // ключевые узлы всегда общие
// [общие, набор I, набор II]
const setUse=list=>list.reduce((u,s)=>(u[s||0]++,u),[0,0,0]);
const setPoints=u=>u[0]+Math.max(u[1],u[2]);

// порядок пути -> он же с уровнем каждого узла (lvl не выше нынешнего: можно брать сейчас).
// pts: свободные очки, use: что уже взято, cap: сколько очков наборов есть.
// Очки наборов идут в узлы набора, как только до них можно дотянуться, очки за уровни по порядку билда
function planRoute(seq,{lvl=1,pts=0,use=[0,0,0],cap=0,sets=hasSets(seq)}={}){
  if(!sets)return seq.map((x,i)=>({...x,lvl:i<pts?lvl:lvl+1+i-pts}));
  const left=[...seq],todo=new Set(seq.map(x=>x.n)),u=[...use],out=[],top=()=>Math.max(u[1],u[2]);
  let have=Math.max(cap,top());
  const open=x=>x.s&&!todo.has(x.p);
  const pick=()=>left.find(x=>open(x)&&u[x.s]<top())||(pts>0?have>top()&&left.find(open)||left.find(x=>!x.s):undefined);
  while(left.length){const x=pick();
    if(!x){lvl++;pts++;const n=Math.max(have,wsetAt(lvl));pts+=n===have?0:n-have;have=lvl>WSET_POINTS.at(-1)[0]?Infinity:n;continue} // узлов больше, чем очков: не теряем их
    if(!(x.s&&u[x.s]<top()))pts--;
    u[x.s||0]++;todo.delete(x.n);left.splice(left.indexOf(x),1);out.push({...x,lvl})}
  return out}

// импорт: сначала общие узлы, потом каждый набор от них. order(ids, own, busy) -> {passives,...} раскладывает один список.
// setOf: Map узел -> 1 или 2
function orderSets(ids,setOf,tree,root,order){
  const kind=n=>isKeystone(n,tree)?0:setOf.get(n)||0,own=new Set([root]),parts=[];
  const add=(r,to)=>r.passives.forEach(p=>[p.to,...p.path||[]].forEach(n=>to.add(n)));
  const first=order(ids.filter(n=>!kind(n)),own,new Set());parts.push(first);add(first,own);
  const busy=new Set();
  for(const set of[1,2]){const list=ids.filter(n=>kind(n)===set&&!own.has(n)&&!busy.has(n));if(!list.length)continue;
    const r=order(list,own,busy);add(r,busy);parts.push({...r,passives:r.passives.map(p=>({...p,set}))})}
  return parts}
