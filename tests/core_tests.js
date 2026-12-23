/* Core tests, run in a headless browser by test_core.py. FX holds builds, data and fixtures */
const RESULT=[],PENDING=[];
// тест может вернуть промис: страница дожидается всех перед выводом
const test=(name,fn)=>{const done=e=>RESULT.push([name,e?String(e&&e.message||e):'']);
  try{const r=fn();if(r&&r.then)PENDING.push(r.then(()=>done(),done));else done()}catch(e){done(e)}};
const eq=(a,b,m='')=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw Error(`${m} got ${x?.slice(0,400)} want ${y?.slice(0,400)}`)};
const PF=FX.builds['pathfinder-explosive-concoction'],LICH=FX.builds['lich-contagion'];
const clone=x=>JSON.parse(JSON.stringify(x));
const flat=S=>S.map(s=>[s.lvl,s.kind,s.t,s.w].join(' # ')).sort();

const START=new Set(Object.values(FX.tree.starts)),CLASSES=Object.keys(FX.tree.starts),NEAR=new Map();
for(const[x,y]of FX.tree.edges)for(const[u,v]of[[x,y],[y,x]]){if(!NEAR.has(u))NEAR.set(u,[]);NEAR.get(u).push(v)}
// каждый узел касается уже взятого, чужих стартов на пути нет
const connected=(b,r)=>{const own=new Set([FX.tree.starts[b.class]]);
  for(const{n}of r.seq){if(START.has(n))throw Error('start on the way '+n);if(!NEAR.get(n).some(m=>own.has(m)))throw Error('gap at '+n);own.add(n)}};

for(const[id,b]of Object.entries(FX.builds)){
  test(id+' is valid',()=>eq(validateBuild(b,{weights:Object.keys(ARCH_WEIGHTS)}),[]));
  test(id+' route is complete and connected',()=>{const r=buildRoute(b,FX.tree);eq(r.lost,[]);
    connected(b,r)});
  test(id+' text round trip keeps the steps',()=>{const S=buildSteps(b),t=textToBuild(stepsToText(S),b);eq(validateBuild(t),[]);
    eq(flat(buildSteps(t)),flat(S));eq(buildSteps(t).map(s=>[s.skills,s.done,s.icon]),S.map(s=>[s.skills,s.done,s.icon]))});
  test(id+' step keys are unique and language independent',()=>{const k=buildSteps(b).map(s=>s.k);eq(new Set(k).size,k.length);eq(buildSteps(b,'en').map(s=>s.k),k)})}
test('pathfinder gives the same steps as the old guide, in order',()=>eq(buildSteps(PF).map(s=>[s.lvl,s.kind,s.t,s.w]),parseLines(FX.pathfinder).map(s=>[s.lvl,s.kind,s.t,s.w])));
test('lich gives the same steps as the old guide',()=>eq(flat(buildSteps(LICH)),flat(parseLines(FX.lich))));
test('old default texts are recognised',()=>eq([textHash(FX.pathfinder),textHash(FX.lich)],[2689444032,824473453]));
test('pathfinder route is the old one',()=>eq(buildRoute(PF,FX.tree).seq.map(x=>x.n),FX.tree.route.flatMap(r=>r[2])));
test('a goal without a path gets the shortest one',()=>{const b={class:'Ranger',passives:[{to:PF.passives[0].to}]},r=buildRoute(b,FX.tree);eq(r.lost,[]);
  if(r.seq.length>PF.passives[0].path.length)throw Error('longer than the guide: '+r.seq.length);eq(r.seq.at(-1).n,b.passives[0].to)});
test('a broken path is rebuilt, an unknown goal is reported',()=>{const to=PF.passives[0].to,r=buildRoute({class:'Ranger',passives:[{to,path:[1,to]},{to:999999}]},FX.tree);
  eq(r.seq.at(-1).n,to);eq(r.seq.some(x=>x.n===1),false);eq(r.lost,[999999])});
