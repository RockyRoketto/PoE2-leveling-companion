/* Конструктор: оболочка, действия, черновик в localStorage. Модель core/builder.js, разметка ui/builder-view.js, описание docs/builder.md */
const B={d:null,saved:null,cat:null,q:'',all:false,maybe:false,quickOn:false,quickOut:null,open:false};
let CAT_P=null;
const bctx=()=>({cat:B.cat,tree:DB.tree,lang:I18N.lang});
function loadCat(){
  CAT_P||=Promise.all(['gems','pro'].map(n=>fetch(`/data/${n}.json`).then(r=>r.json()))).then(([g,p])=>{GEMS||=g;B.cat=gemCatalog(g,p.gems,p.ru);return B.cat}).catch(()=>{CAT_P=null;return null});
  return CAT_P}
const saveDraft=()=>store.set('draft',B.d?{d:B.d,open:B.open}:null);
const templates=()=>[...BUILDS.filter(b=>!b.user),...store.get('btpl',[])];
/* ---------- вход и выход ---------- */
function drawStart(){const e=$('#startBuild');if(e)e.innerHTML=startPanel()}
function showBld(on){$('#bld').classList.toggle('on',on);if(on)$('#start').classList.remove('on')}
function openBuilder(d){
  B.d=d||B.d||newDraft();B.open=true;B.q='';B.quickOn=false;B.quickOut=null;showBld(true);saveDraft();drawBld();loadCat().then(()=>{if(B.open)drawBld()})}
// выйти: черновик остаётся и предлагается на стартовом окне; правка готового билда при выходе отбрасывается
function closeBuilder(){
  const edit=!!B.d?.base?.id;B.open=false;if(edit){B.d=null;B.saved=null}else B.saved=B.d;
  saveDraft();showBld(false);if(!edit)showStart();drawStart()}
let scrollKey='';
function drawBld(){
  if(!B.d)return;const old=document.querySelector('#bld .b-scr')?.scrollTop||0,k=B.d.ui.step+B.d.ui.cur,typing=document.activeElement?.id==='bq';
  $('#bld').innerHTML=bldHtml();
  if(scrollKey===k){const e=document.querySelector('#bld .b-scr');if(e)e.scrollTop=old}scrollKey=k;
  if(typing){const q=$('#bq');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}}}
const go=(s,patch={})=>{B.d={...B.d,ui:{...B.d.ui,...patch,step:s}};B.q='';B.quickOut=null;if(s!=='sup'&&s!=='more')B.quickOn=false;saveDraft();drawBld()};
const upd=d=>{if(d===B.d)return;B.d=d;saveDraft();drawBld()};
/* ---------- сохранение результата ---------- */
function finish(){
  if(!B.cat||!draftReady(B.d))return;
  const b=toBuild(B.d,bctx()),e=validateBuild(b,{weights:IMPORT_WEIGHTS()});if(e.length){console.warn('builder',e);return}
  adoptBuild(b);B.d=null;B.saved=null;B.open=false;saveDraft();showBld(false);$('#start').classList.remove('on');renderAll()}
