/* Builder tests: support compatibility, search, draft model. Run by test_core.py after core_tests.js (same helpers) */
const BG=FX.gems,CAT=gemCatalog(BG,FX.pro,FX.ru),VOC=skillVocab(BG),BCTX={cat:CAT,tree:FX.tree,lang:'ru'};
const gem=n=>BG.find(g=>g.name===n),fit=(s,k)=>supportFit(gem(s).needs,gem(k),VOC);
const fake=(type,tags='',weapons=null)=>({type,tags,weapons}),F3=(needs,sk)=>supportFit(needs,sk,VOC);

/* ---------- support compatibility ---------- */
test('support needs: postfix AND, OR, NOT over type and tags',()=>{
  const atk=fake('Attack','Melee, Strike'),sp=fake('Spell','AoE, Cold');
  eq([F3([],atk),F3(['Attack'],atk),F3(['Attack'],sp),F3(['Spell'],sp)],[SUP_YES,SUP_YES,SUP_NO,SUP_YES]);
  eq([F3(['Attack','Melee','AND'],atk),F3(['Attack','Projectile','AND'],atk),F3(['Spell','Melee','OR'],atk),F3(['Spell','Projectile','OR'],atk)],[SUP_YES,SUP_NO,SUP_YES,SUP_NO]);
  eq([F3(['Attack','Strike','AND','Melee','NOT','AND'],atk),F3(['Spell','NOT'],atk),F3(['Melee','NOT'],atk)],[SUP_NO,SUP_YES,SUP_NO]);
  eq([F3(['Area'],sp),F3(['Area'],atk)],[SUP_YES,SUP_NO])}); // Area is the AoE tag
test('support needs: a type not in the data is unknown, and it does not outvote a known answer',()=>{
  const atk=fake('Attack','Melee');
  eq([F3(['Cooldown'],atk),F3(['Cooldown','Attack','AND'],atk),F3(['Cooldown','Spell','AND'],atk),F3(['Cooldown','Attack','OR'],atk),F3(['Cooldown','Spell','OR'],atk)],
    [SUP_MAYBE,SUP_MAYBE,SUP_NO,SUP_YES,SUP_MAYBE])});
test('support needs: leftover items read as OR, broken input does not throw',()=>{
  const sp=fake('Spell','Projectile');eq(F3(['Projectile','ProjectileNumber'],sp),SUP_YES);eq(F3(['Attack','Melee'],sp),SUP_NO);
  eq(F3(['AND'],sp),SUP_MAYBE);eq(F3(['OR','NOT'],sp),SUP_MAYBE)});
test('support needs: weapon types come from the weapons field, Hit from the skill type',()=>{
  eq([F3(['Bow'],fake('Attack','','Bow')),F3(['Bow'],fake('Attack','','Spear')),F3(['CrossbowSkill'],fake('Attack','','Crossbow'))],[SUP_YES,SUP_NO,SUP_YES]);
  eq([F3(['Hit'],fake('Attack')),F3(['Hit'],fake('Spell')),F3(['Hit'],fake('Buff')),F3(['Hit'],fake('Blocking'))],[SUP_YES,SUP_YES,SUP_NO,SUP_MAYBE]);
  eq(F3(['Attack'],fake('Buff','Attack')),SUP_NO)}); // a buff tagged Attack is not an attack
test('support needs on real gems',()=>{
  eq([fit('Rapid Attacks I','Leap Slam'),fit('Rapid Attacks I','Ice Nova')],[SUP_YES,SUP_NO]);
  eq([fit('Fire Attunement','Ice Nova'),fit('Fire Attunement','Leap Slam'),fit('Fire Attunement','Herald of Ice')],[SUP_YES,SUP_YES,SUP_NO]);
  eq([fit('Efficiency I','Ice Nova'),fit('Magnified Area I','Ice Nova'),fit('Unleash','Leap Slam')],[SUP_YES,SUP_YES,SUP_NO])});
test('support lists: sure ones first, unsure only on request, every support fits something',()=>{
  const yes=supportChoices(CAT,'Ice Nova','',false),all=supportChoices(CAT,'Ice Nova','',true);
  eq(yes.every(x=>x[1]===SUP_YES),true);if(!(all.length>yes.length&&yes.length>50))throw Error(yes.length+' of '+all.length);
  const none=CAT.supports.filter(s=>!CAT.skills.some(k=>supportFit(s.needs,k,CAT.vocab)>0));if(none.length>5)throw Error('no skill for '+none.map(s=>s.en))});

