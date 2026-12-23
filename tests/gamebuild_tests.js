/* The .build importer on a small invented file. Run by test_core.py after asc_tests.js (same helpers) */
const gid=n=>FX.gems.find(g=>g.name===n).game,TID=Object.fromEntries(Object.entries(AT.ids).map(([k,v])=>[v,k]));
// три мелких/заметных узла подряд от старта Дуэлянта
function chainFrom(cls,n){const seen=new Set(Object.values(AT.starts)),out=[];let cur=AT.starts[cls];
  while(out.length<n){const nx=AT.edges.flatMap(([x,y])=>x===cur?[y]:y===cur?[x]:[]).find(v=>!seen.has(v)&&!AT.lock[v]&&TID[v]&&AT.nodes[v][2]!==2);
    seen.add(nx);out.push(nx);cur=nx}
  return out}
const chain=chainFrom('Duelist',5),kg=Object.values(AT.asc.Knight.nodes).filter(n=>n.t).slice(0,2).map(n=>n.g);
const skill=(n,iv,sup=[])=>({id:gid(n),level_interval:iv,support_skills:sup.map(x=>({id:gid(x),level_interval:iv}))});
const SAMPLE={name:'<b>{<m>{Invented}} test',ascendancy:'Duelist2',
  passives:[...chain.map((n,i)=>({id:TID[n],level_interval:i===4?[1,7]:[8,100],additional_text:'x'})),...kg.map(id=>({id,level_interval:[22,100]})),{id:'no_such_node',level_interval:[1,100]}],
  skills:[skill('Engage',[1,9],['Arcane Surge']),skill('Frost Bomb',[1,9]),skill('Engage',[10,100],['Rage III']),{id:'Metadata/Items/Gems/SkillGemNoSuch',level_interval:[1,9]}],
  inventory_slots:[{inventory_id:'Helm1',level_interval:[1,100],unique_name:'Invented Hat',additional_text:'<rgb(1, 2, 3)>{<b>{<m>{Rusty Greathelm}}}\r\n\r\n<b>{<m>{Stat Priority}}\r\n-----\r\n<s>{1. # to maximum Life\r\n2. # to Strength}'}]};
const gameRes=()=>importAny(JSON.stringify(SAMPLE),CTX);

test('.build is told apart from our own JSON and from other objects',()=>{
  eq([isGameBuild(SAMPLE),isGameBuild(PF),isGameBuild({name:'x'})],[true,false,false])});
test('.build: class, skills with stages, dropped skills, passives in order, ascendancy, gear',async()=>{
  const r=await gameRes();eq(r.error,undefined);const b=r.build;
  eq([b.name,b.class,b.ascendancy.id,b.ascendancy.nodes.length],['Invented test','Duelist','Knight',2]);
  eq(b.skills.map(s=>[s.id,s.level,s.drop,s.main]),[['Engage',1,undefined,true],['Frost Bomb',1,10,undefined]]);
  eq([b.skills[0].supports,b.skills[0].stages.map(x=>x.level),supAt(b.skills[0],5),supAt(b.skills[0],50)],[['Rage III'],[1,10],['Arcane Surge'],['Rage III']]);
  eq(buildRoute(b,AT).seq.map(x=>x.n),chain.slice(0,4));
  eq(b.gear,[{slot:'Helmet',level:1,unique:'Invented Hat',base:'Rusty Greathelm',stats:['# to maximum Life','# to Strength']}]);
  eq(r.warns.map(w=>[w.code,w.names||w.n]),[['gameids',['SkillGemNoSuch']],['nodeids',['no_such_node']],['respec',1]]);
  const st=buildSteps(b,'en',AT);eq(st.filter(s=>s.kind==='supports').map(s=>[s.lvl,s.w]),[[10,'Support Rage III']]);
  eq(st.find(s=>s.t==='Engage'&&s.kind==='gem').w,'Support Arcane Surge');eq(validateBuild(JSON.parse(JSON.stringify(b))),[])});
test('.build: without ascendancy the class comes from the nodes next to a start, or the import says so',async()=>{
  const o={...SAMPLE,ascendancy:undefined,passives:[]},r=await importAny(JSON.stringify(o),CTX);eq(r.error,'noclass')});