/* ---------- действия ---------- */
const ACT={
  cls(x){openBuilder(setClass(B.open&&B.d?B.d:newDraft(),x));go('asc')},
  newbuild(){showStart()},startclose(){$('#start').classList.remove('on')},
  asc(x){if(!x){upd(B.d.asc?setAsc(B.d,B.d.asc):B.d);go('main');return}
    upd(setAsc(B.d,x));if(!ascOf(DB.tree,x))go('main')},
  anode(x){upd(toggleAscNode(B.d,+x,DB.tree))},
  go(x,c){if(!canGo(x))return;const i=c!==''&&c!==undefined?+c:undefined;go(x,i===undefined?{}:{cur:i})},
  skill(x,c){ // умение из списка или строка листа
    if(c!==undefined&&c!==''){go('sup',{cur:+c,sock:0});return}
    const g=B.cat.by(x);if(!g)return;const s=B.d.ui.step,i=B.d.skills.findIndex(k=>k.id===x);
    if(s==='main'){let d=addSkill(B.d,g);d=setMain(d,d.skills.findIndex(k=>k.id===x));B.d=d;go('sup',{cur:d.skills.findIndex(k=>k.id===x),sock:0});return}
    if(i>=0){upd(removeSkill(B.d,i));return}
    upd(addSkill(B.d,g))},
  sup(x){upd(putSupport(B.d,x))},
  sock(x){upd(selectSocket(B.d,+x))},
  'lvl-'(){upd(setLevel(B.d,B.d.ui.cur,B.d.skills[B.d.ui.cur].level-1))},'lvl+'(){upd(setLevel(B.d,B.d.ui.cur,B.d.skills[B.d.ui.cur].level+1))},
  main(){upd(setMain(B.d,B.d.ui.cur))},
  up(){upd(moveSkill(B.d,B.d.ui.cur,B.d.ui.cur-1))},down(){upd(moveSkill(B.d,B.d.ui.cur,B.d.ui.cur+1))},
  del(){const d=removeSkill(B.d,B.d.ui.cur);B.d=d;go(d.skills.length?'sup':'main',{sock:0})},
  goal(x){upd(toggleGoal(B.d,+x))},gset(x){upd(cycleGoalSet(B.d,+x,DB.tree))},gup(x){upd(moveGoal(B.d,+x,+x-1))},gdown(x){upd(moveGoal(B.d,+x,+x+1))},
  wep(x){upd(setWeapon(B.d,x))},prof(x){upd(setWeights(B.d,x))},
  all(x){B.all=x==='1';B.q='';drawBld()},maybe(x){B.maybe=x==='1';drawBld()},
  quick(){B.quickOn=!B.quickOn;B.quickOut=null;drawBld()},
  quickgo(){const t=document.querySelector('#bquick')?.value||'',s=B.d.ui.step,k=B.d.skills[B.d.ui.cur];
    if(s==='sup'&&k){const fit=supportChoices(B.cat,k.id,'',true).map(x=>x[0]),r=quickParse(t,fit,searchIndex(fit,g=>[g.ru,g.en]));
      B.d=fillSupports(B.d,r.found.map(g=>g.en));B.quickOut=r}
    else{const r=quickParse(t,B.cat.skills,B.cat.sIndex);let d=B.d;for(const g of r.found)d=addSkill(d,g);B.d=d;B.quickOut=r}
    saveDraft();drawBld()},
  back(){const i=B_STEPS.indexOf(B.d.ui.step);if(i<=0)return closeBuilder();go(B_STEPS[i-1])},
  next(){const s=B_STEPS[B_STEPS.indexOf(B.d.ui.step)+1];if(s&&canGo(s))go(s)},
  fin:finish,
  resume(){openBuilder(B.saved)},
  tpl(x){const t=templates()[+x];if(!t)return;const run=()=>openBuilder(copyDraft(fromBuild(t,bctx())));B.cat?run():loadCat().then(run)},
  tplsave(){if(!B.cat||!draftReady(B.d))return;const b=toBuild(B.d,bctx());delete b.id;delete b.source;
    store.set('btpl',[...store.get('btpl',[]).filter(t=>loc(t.name)!==loc(b.name)),b]);drawBld()},
  copy(){const n=shownName(B.d,B.cat);B.d=copyDraft(B.d,{name:tt('bld.copyName',{name:n})});go('cls')}};
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-b]');if(!b||b.disabled)return;
  if(!B.cat&&!['cls','back','resume','tpl','startclose','newbuild'].includes(b.dataset.b))return;
  ACT[b.dataset.b]?.(b.dataset.x,b.dataset.c)});
document.addEventListener('input',e=>{
  if(e.target.id==='bq'){B.q=e.target.value;const l=document.querySelector('#blist');if(l)l.innerHTML=listHtml()}
  if(e.target.id==='bname'){B.d={...B.d,name:guideName(e.target.value)};saveDraft()}});
document.addEventListener('keydown',e=>{
  if(!B.open)return;
  if(e.target.id==='bq'&&e.key==='Enter'){document.querySelector('#blist button')?.click();e.preventDefault()}
  else if(e.key==='Escape'&&!['bquick','bname'].includes(e.target.id)){e.stopPropagation();ACT.back()}},true);
/* ---------- внешний вход: старт, настройки, перезагрузка ---------- */
function editBuild(id){const b=BUILDS.find(x=>x.id===id);if(!b)return;$('#set').classList.remove('on');const run=()=>openBuilder(fromBuild(b,bctx()));B.cat?run():loadCat().then(run)}
function initBuilder(){
  const s=store.get('draft',null);B.saved=s?.d||null;B.d=s?.d||null;
  loadCat().then(()=>{drawStart();if(B.open)drawBld()});drawStart();
  if(s?.d&&s.open){B.open=true;showBld(true);drawBld()}}