/* ---------- search ---------- */
const SI=searchIndex([{en:'Ice Shot',ru:'Ледяной выстрел'},{en:'Ice Nova',ru:'Ледяная нова'},{en:'Spark',ru:'Искра'},{en:'Nova Projectiles',ru:''},{en:'Fire Nova',ru:''}],g=>[g.ru,g.en]);
const S1=(q,n=1)=>searchFind(SI,q,n).map(g=>g.en);
test('search: English and Russian names, any case',()=>{eq(S1('ice shot'),['Ice Shot']);eq(S1('ЛЕДЯНОЙ ВЫ'),['Ice Shot']);eq(S1('искра'),['Spark']);eq(S1('нова'),['Ice Nova']);eq(S1('nova',3),['Nova Projectiles','Ice Nova','Fire Nova'])});
test('search: wrong keyboard layout',()=>{eq(S1(srSwap('ice shot',SR_TO_RU)),['Ice Shot']);eq(S1(srSwap('искра',SR_TO_EN)),['Spark']);eq(S1(srSwap('ледяная',SR_TO_EN)),['Ice Nova'])});
test('search: one typo, not two',()=>{eq(S1('spakr'),['Spark']);eq(S1('sprak'),['Spark']);eq(S1('iceshot'.replace('s','z')),[]);eq(S1('искпа'),['Spark']);eq(S1('spxxk'),[])});
test('search: whole name, then name start, then word start, then part of a word',()=>{
  const I=searchIndex([{en:'Ice Burst'},{en:'Burst'},{en:'Bursting Ice'},{en:'Ice Bursts'},{en:'Cold Burstfire'},{en:'Thunder'}],g=>[g.en]);
  eq(searchFind(I,'burst').map(g=>g.en),['Burst','Bursting Ice','Ice Burst','Ice Bursts','Cold Burstfire'])});
test('search: tags rank below names, every word of the query must match',()=>{
  const I=searchIndex([{en:'Frost Wall',t:'Cold'},{en:'Cold Snap',t:''},{en:'Wall of Fire',t:'Fire'}],g=>[g.en],g=>[g.t]);
  eq(searchFind(I,'cold').map(g=>g.en),['Cold Snap','Frost Wall']);eq(searchFind(I,'wall fire').map(g=>g.en),['Wall of Fire']);eq(searchFind(I,'   ').length,3)});
test('search finds real gems by Russian name and by English name',()=>{const g=CAT.skills.find(x=>x.ru);
  eq(searchFind(CAT.sIndex,g.ru,1)[0],g);eq(searchFind(CAT.sIndex,g.en,1)[0],g);eq(searchFind(CAT.sIndex,'zzzzqq').length,0)});

/* ---------- draft ---------- */
const sk=n=>CAT.by(n),withSkill=(cls,...ns)=>ns.reduce((d,n)=>addSkill(d,sk(n)),setClass(newDraft(),cls));
const core=d=>({...d,ui:0,base:0});
const okBuild=b=>eq(validateBuild(b,{weights:IMPORT_WEIGHTS()}),[]);
test('draft: a class alone and a class with one skill give valid builds',()=>{
  okBuild(toBuild(setClass(newDraft(),'Monk'),BCTX));const b=toBuild(withSkill('Monk','Tempest Flurry'),BCTX);okBuild(b);
  eq([b.class,b.skills.map(s=>s.id),b.skills[0].main],['Monk',['Tempest Flurry'],true]);eq(b.name.en.includes('Tempest Flurry'),true)});
test('draft: a full draft is valid and the route has no lost goals',()=>{
  let d=withSkill('Ranger','Escape Shot','Lightning Arrow');d=setAsc(d,'Pathfinder');d=putSupport(d,'Ice Bite I',0,0);
  const g=nodeChoices('Ranger',FX.tree);d=toggleGoal(toggleGoal(d,g[0].id),g[5].id);d=setWeapon(setWeights(d,'ranged'),'bow');d=setName(d,'Мой лучник');
  const b=toBuild(d,BCTX);okBuild(b);eq(buildRoute(b,FX.tree).lost,[]);
  eq([b.ascendancy,b.weapon,b.weights,b.passives.length,loc(b.name,'ru')],[{id:'Pathfinder'},{class:'bow'},'ranged',2,'Мой лучник']);
  eq(passiveCost(d,FX.tree).points,buildRoute(b,FX.tree).seq.length)});
