/* Two weapon sets: format, route, plan by levels, importers, builder. Run by test_core.py after pob_tests.js (same helpers) */
const WT=FX.tree,WNEAR=new Map();for(const[x,y]of WT.edges)for(const[u,v]of[[x,y],[y,x]]){if(!WNEAR.has(u))WNEAR.set(u,[]);WNEAR.get(u).push(v)}
const WROOT=WT.starts.Ranger,WN=nodeChoices('Ranger',WT).filter(n=>!n.key).map(n=>n.id);
const wb=(...p)=>({format:1,name:'w',class:'Ranger',skills:[],passives:p.map(([to,set])=>set?{to,set}:{to})});
const WB=wb([WN[0]],[WN[3],1],[WN[6],2],[WN[9]],[WN[12],1],[WN[15],2]),WR=buildRoute(WB,WT);
const setsOf=seq=>setUse(seq.map(x=>x.s));
// every node hangs on the start, a common node or a node of its own set
const holds=seq=>{const own=[new Set([WROOT]),new Set(),new Set()];
  for(const x of seq){const s=x.s||0;if(!WNEAR.get(x.n).some(m=>own[0].has(m)||s&&own[s].has(m)))throw Error('loose node '+x.n);own[s].add(x.n)}};
// at every level the plan spends no more points than the character has
const affordable=seq=>{for(const lvl of new Set(seq.map(x=>x.lvl))){const u=setsOf(seq.filter(x=>x.lvl<=lvl)),w=wsetAt(lvl);
  if(setPoints(u)>lvl-1+w)throw Error(`level ${lvl}: ${u}`);if(lvl<=65&&Math.max(u[1],u[2])>w)throw Error(`sets at ${lvl}: ${u}`)}};

test('sets: the format takes set 1 or 2, nothing else',()=>{
  eq(validateBuild(WB),[]);eq(validateBuild(wb([WN[0],3])).length,1)});
test('sets: a build without them gets the same order and levels as before',()=>{
  for(const b of Object.values(FX.builds)){const seq=buildRoute(b,WT).seq,p=planRoute(seq);
    eq(seq.some(x=>'s' in x||'p' in x),false);eq(p.map(x=>[x.n,x.t,x.lvl]),seq.map((x,i)=>[x.n,x.t,i+2]));
    eq(planRoute(seq,{lvl:9,pts:3}).slice(0,5).map(x=>x.lvl),[9,9,9,10,11].slice(0,seq.length))}});
test('sets: the route reaches every goal, a node belongs to one set only',()=>{
  const u=setsOf(WR.seq);eq(WR.lost,[]);if(!u[1]||!u[2])throw Error('no set nodes '+u);
  eq(new Set(WR.seq.map(x=>x.n)).size,WR.seq.length);holds(WR.seq)});
test('sets: the plan keeps the way connected and within the points of every level',()=>{
  const p=planRoute(WR.seq);eq(p.length,WR.seq.length);holds(p);affordable(p);
  eq(p.every((x,i)=>!i||p[i-1].lvl<=x.lvl),true);eq(p.find(x=>x.s).lvl>=WSET_POINTS[0][0],true)});
test('sets: one point gives a node in each set',()=>{
  const seq=[{n:1},{n:2,s:1,p:1},{n:3,s:1,p:2},{n:4,s:2,p:1}];
  eq(planRoute(seq,{lvl:20,pts:3,cap:4}).map(x=>[x.n,x.lvl]),[[1,20],[2,20],[4,20],[3,20]]);
  eq(planRoute(seq.slice(3),{lvl:20,pts:0,use:[1,1,0],cap:4}).map(x=>x.lvl),[20]);
  eq(planRoute(seq.slice(2,3),{lvl:20,pts:5,use:[1,1,0],cap:1}).map(x=>x.lvl>20),[true])}); // no set points left
test('sets: more set nodes than points are kept at the end',()=>{
  const seq=Array.from({length:30},(_,i)=>({n:i+1,s:1,p:i}));eq(planRoute(seq).length,30)});
test('sets: a goal of both sets and a keystone are common',()=>{
  eq(setsOf(buildRoute(wb([WN[2],1],[WN[2],2]),WT).seq).slice(1),[0,0]);
  const k=nodeChoices('Ranger',WT).find(n=>n.key).id;eq(setsOf(buildRoute(wb([k,2]),WT).seq).slice(1),[0,0])});

