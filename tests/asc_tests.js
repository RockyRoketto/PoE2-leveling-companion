/* Duelist, Shadow, swords, daggers and ascendancy. Run by test_core.py after builder_tests.js (same helpers) */
const AT=FX.tree,lvls=s=>s.filter(x=>x.kind==='ascendancy').map(x=>x.lvl);
const byName=(asc,n)=>+Object.entries(AT.asc[asc].nodes).find(([,v])=>v.n===n)[0];

test('every ascendancy of a playable class is in the tree data, and the other way round',()=>{
  eq(Object.values(ASC_OF).flat().sort(),Object.keys(AT.asc).sort());
  for(const[c,list]of Object.entries(ASC_OF))for(const a of list)eq(AT.asc[a].cls,c,a)});
test('Russian class names come from the same data as the glossary of names',()=>{
  for(const c of Object.keys(ASC_OF))eq(GUIDE_CLASS_RU[c],AT.asc_ru.names[c].toLowerCase(),c);
  eq([ascName('Knight','ru',AT),ascName('Knight','en',AT)],['Рыцарь','Knight'])});
test('guide text: Russian names of the new classes, a word that only contains one is not it',()=>{
  const cls=t=>guideClass(t,CTX).cls;
  eq([cls('гайд за дуэлянта'),cls('моя тень'),cls('копейщица'),cls('охотница'),cls('рейнджер'),cls('степень и оттень')],['Duelist','Shadow','Huntress','Ranger','Ranger',undefined])});
test('swords and daggers: new classes are offered their skills',()=>{
  const fits=(c,n)=>skillFitsClass(CAT.by(n),c);
  eq([fits('Duelist','Engage'),fits('Shadow','Ethereal Knives'),fits('Duelist','Ethereal Knives'),fits('Shadow','Engage'),fits('Ranger','Engage')],[true,true,false,false,false]);
  for(const c of['Duelist','Shadow']){const d=setWeapon(addSkill(setClass(newDraft(),c),CAT.by(c==='Duelist'?'Engage':'Ethereal Knives')),c==='Duelist'?'sword':'dagger');
    okBuild(toBuild(d,BCTX));if(nodeChoices(c,AT).length<50)throw Error(c)}});
test('trial reminders: one step per trial, at the levels from the data',()=>{
  const b={format:1,name:'x',class:'Duelist',ascendancy:{id:'Knight'},skills:[{id:'Engage',level:1}]};
  eq(AT.trials.map(t=>t.level),[22,38,60,80]);const s=buildSteps(b,'ru',AT);
  eq(lvls(s),[22,38,60,80]);eq(s.filter(x=>x.kind==='ascendancy').map(x=>x.done.asc),[2,4,6,8]);
  eq(s.find(x=>x.lvl===22).t,'Асценданси Рыцарь: испытание 1');eq(lvls(buildSteps({...b,ascendancy:undefined},'ru',AT)),[]);
  eq(new Set(s.map(x=>x.k)).size,s.length)});
test('trial reminders: an authored step is the first trial, notes about the ascendancy replace them all',()=>{
  eq(lvls(buildSteps(PF,'ru',AT)).slice(0,4),[22,38,60,80]);
  const b={...PF,notes:[...PF.notes||[],{level:30,kind:'ascendancy',title:'x'}]};eq(lvls(buildSteps(b,'ru',AT)),[22,30]);
  const t=textToBuild(stepsToText(buildSteps({...PF,ascendancy:{id:'Pathfinder'}},'ru',AT)),{...PF,ascendancy:{id:'Pathfinder'}});
  eq(validateBuild(t),[])});