test('draft: from build and back loses nothing, in both directions',()=>{
  for(const[id,b]of Object.entries(FX.builds)){const d=fromBuild(b,BCTX);eq(toBuild(d,BCTX),b,id);
    eq(core(fromBuild(toBuild(d,BCTX),BCTX)),core(d),id)}});
test('draft: editing keeps what the builder does not know',()=>{
  const b=clone(PF);let d=fromBuild(b,BCTX);d=setLevel(d,1,40);const e=toBuild(d,BCTX);
  eq([e.notes,e.source,e.skills[1].why,e.skills[0].why,e.ascendancy,e.weapon],[b.notes,b.source,b.skills[1].why,b.skills[0].why,b.ascendancy,b.weapon]);
  eq(e.skills[1].level,40);
  const gone=toBuild(removeSkill(fromBuild(b,BCTX),0),BCTX);okBuild(gone);eq(gone.skills.some(s=>s.id===b.skills[0].id),false)});
test('draft: removing a skill cleans every reference to it',()=>{
  const b=clone(PF),id=b.skills.find(s=>!s.main).id;b.skills[0].until=id;b.notes.push({level:5,kind:'gem',skills:[id,b.skills[0].id]},{level:6,kind:'gem',skills:[id]},{level:7,kind:'note',title:'x',skills:[id]});
  const d=fromBuild(b,BCTX),e=toBuild(removeSkill(d,d.skills.findIndex(s=>s.id===id)),BCTX);okBuild(e);
  eq(JSON.stringify(e).includes(id),false);eq(e.notes.length,b.notes.length-1)});
test('draft: the main skill is a flag, it survives reorder and removal',()=>{
  let d=withSkill('Witch','Contagion','Spark','Ice Nova');eq(d.skills.map(s=>!!s.main),[true,false,false]);
  d=setMain(d,2);eq(toBuild(d,BCTX).skills.filter(s=>s.main).map(s=>s.id),['Ice Nova']);
  d=moveSkill(d,2,0);eq(d.skills[0].id,'Ice Nova');d=removeSkill(d,0);eq([d.skills.length,d.skills[0].main],[2,true]);
  eq(toBuild(removeSkill(removeSkill(d,0),0),BCTX).skills,[])});
test('draft: auto levels follow the PoB import rule',()=>{
  const b=pobToBuild(POB.xml,CTX).build;if(!b.skills.length)throw Error('no skills');
  for(const s of b.skills){const a=autoLevel(CAT.by(s.id));eq([s.id,a.level,a.source],[s.id,s.level,s.source])}
  eq(autoLevel(null),{level:1})});

/* ---------- sockets ---------- */
const ringDraft=()=>withSkill('Ranger','Lightning Arrow'),SU=['Ice Bite I','Fire Attunement','Rapid Attacks I','Pierce I','Chain I','Fork'];
test('sockets: five positional slots, any order, gaps dropped only in the build',()=>{
  let d=ringDraft();eq(d.skills[0].sup,[null,null,null,null,null]);
  d=selectSocket(d,3);d=putSupport(d,SU[0]);eq(d.skills[0].sup,[null,null,null,SU[0],null]);
  eq(toBuild(d,BCTX).skills[0].supports,[SU[0]]);
  d=selectSocket(d,0);d=putSupport(d,SU[1]);eq(d.skills[0].sup.slice(0,4),[SU[1],null,null,SU[0]]);
  eq(toBuild(d,BCTX).skills[0].supports,[SU[1],SU[0]]);okBuild(toBuild(d,BCTX))});