const wIds=WR.seq.map(x=>x.n),wOf=k=>WR.seq.filter(x=>x.s===k).map(x=>x.n),wCheck=b=>{eq(validateBuild(b),[]);const r=buildRoute(b,WT);
  eq(r.lost,[]);eq([0,1,2].map(k=>r.seq.filter(x=>(x.s||0)===k).map(x=>x.n).sort()),[wOf(undefined),wOf(1),wOf(2)].map(l=>l.sort()));holds(r.seq);affordable(planRoute(r.seq))};
test('sets: .build keeps both, 0 is common, the third is left out',async()=>{
  const id=Object.fromEntries(Object.entries(WT.ids).map(([k,v])=>[v,k])),far=WN.find(n=>!wIds.includes(n));
  const o={name:'w',ascendancy:WT.asc.Deadeye.id,skills:[{id:gid('Snipe')}],passives:[...WR.seq.map(x=>({id:id[x.n],weapon_set:x.s||0})),{id:id[far],weapon_set:3}]};
  const r=await importAny(JSON.stringify(o),CTX);wCheck(r.build);eq([warnOf(r,'weaponset').n,warnOf(r,'added')],[1,undefined])});
test('sets: a PoB code keeps both',()=>{
  const tree=`<Spec nodes="${[...wIds].reverse().join(',')}"><WeaponSet1 nodes="${wOf(1)}"/><WeaponSet2 nodes="${wOf(2)}"/></Spec>`;
  const r=imp({skills:GR([G('Snipe')]),tree});wCheck(r.build);eq(['weaponset','added','loose','dropped','detour'].filter(c=>warnOf(r,c)),[])});
test('sets: .build stages, a node that becomes common stays',async()=>{
  const n=chain[0],f=(l,w)=>stageFile(`Lvl ${l} - x.build`,{passives:[{id:TID[n],weapon_set:w}],skills:[gid('Engage')]});
  const r=await importAny(joinBuilds([f('1-20',1),f('21-40',0)]),CTX);eq(r.build.passives.map(p=>[p.to,p.set]),[[n,undefined]])});

test('sets in the builder: a goal goes round both, I, II; the build keeps it',()=>{
  let d=toggleGoal(withSkill('Ranger','Snipe'),WN[0]);const next=()=>(d=cycleGoalSet(d,WN[0],WT),goalSet(d,WN[0]));
  eq([next(),next(),next(),next()],[1,2,0,1]);d=toggleGoal(d,WN[4]);
  const b=toBuild(d,BCTX);okBuild(b);eq(b.passives,[{to:WN[0],set:1},{to:WN[4]}]);eq(fromBuild(b,BCTX).sets,{[WN[0]]:1});
  eq(toBuild(fromBuild(b,BCTX),BCTX),b);eq(toggleGoal(d,WN[0]).sets,{});eq(setClass(d,'Witch').sets,{});
  const k=nodeChoices('Ranger',WT).find(n=>n.key).id,e=toggleGoal(d,k);eq(cycleGoalSet(e,k,WT),e)});
test('sets in the builder: the cost is common nodes plus the larger set, an old draft works',()=>{
  const d=fromBuild(WB,BCTX),c=passiveCost(d,WT),u=setsOf(WR.seq);eq([c.points,c.sets],[setPoints(u),u.slice(1)]);
  const{sets,...old}=toggleGoal(withSkill('Ranger','Snipe'),WN[0]);okBuild(toBuild(old,BCTX));eq(passiveCost(old,WT).sets,[0,0]);
  eq(goalSet(cycleGoalSet(old,WN[0],WT),WN[0]),1)});

test('.build: a notable away from the tree is named, no way to it is built',async()=>{
  const id=Object.fromEntries(Object.entries(WT.ids).map(([k,v])=>[v,k])),near=buildRoute(wb([WN[0]]),WT).seq.map(x=>x.n),far=WN.at(-1);
  const load=ns=>importAny(JSON.stringify({name:'w',ascendancy:WT.asc.Deadeye.id,skills:[{id:gid('Snipe')}],passives:ns}),CTX);
  const r=await load([...near,far].map(n=>id[n]));eq(buildRoute(r.build,WT).seq.map(x=>x.n).sort(),[...near].sort());
  eq([warnOf(r,'anoint').names,warnOf(r,'added')],[[nodeText(far,'Ranger',WT).n],undefined]);
  // one node of the way is unknown to the tree: the gap is closed as before
  const last=near.at(-1),gap=await load([...near.filter(n=>n!==near.at(-2)).map(n=>id[n]),'gone_node']);
  eq([warnOf(gap,'anoint'),buildRoute(gap.build,WT).seq.some(x=>x.n===last)],[undefined,true]);
  const only=await load([id[far]]);eq([only.error,only.build.passives],[undefined,undefined])});
