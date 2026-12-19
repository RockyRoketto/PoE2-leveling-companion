/* Core tests, run in a headless browser by test_core.py. FX holds builds, data and fixtures */
const RESULT=[];
const test=(name,fn)=>{try{fn();RESULT.push([name,''])}catch(e){RESULT.push([name,String(e&&e.message||e)])}};
const eq=(a,b,m='')=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw Error(`${m} got ${x?.slice(0,400)} want ${y?.slice(0,400)}`)};
const PF=FX.builds['pathfinder-explosive-concoction'],LICH=FX.builds['lich-contagion'];
const clone=x=>JSON.parse(JSON.stringify(x));
const flat=S=>S.map(s=>[s.lvl,s.kind,s.t,s.w].join(' # ')).sort();

for(const[id,b]of Object.entries(FX.builds)){
  test(id+' is valid',()=>eq(validateBuild(b,{weights:Object.keys(ARCH_WEIGHTS)}),[]));
  test(id+' route is complete and connected',()=>{const r=buildRoute(b,FX.tree);eq(r.lost,[]);
    const own=new Set([FX.tree.root]);for(const{n}of r.seq){if(!FX.tree.edges.some(([x,y])=>x===n&&own.has(y)||y===n&&own.has(x)))throw Error('gap at '+n);own.add(n)}});
  test(id+' text round trip keeps the steps',()=>{const S=buildSteps(b),t=textToBuild(stepsToText(S),b);eq(validateBuild(t),[]);
    eq(flat(buildSteps(t)),flat(S));eq(buildSteps(t).map(s=>[s.skills,s.done,s.icon]),S.map(s=>[s.skills,s.done,s.icon]))});
  test(id+' step keys are unique and language independent',()=>{const k=buildSteps(b).map(s=>s.k);eq(new Set(k).size,k.length);eq(buildSteps(b,'en').map(s=>s.k),k)})}
test('pathfinder gives the same steps as the old guide, in order',()=>eq(buildSteps(PF).map(s=>[s.lvl,s.kind,s.t,s.w]),parseLines(FX.pathfinder).map(s=>[s.lvl,s.kind,s.t,s.w])));
test('lich gives the same steps as the old guide',()=>eq(flat(buildSteps(LICH)),flat(parseLines(FX.lich))));
test('old default texts are recognised',()=>eq([textHash(FX.pathfinder),textHash(FX.lich)],[2689444032,824473453]));
test('pathfinder route is the old one',()=>eq(buildRoute(PF,FX.tree).seq.map(x=>x.n),FX.tree.route.flatMap(r=>r[2])));
test('a goal without a path gets the shortest one',()=>{const b={passives:[{to:PF.passives[0].to}]},r=buildRoute(b,FX.tree);eq(r.lost,[]);
  if(r.seq.length>PF.passives[0].path.length)throw Error('longer than the guide: '+r.seq.length);eq(r.seq.at(-1).n,b.passives[0].to)});
test('a broken path is rebuilt, an unknown goal is reported',()=>{const to=PF.passives[0].to,r=buildRoute({passives:[{to,path:[1,to]},{to:999999}]},FX.tree);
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

// plain ascii, so the dump survives any code page
document.body.innerHTML='<pre id="out"></pre>';
document.getElementById('out').textContent='@@'+btoa(encodeURIComponent(JSON.stringify(RESULT)))+'@@';