test('.build: nothing recognised is an error, not an empty build',async()=>{
  eq((await importAny(JSON.stringify({...SAMPLE,skills:[]}),CTX)).error,'noskills')});
test('.build: a gem whose PoB name has a place for a monster name is recognised',async()=>{
  const g=FX.gems.find(x=>x.name.includes('{0}')),r=await importAny(JSON.stringify({...SAMPLE,skills:[{id:g.game,level_interval:[1,100]}]}),CTX);
  eq([r.build.skills[0].id,r.warns.some(w=>w.code==='unknowngems')],[g.name.replace(/:\s*\{0\}/,''),false])});
test('.build variants: plain strings, a single level number, no levels at all, weapon sets, quest rewards',async()=>{
  const one=async o=>importAny(JSON.stringify({name:'v',ascendancy:'Duelist2',...o}),CTX);
  const a=(await one({passives:[TID[chain[0]],{id:TID[chain[1]],weapon_set:2},'QuestFlagRewardPassiveX'],
    skills:[{id:gid('Engage'),support_skills:[gid('Arcane Surge'),{id:gid('Rage III'),level_interval:20}]}]}));
  eq(a.warns.map(w=>w.code),['levels']);eq(a.build.passives.map(p=>[p.to,p.set]),[[chain[0],undefined],[chain[1],2]]);
  eq([a.build.skills[0].stages.at(-1),supAt(a.build.skills[0],19)],[{level:20,supports:['Arcane Surge','Rage III']},['Arcane Surge']]);
  const g=FX.gems.find(x=>!x.support&&x.tier===5&&x.game),b=await one({skills:[g.game]});
  eq([b.warns.map(w=>w.code),b.build.skills[0].level,b.build.skills[0].level>1],[['levels'],GEM_REQ[5],true])});
const stageFile=(name,o)=>({name,text:JSON.stringify({name,ascendancy:'Duelist2',...o})});
const STAGES=[stageFile('Endgame - x.build',{skills:[gid('Rage III')]}),
  stageFile('Lvl 23-46 - x.build',{passives:[TID[chain[0]],TID[chain[2]],TID[chain[1]]],skills:[{id:gid('Engage'),support_skills:[gid('Rage III')]}]}),
  stageFile('Lvl 1-23 - x.build',{passives:[TID[chain[0]],TID[chain[3]]],skills:[{id:gid('Engage'),support_skills:[gid('Arcane Surge')]},gid('Frost Bomb')]}),
  stageFile('My character.build',{})];
test('.build stages: merged by the levels in the file names, endgame and empty files left out',async()=>{
  const r=await importAny(joinBuilds(STAGES),CTX),b=r.build;
  eq([b.name,b.skills.map(s=>[s.id,s.level,s.drop]),b.skills[0].stages.map(x=>x.level)],['x.build',[['Engage',1,undefined],['Frost Bomb',1,23]],[1,23]]);
  eq(b.passives.flatMap(p=>p.path||[p.to]),[chain[0],chain[1],chain[2]]);
  eq(r.warns.map(w=>[w.code,w.n,w.names]),[['stagefiles',2,['Endgame - x','My character']],['respec',1,undefined]])});
test('.build zip: entries are read, other files are ignored',async()=>{
  const enc=new TextEncoder(),le=(n,size)=>Array.from({length:size},(_,i)=>n>>>8*i&255),files=[['dir/a.build','{"a":1}'],['note.txt','x']];
  const body=[],dir=[];
  for(const[n,t]of files){const name=enc.encode(n),data=enc.encode(t),at=body.length;
    body.push(...le(0x04034b50,4),...le(0,14),...le(data.length,4),...le(data.length,4),...le(name.length,2),0,0,...name,...data);
    dir.push(...le(0x02014b50,4),...le(0,16),...le(data.length,4),...le(data.length,4),...le(name.length,2),...le(0,12),...le(at,4),...name)}
  const zip=new Uint8Array([...body,...dir,...le(0x06054b50,4),0,0,0,0,...le(2,2),...le(2,2),...le(dir.length,4),...le(body.length,4),0,0]);
  eq(await unzipBuilds(zip),[{name:'a.build',text:'{"a":1}'}])});
