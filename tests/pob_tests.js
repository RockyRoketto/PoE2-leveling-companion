/* PoB import cases found on real builds, repeated on small invented files. Run by test_core.py after core_tests.js (same helpers) */
const SET=(id,title,skills)=>`<SkillSet id="${id}" title="${title}">${skills}</SkillSet>`;
const TREE=(nodes,a='')=>`<Spec nodes="${nodes.join(',')}" ${a}/>`;
const one=(b,id)=>b.skills.find(s=>s.id===id),warnOf=(r,c)=>r.warns.find(w=>w.code===c);
const rawGem=(name,effect,game)=>`<Gem nameSpec="${name}" skillId="${effect}" gemId="${game}" enabled="true"/>`;

test('pob stage titles: levels are read, words without a level are not',()=>{
  const at=t=>{const x=stageSpan(t);return x&&[x.from,x.till]};
  eq(['1. Levels 1 to 5','Act 2 (Lv. 15-28)','Level 52+ Trap','lvl63','Nivel 15-28','Level 53 to early maps'].map(at),[[1,5],[15,28],[52,0],[63,0],[15,28],[53,0]]);
  eq(['Act 2','Endgame','Early Game (ate level 46)','until level 30','Level 0','Level 300',''].map(at),Array(7).fill(null))});
const STAGED=set=>imp({set,skills:SET(1,'Levels 1 to 5',GR([G('Escape Shot'),G('Ice Bite I')])+GR([G('Snipe')]))
  +SET(2,'^4Levels 6 to 20',GR([G('Escape Shot'),G('Cold Attunement')])+GR([G('Ice Shot')]))
  +SET(3,'Level 21+ A',GR([G('Ice Shot'),G('Ice Bite I')]))+SET(4,'Level 21+ B',GR([G('Snipe')]))+SET(5,'Shopping list',GR([G('Bow Shot')]))});
test('pob skill sets with levels in the titles become stages',()=>{const r=STAGED(3),b=r.build;eq(validateBuild(b),[]);
  eq(b.skills.map(s=>[s.id,s.level,s.drop]),[['Escape Shot',1,21],['Snipe',1,6],['Ice Shot',14,undefined]]);
  eq([supAt(one(b,'Escape Shot'),5),supAt(one(b,'Escape Shot'),6),supAt(one(b,'Ice Shot'),14),supAt(one(b,'Ice Shot'),21)],[['Ice Bite I'],['Cold Attunement'],[],['Ice Bite I']]);
  eq([mains(r),codes(r).includes('levels'),warnOf(r,'setsleft').names],[['Ice Shot'],false,['Level 21+ B','Shopping list']])});
test('pob: of two variants of a stage the active one is used',()=>eq(mains(STAGED(4)),['Snipe']));
test('pob: an active set without a level goes after the campaign',()=>{const b=STAGED(5).build;
  eq([one(b,'Bow Shot').level,one(b,'Bow Shot').main,one(b,'Ice Shot').drop],[65,true,65])});
test('pob: sets without levels are not guessed, only named',()=>{
  const r=imp({set:2,skills:SET(1,'Act 1',GR([G('Snipe')]))+SET(2,'Act 2',GR([G('Ice Shot')]))});
  eq([names(r.build),codes(r).includes('levels'),warnOf(r,'setsleft').names],[['Ice Shot'],true,['Act 1']])});

test('pob trees with levels: earlier nodes first, the last campaign tree is the goal',()=>{
  const p=PF.passives[0].path,q=[...p].reverse(),sk=SET(1,'Level 1-9',GR([G('Snipe')]))+SET(2,'Level 10-20',GR([G('Snipe')]))+SET(3,'Maps',GR([G('Snipe')]));
  const tree=TREE(p.slice(0,1),'title="Level 1-9"')+TREE(q,'title="Level 10-20"')+TREE([p[0]],'title="Maps"');
  const r=imp({skills:sk,set:3,tree,spec:3}),seq=buildRoute(r.build,FX.tree).seq.map(x=>x.n);
  eq([seq[0],seq.length],[p[0],p.length]);eq(warnOf(r,'setsleft').names,['Maps'])});
test('pob: nodes of an earlier tree that are gone later are reported',()=>{const p=PF.passives[0].path;
  const r=imp({skills:GR([G('Snipe')]),spec:2,tree:TREE(p,'title="Level 1-9"')+TREE(p.slice(0,1),'title="Level 10-20"')});
  eq(warnOf(r,'respec').n,p.length-1)});