test('sockets: after filling, the selection moves to the next empty socket',()=>{
  let d=selectSocket(ringDraft(),3);d=putSupport(d,SU[0]);eq(d.ui.sock,4);d=putSupport(d,SU[1]);eq(d.ui.sock,0);
  d=putSupport(d,SU[2]);eq(d.ui.sock,1);d=putSupport(putSupport(d,SU[3]),SU[4]);eq(d.skills[0].sup,[SU[2],SU[3],SU[4],SU[0],SU[1]]);
  eq(d.ui.sock,2)}); // all full: the selection stays on the last filled one
test('sockets: a filled socket can be picked and replaced, the same support clears it, a duplicate is refused',()=>{
  let d=ringDraft();d=putSupport(d,SU[0]);d=putSupport(d,SU[1]);d=selectSocket(d,0);eq(d.ui.sock,0);
  const dup=putSupport(d,SU[1]);eq(dup,d);                       // already in socket 1
  d=putSupport(d,SU[2]);eq(d.skills[0].sup.slice(0,2),[SU[2],SU[1]]); // replaced, not inserted
  eq(d.ui.sock,2);d=selectSocket(d,1);d=putSupport(d,SU[1]);eq(d.skills[0].sup.slice(0,2),[SU[2],null]);eq(d.ui.sock,1);
  d=clearSupport(d,0);eq([d.skills[0].sup[0],d.ui.sock],[null,0])});
test('sockets: the sockets of another skill are independent, bad input is ignored',()=>{
  let d=withSkill('Ranger','Lightning Arrow','Escape Shot');eq(d.ui.cur,1);d=putSupport(d,SU[0],0,0);eq(d.skills[1].sup.includes(SU[0]),false);
  eq([selectSocket(d,9),selectSocket(d,-1),putSupport(d,SU[1],7)],[d,d,d]);
  d=fillSupports(withSkill('Ranger','Lightning Arrow'),SU);eq(d.skills[0].sup,SU.slice(0,5))});

/* ---------- passives, classes, copy, quick input ---------- */
test('passives: the cost is the route, goals are toggled and reordered',()=>{
  const g=nodeChoices('Witch',FX.tree);let d=setClass(newDraft(),'Witch');d=toggleGoal(toggleGoal(toggleGoal(d,g[0].id),g[1].id),g[2].id);
  eq(d.goals,[g[0].id,g[1].id,g[2].id]);d=moveGoal(d,2,0);eq(d.goals[0],g[2].id);d=toggleGoal(d,g[2].id);eq(d.goals.length,2);
  const c=passiveCost(d,FX.tree);eq([c.lost,c.level],[[],c.points+1]);eq(passiveCost(newDraft(),FX.tree),{points:0,sets:[0,0],lost:[],level:0})});
test('classes: only those with ascendancies, node lists are sorted by distance',()=>{
  for(const c of BUILD_CLASSES()){if(!ASC_OF[c]?.length)throw Error(c);const n=nodeChoices(c,FX.tree);if(n.length<50)throw Error(c+' '+n.length);
    eq(n.every((x,i)=>!i||n[i-1].steps<=x.steps),true)}
  eq(BUILD_CLASSES().includes('Marauder'),false)});
test('copy for another character: new identity, class change drops the tree',()=>{
  const b=clone(PF);b.id='u1';const d=fromBuild(b,BCTX),c=copyDraft(d,{name:'Другой',cls:'Huntress'});
  const e=toBuild(c,BCTX);okBuild(e);eq([e.id,e.source,e.class,e.passives,e.ascendancy,e.weapon,loc(e.name,'ru')],[undefined,undefined,'Huntress',undefined,undefined,undefined,'Другой']);
  eq(e.skills.length,b.skills.length);eq(toBuild(copyDraft(d,{name:'Копия'}),BCTX).passives,b.passives)});
test('quick input: names in either language, unknown ones come with a hint',()=>{
  const r=quickParse('Ice Nova, '+(CAT.by('Spark').ru||'Spark')+'\nspakr; zzzzq, Ice Nova',CAT.skills,CAT.sIndex);
  eq(r.found.map(g=>g.en),['Ice Nova','Spark']);eq(r.unknown.map(u=>[u.text,u.hint?.en]),[['spakr','Spark'],['zzzzq',undefined]])});
test('class names: Russian from the existing glossary, English otherwise',()=>eq([className('Ranger','ru'),className('Ranger','en'),className('Huntress','ru')],['Охотница','Ranger','Копейщица']));