test('ascendancy nodes: the path is taken, two points per trial, not more than the trials give',()=>{
  const d=AT.asc.Knight,ids=ascChoices(AT,'Knight').map(c=>c.id);if(ids.length<5)throw Error(ids.length);
  let goals=[];for(const id of ids)goals=ascToggle(AT,'Knight',goals,id);
  const r=ascRoute(AT,'Knight',goals);if(!goals.length||r.points>8)throw Error(r.points);
  const near=new Set([d.start]);for(const n of r.seq){if(!d.edges.some(([x,y])=>x===n&&near.has(y)||y===n&&near.has(x)))throw Error('gap '+n);near.add(n)}
  const by=ascByTrial(AT,'Knight',goals);eq(by.flat(),r.seq);eq(by.every(l=>l.filter(n=>!d.nodes[n].f).length<=2),true);
  eq(ascToggle(AT,'Knight',goals,goals[0]).includes(goals[0]),false)});
test('ascendancy nodes: every notable of every ascendancy is reachable, one option of a choice at a time',()=>{
  for(const a of Object.keys(AT.asc))eq(ascRoute(AT,a,ascChoices(AT,a).map(c=>c.id)).lost,[],a);
  const o=Object.entries(AT.asc['Master at Arms'].nodes).filter(([,v])=>v.p).map(([k])=>+k);
  eq(ascToggle(AT,'Master at Arms',ascToggle(AT,'Master at Arms',[],o[0]),o[1]),[o[1]])});
test('ascendancy nodes go to the build, the trial step names them, and the draft keeps them',()=>{
  const id=ascChoices(AT,'Assassin')[0].id;let d=setAsc(addSkill(setClass(newDraft(),'Shadow'),CAT.by('Ethereal Knives')),'Assassin');
  d=toggleAscNode(d,id,AT);const b=toBuild(d,BCTX);okBuild(b);eq(b.ascendancy,{id:'Assassin',nodes:[id]});
  eq(fromBuild(b,BCTX).nodes,[id]);
  const names=ascRoute(AT,'Assassin',[id]).seq.map(n=>ascNode(AT,'Assassin',n,'ru').n),w=buildSteps(b,'ru',AT).find(x=>x.lvl===22).w;
  eq(w.includes(names[0]),true);eq(setAsc(d,'Infiltrator').nodes,[]);
  eq(validateBuild({...b,ascendancy:{id:'Assassin',nodes:['x']}}).length,1)});
test('taken ascendancy points come from the game log, free nodes do not count',()=>{
  const n=Object.values(AT.asc['Master at Arms'].nodes),paid=n.find(x=>!x.f),free=n.find(x=>x.f);
  eq(ascPaid([paid.g,free.g,'elemental27'],AT),1);eq(ascPaid(null,AT),0)});
test('pob import keeps ascendancy nodes',()=>{
  const id=byName('Pathfinder',AT.asc.Pathfinder.nodes[ascChoices(AT,'Pathfinder')[0].id].n);
  const x=POB.xml.replace(/nodes="/,'nodes="'+id+','),b=pobToBuild(x,CTX).build;eq(b.ascendancy.nodes,[id]);okBuild(b)});

test('tracker: skills missing from skills.json get their icon and Russian name from pro.json',()=>{
  const P={gems:FX.pro,ru:FX.ru},r=trackerGems({'Snipe':{ru:'x',i:'y'}},P);
  eq(r.skills.Snipe,{ru:'x',i:'y'});eq([!!r.skills.Engage.i,r.skills.Engage.ru,r.ru.Engage],[true,CAT.by('Engage').ru,CAT.by('Engage').ru]);
  const lost=CAT.skills.filter(g=>!r.skills[g.en]?.i);eq(lost.map(g=>g.en),[])});
test('tracker: names of the build gems are translated in step texts, unknown ones stay English',()=>{
  const t=gemText(['Engage','Ice Bite I','Elemental Conflux'],{Engage:'Наступление','Ice Bite I':'Ледяной укус I',Spark:'Искра'},{Snipe:'Прицельный выстрел'});
  eq(t('Engage. Саппорт Ice Bite I'),'Наступление. Саппорт Ледяной укус I');eq(t('Elemental Conflux, Spark, Engaged'),'Elemental Conflux, Spark, Engaged');
  eq(t('Snipe'),'Прицельный выстрел')});