test('pob gem renamed by a patch is found by its id',()=>{const d=FX.gems.find(g=>g.support&&g.game&&!g.name.includes('{'));
  const r=imp({skills:GR([G('Snipe'),rawGem('Old Name','OldEffectPlayer',d.game)])});
  eq(one(r.build,'Snipe').supports,[d.name]);eq(codes(r).includes('unknowngems'),false)});
test('pob gem without an effect id is found by name',()=>{
  eq(names(imp({skills:GR(['<Gem nameSpec="Snipe" gemId="Metadata/Made/Up" enabled="true"/>'])}).build),['Snipe'])});
test('pob skill whose name has a place for a monster is named without it',()=>{const d=FX.gems.find(g=>g.name.includes('{0}'));
  const r=imp({skills:GR([rawGem(d.name.replace(/&/g,'&amp;'),d.effect,d.game)])});eq([r.build.skills[0].id.includes('{'),codes(r).includes('unknowngems')],[false,false])});

const KEY=Object.entries(FX.tree.asc.Deadeye.nodes).find(([,n])=>n.t)[0];
test('pob skills of the tree and of items are taken with their supports',()=>{
  const r=imp({main:1,skills:GR([G('Ice Shot'),G('Ice Bite I')],`enabled="true" source="Tree:${KEY}"`)+GR([G('Snipe'),G('Ice Bite I')],'enabled="true" source="Item:1:Bow"')+GR([G('Escape Shot')],'enabled="true" source="Item:2:Bow"')});
  eq(r.build.skills.map(s=>[s.id,s.source,s.supports,!!s.main]),[['Ice Shot',{kind:'passive'},['Ice Bite I'],true],['Snipe',{kind:'item'},['Ice Bite I'],false]]);
  eq(FX.tree.trials.some(t=>t.level===r.build.skills[0].level),true);eq(warnOf(r,'granted').n,1)});

test('pob without skills keeps the tree, without both it is an error',()=>{
  const r=imp({tree:TREE(PF.passives[0].path)});eq([r.error,r.build.skills,r.build.class,codes(r)],[undefined,[],'Ranger',['emptyskills']]);
  eq([validateBuild(r.build),buildSteps(r.build).length],[[],0]);eq(imp({}).error,'noskills')});
test('pob ascendancy unknown to the site is read from the tree',()=>{
  const r=imp({skills:GR([G('Snipe')]),tree:TREE([+KEY],`ascendancyInternalId="${FX.tree.asc.Deadeye.id}"`)});
  eq(r.build.ascendancy,{id:'Deadeye',nodes:[+KEY]});eq(codes(r).includes('dropped'),false)});
test('pob ascendancy replaced by another one takes the nodes in the same places',()=>{
  const a=FX.tree.asc['Abyssal Lich'],l=FX.tree.asc.Lich,gone=Object.keys(l.nodes).filter(n=>!a.nodes[n]&&l.nodes[n].t).map(Number);
  const got=gone.map(n=>pobAscNodes([n],FX.tree,'Abyssal Lich')).flat();if(!got.length)throw Error('nothing found');
  eq([new Set(got).size,got.every(n=>a.nodes[n].t&&!l.nodes[n])],[got.length,true])});

test('pob old tree: cut off notables take the way with the fewest extra nodes',()=>{
  const p=PF.passives[0].path,r=imp({skills:GR([G('Snipe')]),tree:TREE(p.filter((n,i)=>i!==1),'treeVersion="0_4"')});
  eq(buildRoute(r.build,FX.tree).lost,[]);eq([warnOf(r,'added').n,warnOf(r,'loose'),warnOf(r,'oldtree').names],[1,undefined,['0.4']]);
  connected(r.build,buildRoute(r.build,FX.tree))});
test('pob tree of the present version is not called old',()=>eq(codes(imp({skills:GR([G('Snipe')]),tree:TREE(PF.passives[0].path,'treeVersion="1_0"')})).includes('oldtree'),false));
test('guide supports replace the stages of the pob code inside it',async()=>{
  const xml=DOC({skills:SET(1,'Level 1-9',GR([G('Snipe'),G('Ice Bite I')]))+SET(2,'Level 10+',GR([G('Snipe'),G('Cold Attunement')])),set:2});
  const base=pobToBuild(xml,CTX).build;eq(base.skills[0].stages.length,2);
  const b=guideToBuild('12: Snipe, Rage III',CTX,clone(base)).build;eq([b.skills[0].stages,b.skills[0].supports.includes('Rage III')],[undefined,true])});