test('edited text replaces steps only',()=>{const t=textToBuild('5: гем: Snipe | текст\n7: шмот: Сапоги\n9: просто строка',PF),S=buildSteps(t);
  eq(S.map(s=>[s.lvl,s.kind,s.t,s.skills]),[[5,'gem','Snipe',['Snipe']],[7,'gear','Сапоги',[]],[9,'note','просто строка',[]]]);
  eq(S[1].done,{slot:'Boots',stat:'ms'});eq(t.passives,PF.passives);eq(t.weapon,PF.weapon)});
test('minimal build works',()=>{const b={format:1,name:'x',class:'Monk',skills:[{id:'A',level:3,supports:['B','C']}]};eq(validateBuild(b),[]);
  eq(buildSteps(b).map(s=>[s.lvl,s.t,s.w]),[[3,'A','Саппорты B и C']]);eq(buildRoute(b,FX.tree),{seq:[],lost:[]})});
const bad=(name,fn,at)=>test('rejects '+name,()=>{const b=clone(PF);fn(b);const e=validateBuild(b,{weights:Object.keys(ARCH_WEIGHTS)});if(!e.some(x=>x.startsWith(at)))throw Error('errors: '+JSON.stringify(e))});
bad('another format version',b=>b.format=2,'format');
bad('no skills',b=>delete b.skills,'skills');
bad('a level out of range',b=>b.skills[0].level=0,'skills[0].level');
bad('a duplicate skill',b=>b.skills[1].id=b.skills[0].id,'skills[1]');
bad('an unknown replacement',b=>b.skills[0].until='Nope','skills[0].until');
bad('a note about a missing skill',b=>b.notes[3].skills=['Nope'],'notes[3].skills');
bad('an unknown note kind',b=>b.notes[0].kind='x','notes[0].kind');
bad('a path that misses its target',b=>b.passives[0].path.pop(),'passives[0].path');
bad('markup in an icon name',b=>b.notes[0].icon='"><img>','notes[0].icon');
bad('unknown weights',b=>b.weights='x','weights');
bad('a null skill',b=>b.skills[0]=null,'skills[0]');
test('garbage does not throw',()=>{for(const x of[null,1,'x',[],{},{format:1},{format:1,skills:{},notes:5,passives:[null],ascendancy:null,weapon:null}])if(!validateBuild(x).length)throw Error('accepted '+JSON.stringify(x))});

/* ---------- importers: FX.pob is made by test_core.py from the pathfinder build ---------- */
const CTX={gems:FX.gems,tree:FX.tree},POB=FX.pob;
const names=b=>b.skills.map(s=>s.id);
test('pob code decodes to the xml',async()=>eq(await pobDecode(POB.code),POB.xml));
test('pob code survives padding and line breaks',async()=>{const c=POB.code.replace(/=+$/,'');eq(await pobDecode(c.replace(/(.{40})/g,'$1\n')),POB.xml)});
test('pob import gives a valid build',()=>{const r=pobToBuild(POB.xml,CTX);eq(r.error,undefined);eq(validateBuild(r.build,{weights:IMPORT_WEIGHTS()}),[]);
  eq([r.build.class,r.build.ascendancy],['Ranger',{id:'Pathfinder'}])});
test('pob import keeps skills, links and the main button',()=>{const b=pobToBuild(POB.xml,CTX).build;
  eq(names(b),names(PF));eq(b.skills.filter(s=>s.main).map(s=>s.id),['Escape Shot']);
  eq(b.skills.map(s=>s.supports||[]),PF.skills.map(s=>POB.linked[s.id]||[]));eq(b.weights,'ranged')});
test('pob import takes the main group from the file',()=>{const b=pobToBuild(POB.xml.replace('mainSocketGroup="1"','mainSocketGroup="2"'),CTX).build;
  eq(b.skills.filter(s=>s.main).map(s=>s.id),[PF.skills[1].id])});
test('pob import gives a complete connected route over the same nodes',()=>{const b=pobToBuild(POB.xml,CTX).build,r=buildRoute(b,FX.tree);
  eq(r.lost,[]);eq(r.seq.map(x=>x.n).sort((x,y)=>x-y),POB.route);
  connected(b,r)});
test('pob import is the same for any node order',()=>{const q=n=>POB.xml.replace(/nodes="[^"]*"/,`nodes="${n}"`),a=POB.nodes.slice().reverse().join(',');
  eq(pobToBuild(q(a),CTX).build.passives,pobToBuild(POB.xml,CTX).build.passives)});
test('pob import reports what it guessed or lost',()=>{const r=pobToBuild(POB.xml,CTX);
  eq(r.warns.map(w=>w.code),['levels','granted','dropped']);eq(r.warns.find(w=>w.code==='dropped').n,1)});
test('pob import without a tree still gives skills',()=>{const r=pobToBuild(POB.xml.replace(/nodes="[^"]*"/,'nodes=""'),CTX);
  eq(r.build.passives,undefined);eq(r.warns.some(w=>w.code==='nopassives'),true)});
test('pob import names gems that are not in the data',()=>{const r=pobToBuild(POB.xml.replace(POB.snipe,'<Gem nameSpec="Nope" skillId="NopePlayer" gemId="Metadata/X" level="1" enabled="true"/>'),CTX);
  eq(r.warns.find(w=>w.code==='unknowngems').names,['Nope'])});
for(const[name,xml,want]of[['an old PoB file','<PathOfBuilding><Build className="Ranger"/></PathOfBuilding>','poe1'],['broken xml','<a><b></a>','xml'],
  ['an unknown root','<x/>','xml'],['a build without skills','<PathOfBuilding2><Build className="Monk"/></PathOfBuilding2>','noskills']])
  test('pob import rejects '+name,()=>eq(pobToBuild(xml,CTX).error,want));
test('importAny reads only pobb.in links, through the helper',async()=>{
  const calls=[],ok=async u=>{calls.push(u);return{code:POB.code,url:'https://pobb.in/aUN3tW89p-c6',title:'t'}};
  const r=await importAny('https://pobb.in/aUN3tW89p-c6',{...CTX,fetchLink:ok});
  eq(r.build.class,'Ranger');eq(r.build.source,{site:'pobb.in',url:'https://pobb.in/aUN3tW89p-c6'});eq(validateBuild(r.build),[]);eq(calls.length,1);
  for(const u of['https://pobb.in/aUN3tW89p-c6/raw','http://pobb.in/aUN3tW89p-c6','https://pobb.in.evil.com/aUN3tW89p-c6','https://example.com/x','https://pobb.in/api/x'])eq((await importAny(u,{...CTX,fetchLink:ok})).error,'link',u);
  eq(calls.length,1);
  eq((await importAny('https://pobb.in/aUN3tW89p-c6',{...CTX,fetchLink:async()=>({error:'refused'})})).error,'link.refused');
  eq((await importAny('https://pobb.in/aUN3tW89p-c6',{...CTX,fetchLink:async()=>({code:'AAAAAAAA'})})).error,'decode')});
test('importAny recognises code, xml, json and junk',async()=>{
  eq((await importAny(POB.code,CTX)).build.class,'Ranger');eq((await importAny('  '+POB.xml,CTX)).build.class,'Ranger');
  eq((await importAny(JSON.stringify(PF),CTX)).build.name,PF.name);
  for(const[t,e]of[['','empty'],['  ','empty'],['https://pobb.in/abc','link'],['https://mobalytics.gg/poe-2/builds/x','link'],['AAAAAAAA','decode'],['not a code!','noclass'],['{oops','json'],['{"format":1}','invalid']])eq((await importAny(t,CTX)).error,e,t)});
test('json import takes a fenced file with a BOM and reports lost goals',()=>{
  const b=clone(PF);b.passives.push({to:999999});const r=importJson('\uFEFF```json\n'+JSON.stringify(b)+'\n```',CTX);
  eq(r.build.name,PF.name);eq(r.warns,[{code:'lost',n:1}])});
test('json import reports the reasons',()=>{const b=clone(PF);b.skills[0].level=0;const r=importJson(JSON.stringify(b),CTX);
  eq(r.error,'invalid');eq(r.errors.some(x=>x.startsWith('skills[0].level')),true)});
test('bundled builds import without warnings',()=>{for(const b of Object.values(FX.builds))eq(importJson(JSON.stringify(b),CTX).warns,[])});

/* ---------- importer branches, one small PoB file each ---------- */
const dg=n=>FX.gems.find(g=>g.name===n);
const G=(n,on=true)=>`<Gem nameSpec="${n}" skillId="${dg(n).effect}" gemId="x" enabled="${on}"/>`;
const GR=(gems,a='enabled="true"')=>`<Skill ${a}>${gems.join('')}</Skill>`;
const DOC=o=>`<PathOfBuilding2><Build className="${o.cls||'Ranger'}" ascendClassName="None" mainSocketGroup="${o.main||1}"/><Skills activeSkillSet="${o.set||1}">${o.skills||''}</Skills><Tree activeSpec="${o.spec||1}">${o.tree||''}</Tree></PathOfBuilding2>`;
const imp=o=>pobToBuild(DOC(o),CTX),spec=n=>`<Spec nodes="${n.join(',')}"/>`;
const mains=r=>r.build.skills.filter(s=>s.main).map(s=>s.id),codes=r=>r.warns.map(w=>w.code);
test('pob skill levels follow the gem tier',()=>{const r=imp({skills:[GR([G('Escape Shot')]),GR([G('Snipe')]),GR([G('Ice Shot')]),GR([G('Elemental Weakness')]),GR([G('Explosive Concoction')])]});
  eq(r.build.skills.map(s=>[s.level,s.source?.gem]),[[1,1],[6,3],[14,5],[22,7],[1,undefined]])});
test('pob supports go to the first active gem of a group only',()=>{const r=imp({skills:GR([G('Escape Shot'),G('Snipe'),G('Ice Bite I'),G('Cold Attunement'),G('Ice Bite I')])});
  eq(r.build.skills.map(s=>[s.id,s.supports]),[['Escape Shot',['Ice Bite I','Cold Attunement']],['Snipe',undefined]])});
test('pob skips disabled groups and gems',()=>{const r=imp({skills:GR([G('Snipe')],'enabled="false"')+GR([G('Escape Shot'),G('Ice Shot',false),G('Ice Bite I',false)])});
  eq(r.build.skills.map(s=>[s.id,s.supports]),[['Escape Shot',undefined]])});
test('pob main skill follows mainSocketGroup and mainActiveSkill',()=>{const sk=GR([G('Escape Shot'),G('Snipe')],'enabled="true" mainActiveSkill="2"')+GR([G('Ice Shot')]);
  eq(mains(imp({skills:sk,main:1})),['Snipe']);eq(mains(imp({skills:sk,main:2})),['Ice Shot'])});
test('pob main falls back to the first skill when its group is off',()=>{
  eq(mains(imp({skills:GR([G('Snipe')],'enabled="false"')+GR([G('Ice Shot')]),main:1})),['Ice Shot'])});
test('pob reads the active skill set',()=>{const sk=`<SkillSet id="1">${GR([G('Snipe')])}</SkillSet><SkillSet id="2">${GR([G('Ice Shot')])}</SkillSet>`;
  eq(names(imp({skills:sk,set:2}).build),['Ice Shot']);eq(names(imp({skills:sk,set:1}).build),['Snipe'])});
test('pob reads the active tree spec',()=>{const a=PF.passives[0].path,b=[a[0]],t=spec(a)+spec(b),sk=GR([G('Snipe')]);
  eq(imp({skills:sk,tree:t,spec:1}).build.passives.at(-1).to,a.at(-1));eq(imp({skills:sk,tree:t,spec:2}).build.passives,[{to:a[0],path:[a[0]]}])});
test('pob weapon attacks and item skills are not gems to learn',()=>{
  const r=imp({skills:GR([G('Bow Shot')],'enabled="true" source="Default Attack"')+GR([G('Escape Shot')]),main:2});
  eq(names(r.build),['Escape Shot']);eq(mains(r),['Escape Shot']);eq(r.warns.find(w=>w.code==='granted').n,1)});
test('pob same skill in two groups is one skill',()=>{const r=imp({skills:GR([G('Snipe'),G('Ice Bite I')])+GR([G('Snipe'),G('Cold Attunement')])});
  eq(r.build.skills.map(s=>[s.id,s.supports]),[['Snipe',['Ice Bite I']]])});
test('pob passives of an unknown class are not made up',()=>{const r=imp({cls:'Nobody',skills:GR([G('Snipe')]),tree:spec(PF.passives[0].path)});
  eq(r.build.passives,undefined);eq(codes(r).includes('treeclass'),true);eq(codes(r).includes('nopassives'),false);eq(names(r.build),['Snipe'])});
test('pob notable cut off from the root is reported with the nodes added',()=>{const to=PF.passives[0].to,r=imp({skills:GR([G('Snipe')]),tree:spec([to])});
  eq(r.build.passives.map(p=>[p.to,p.path.at(-1)]),[[to,to]]);eq(r.warns.find(w=>w.code==='detour').n,1);
  eq(r.warns.find(w=>w.code==='added').n,buildRoute(r.build,FX.tree).seq.length-1)});
test('pob small node cut off from the root is loose',()=>{const n=PF.passives[0].path[1];eq(FX.tree.nodes[n][2],0);
  const r=imp({skills:GR([G('Snipe')]),tree:spec([n])});eq(codes(r),['levels','nopassives','loose']);eq(r.build.passives,undefined)});
test('pob complete route has nothing added',()=>eq(pobToBuild(POB.xml,CTX).warns.some(w=>w.code==='added'),false));

/* ---------- the tree of every class ---------- */
const T=FX.tree,num=o=>Object.keys(o).map(Number);
test('every playable class has a start',()=>{for(const c of['Warrior','Ranger','Huntress','Mercenary','Witch','Sorceress','Monk','Druid','Duelist','Shadow'])if(!T.nodes[treeRoot(c,T)])throw Error(c);
  eq([treeRoot('Nobody',T),treeRoot('constructor',T)],[undefined,undefined])});
// дальние заметные узлы со всех сторон дерева: маршрут к ним идёт мимо чужих стартов
const FAR=num(T.nodes).filter(n=>T.nodes[n][2]===1&&!T.lock[n]).sort((a,b)=>a-b).filter((n,i)=>i%90===0);
for(const c of CLASSES){
  test(c+' reaches notables all over the tree',()=>{const b={class:c,passives:FAR.map(to=>({to}))},r=buildRoute(b,T);eq(r.lost,[]);connected(b,r);
    eq(r.seq.filter(x=>T.lock[x.n]),[]);eq(new Set(r.seq.map(x=>x.n)).size,r.seq.length)});
  test(c+' pob import keeps the allocated nodes',()=>{const took=buildRoute({class:c,passives:FAR.slice(0,3).map(to=>({to}))},T).seq.map(x=>x.n);
    const r=imp({cls:c,skills:GR([G('Snipe')]),tree:spec([T.starts[c],...took].sort((a,b)=>a-b))}),way=buildRoute(r.build,T);
    eq(codes(r),['levels']);connected(r.build,way);eq(way.seq.map(x=>x.n).sort((a,b)=>a-b),took.slice().sort((a,b)=>a-b))})}
test('locked nodes are taken only when the goal is behind them',()=>{const n=num(T.lock).find(x=>T.lock[x]==='Druid'&&NEAR.get(x).every(m=>T.lock[m]));
  const b={class:'Druid',passives:[{to:n}]},r=buildRoute(b,T);eq(r.lost,[]);connected(b,r)});
test('another start is never a goal',()=>eq(buildRoute({class:'Witch',passives:[{to:T.starts.Ranger}]},T),{seq:[],lost:[T.starts.Ranger]}));
test('every node has a text for every class',()=>{for(const c of CLASSES)for(const n of num(T.nodes)){const i=nodeText(n,c,T);if(!i?.n||i.d.some(d=>/[[\]|]|^Копейщица/.test(d)))throw Error(c+' '+n+' '+JSON.stringify(i))}});
test('a node can differ by class',()=>{const n=PF.passives[0].path[0];eq(nodeText(n,'Ranger',T).d,['10% увеличение урона снарядов']);eq(nodeText(n,'Huntress',T).d,['10% увеличение урона от атак'])});
test('lines the calculators read are in russian',()=>{const n=num(T.en).find(n=>!T.info[n]&&!T.same[n]&&T.en[n][1]==='+10 to Strength');if(n)eq(nodeText(n,'Warrior',T).d[0],'+10 к силе');
  eq(lineRu('12% increased Attack Damage'),'12% увеличение урона от атак');eq(lineRu('12% increased Attack Damage while moving'),'12% increased Attack Damage while moving')});

// plain ascii, so the dump survives any code page

/* ---------- i18n ---------- */
const withLang=(l,fn)=>{const was=I18N.lang;I18N.lang=l;try{return fn()}finally{I18N.lang=was}};
test('tt picks plural forms by language',()=>{
  eq([1,2,5,21,11].map(n=>withLang('ru',()=>tt('pro.hit',{n}))),['удар','удара','ударов','удар','ударов']);
  eq([1,2,5].map(n=>withLang('en',()=>tt('pro.hit',{n}))),['hit','hits','hits'])});
test('tt fills placeholders and falls back to en, ru, then the key',()=>{
  eq(withLang('en',()=>tt('lvl',{n:7})),'Level 7');eq(withLang('ru',()=>tt('lvl',{n:7})),'7 уровень');
  const k='test.only.ru';I18N.d.ru[k]='только ru';try{eq(withLang('en',()=>tt(k)),'только ru')}finally{delete I18N.d.ru[k]}
  eq(tt('no.such.key'),'no.such.key');eq(withLang('en',()=>tHas('no.such.key')),false)});
test('both dictionaries have the same keys',()=>eq(Object.keys(I18N.d.ru).sort(),Object.keys(I18N.d.en).sort()));
test('step text uses the interface language and reads both tag languages',()=>{
  const S=buildSteps(PF),en=withLang('en',()=>stepsToText(S)),ru=stepsToText(S);
  if(!/^\d+: gem: /m.test(en))throw Error('en tags missing: '+en.slice(0,120));
  eq(withLang('en',()=>flat(parseLines(ru))),flat(parseLines(ru)));
  eq(flat(parseLines(en)),flat(withLang('en',()=>parseLines(en))));
  eq(parseLines(en).map(s=>s.kind),parseLines(ru).map(s=>s.kind))});
test('english steps use english support wording',()=>{
  const s=buildSteps(PF,'en').find(x=>/Supports?\b/.test(x.w));if(!s)throw Error('no Support wording')});

/* ---------- guide text import ---------- */
const GUIDE_EN=`# Pathfinder leveling
Remember to have fun!
Level 1
- Escape Shot with Ice Bite I, main skill until the end of act 1
- Get boots with movement speed
Lvl 6: Snipe (supports Elemental Armament I)
At level 15 take the Pathfinder ascendancy, Trial of Chaos
Passives: ${Object.values(FX.tree.en).find((v,i)=>FX.tree.nodes[Object.keys(FX.tree.en)[i]][2]===1)[0]}
Cold resistance to 75% at level 20`;
test('guide: the old lich guide text becomes a valid build',async()=>{const r=await importAny(FX.lich,CTX);eq(r.error,undefined);
  eq(validateBuild(r.build,{weights:IMPORT_WEIGHTS()}),[]);eq([r.build.class,r.build.ascendancy.id],['Witch','Lich']);
  for(const n of['Unearth','Contagion','Volcano','Entangle','Essence Drain','Bonestorm'])eq(names(r.build).includes(n),true,n);
  eq(r.build.skills.find(s=>s.id==='Contagion').level,2);eq(r.build.skills.find(s=>s.id==='Contagion').supports.includes('Unleash'),true);
  eq(buildSteps(r.build).length>8,true)});
test('guide: the old pathfinder guide text gives its skills, levels and supports',async()=>{const r=await importAny('Ranger\n'+FX.pathfinder,CTX);eq(r.error,undefined);
  const s=r.build.skills.find(x=>x.id==='Escape Shot');eq([s.level,s.supports],[1,['Ice Bite I']]);eq(r.build.class,'Ranger');
  eq(r.build.notes.some(n=>n.kind==='gear'&&n.level===3),true)});
test('guide: english text with levels, ascendancy, passives, resists and junk',async()=>{const r=await importAny(GUIDE_EN,CTX);eq(r.error,undefined);
  const b=r.build;eq([b.class,b.ascendancy.id,b.ascendancy.level],['Ranger','Pathfinder',15]);eq(b.name,{en:'Pathfinder leveling'});
  eq(b.skills.find(s=>s.id==='Snipe').level,6);eq(b.skills.find(s=>s.id==='Snipe').supports,['Elemental Armament I']);
  eq(b.skills.find(s=>s.id==='Escape Shot').main,true);eq(b.passives.length,1);eq(buildRoute(b,FX.tree).lost,[]);
  eq(b.notes.find(n=>n.kind==='resist').level,20);eq(b.notes.find(n=>n.kind==='gear').done,{slot:'Boots',stat:'ms'});
  eq(r.warns.find(w=>w.code==='unparsed').names,['Remember to have fun!'])});
test('guide: a gem without a level gets the level of its tier and a warning',async()=>{const r=await importAny('Ranger\nUse Escape Shot early',CTX);
  eq(r.build.skills[0].level,Math.max(1,GEM_REQ[dg('Escape Shot').tier]));eq(r.warns.find(w=>w.code==='levels').n,1)});
test('guide: a pob code inside the text is the base, the guide gives levels and steps',async()=>{
  const r=await importAny('My guide\n'+POB.code+'\nLvl 9: Snipe\n12: boots with movement speed',CTX);eq(r.error,undefined);
  eq(r.build.skills.find(s=>s.id==='Snipe').level,9);eq(r.build.passives.length>0,true);eq(r.build.notes.length,1);eq(r.build.class,'Ranger')});
test('guide: no class, no skills and a lone link are reported',async()=>{
  eq((await importAny('Level 3: Escape Shot',CTX)).error,'noclass');eq((await importAny('Ranger guide, have fun and good luck',CTX)).error,'noskills');
  eq((await importAny('https://example.com/guide',CTX)).error,'link')});
test('guide: a link line next to the text is ignored',async()=>eq((await importAny('https://example.com/x\nRanger\n1: Escape Shot',CTX)).error,undefined));
test('guides: add replaces the same id, rename trims and keeps others, remove picks a neighbour',()=>{
  const a={id:'ua',name:'A'},b={id:'ub',name:'B'};
  eq(guidesAdd([a,b],{id:'ua',name:'A2'}).map(x=>x.name),['B','A2']);
  eq(guidesRename([a,b],'ub','  Моя   Рейнджер ').map(x=>x.name),['A','Моя Рейнджер']);
  eq(guidesRename([a,b],'ub','   '),[a,b]);eq(guideName('x'.repeat(100)).length,GUIDE_NAME_MAX);
  eq(guidesRemove([a,b],'ua'),[b]);eq(guidesAfterRemove([a,b],'ua'),'ua');eq(guidesAfterRemove([b],'ua'),'ub');eq(guidesAfterRemove([],'ua'),'')});
test('guides: a renamed guide is still a valid build and shows its new name',async()=>{
  const r=await importAny('Ranger\nLevel 3: Escape Shot',CTX);const b=r.build;b.id=guideId(b);
  const l=guidesRename([b],b.id,'Рейнджер Вася');eq(validateBuild(l[0]),[]);eq(loc(l[0].name,'en'),'Рейнджер Вася')});
test('guides: a backup restores every guide, replaces the same id and skips broken ones',()=>{
  const a={...clone(LICH),id:'ua'},b={...clone(PF),id:'ub'},ok=x=>!validateBuild(x).length;
  const r=guidesRestore([{...a,name:'old'}],guidesBackup([a,{...b,user:1}]),ok);eq([r.n,r.bad],[2,0]);eq(r.list,[a,b]);
  const bad=JSON.parse(guidesBackup([a,b]));bad.guides[0].skills=1;bad.guides.push(null,{...b,id:'<x>'});
  const q=guidesRestore([],JSON.stringify(bad),ok);eq([q.n,q.bad],[1,3]);
  for(const t of['','{}','[]','{"kind":"x"}',JSON.stringify(a)])eq(guidesRestore([a],t,ok).error,'backup')});
test('chars: every character gets back its progress, guide and step edits',()=>{
  const S={build:'ua',seen:['G1_1'],got:{},done:{x:true},gear:{},have:{Snipe:true},gl:{},sup:{},ptOff:1,pr:[1,2,3,4],lvl:9,zone:'x'};
  const rec=clone(charSave(S,'1: gem: X'));eq([rec.lvl,rec.zone],[9,undefined]);
  const r=charLoad(rec,['ua','ub']);eq(r.guide,{id:'ua',custom:'1: gem: X'});eq([r.state.done,r.state.pr,r.state.ptOff],[{x:true},[1,2,3,4],1]);eq('build'in r.state,false);
  eq(charLoad(rec,['ub']).guide,null);eq(charLoad(null,['ua']),{state:charBlank(),guide:null});
  eq(charLoad({seen:['G1_2']},['ua']),{state:{...charBlank(),seen:['G1_2']},guide:null})});
test('guides: a backup carries character progress; an old file without it still reads',()=>{
  const rec={...charBlank(),lvl:12,have:{Snipe:true},build:'ua',custom:null},ok=()=>true;
  const r=guidesRestore([],guidesBackup([],{Hero:rec}),ok);eq(r.chars,{Hero:{...rec,alloc:undefined}});
  const old=JSON.stringify({kind:'poe-leveling-companion/guides',version:1,guides:[{id:'ua'}]});
  eq([guidesRestore([],old,ok).n,guidesRestore([],old,ok).chars],[1,{}])});
test('chars: a restored record keeps only known fields of the right type',()=>{
  const c=charClean({lvl:'9',cls:'Ranger',seen:['G1_1',5],gear:{Body:{name:'A',stats:{life:5,'<b>':1,es:'<img>'}},x:1},pr:['7'],evil:1,build:3});
  eq(c,{seen:['G1_1'],gear:{Body:{name:'A',stats:{life:5}}},pr:[7,0,0,0],cls:'Ranger',custom:null});
  eq(charClean([]),null);eq([charNameOk('Hero'),charNameOk(''),charNameOk('__proto__')],[true,false,false])});
test('chars: the list joins saved and logged characters, hides a deleted one until it levels',()=>{
  const records={A:{lvl:5,build:'ua'},B:{lvl:9,cls:'Witch'}},live=[{name:'C',level:3,cls:'Monk'},{name:'B',level:10}];
  const l=charList(records,live,{name:'D',lvl:2,seen:['z']},{A:5,C:2});
  eq(l.map(c=>[c.name,c.lvl,c.cls,c.current]),[['D',2,'',true],['B',10,'Witch',false],['C',3,'Monk',false]]);
  eq(charAct(['a','b','?'],{a:{a:3},b:{a:2}}),3);eq(charAct([],{}),0)});
test('chars: guide owners list the current character by its open guide',()=>
  eq(guideOwners({A:{build:'ua'},B:{build:'ub'},C:{}},{name:'B',build:'ua'}),{ua:['B','A']}));
