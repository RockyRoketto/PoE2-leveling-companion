/* ---------- свой билд: PoB-код или JSON ---------- */
const impErr=c=>tHas('imp.err.'+c)?tt('imp.err.'+c):c;
const impWarn=w=>tHas('imp.warn.'+w.code)?tt('imp.warn.'+w.code,{n:w.n,names:(w.names||[]).join(', ')}):w.code;
const impMsg=(cls,t)=>{$('#impOut').innerHTML=`<div class="${cls}">${t}</div>`};
const userBuilds=()=>store.get('ubuilds',[]);
let GEMS=null;
// единственный выход в сеть: помощник скачивает страницу pobb.in по вставленной ссылке
async function fetchLink(url){
  try{const r=await fetch('/import-link',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url})});
    return r.ok?await r.json():{error:'network'}}catch{return{error:'network'}}}
const buildSrc=b=>b.source?b.source.url.replace('https://',''):'';
// общий путь для настроек и стартового окна: разбор текста, сохранение, переход на новый гайд
async function importFromText(text,out){
  try{GEMS||=await fetch('/data/gems.json').then(r=>r.json())}catch{out('bad',tt('imp.nogems'));return null}
  const r=await importAny(text,{gems:GEMS,tree:DB.tree,fetchLink});
  if(r.error){out('bad',esc(impErr(r.error))+(r.errors?'<br>'+r.errors.slice(0,4).map(esc).join('<br>'):''));return null}
  const b=r.build;b.id=guideId(b);adoptBuild(b);
  return{b,warns:r.warns}}
// готовый билд в «Мои гайды» и в трекер: тот же путь у импорта и у конструктора
function adoptBuild(b){
  if(!b.id)b.id=guideId(b);
  store.set('ubuilds',guidesAdd(userBuilds(),b));
  loadBuilds(BUILDS.filter(x=>!x.user));S.build=b.id;store.set('custom',null);useBuild(b.id);save()}
async function doImport(text=$('#imp').value){
  const r=await importFromText(text,impMsg);if(!r)return;
  $('#imp').value='';renderAll();
  impMsg('ok',tt('imp.loaded')+': '+esc(loc(r.b.name))+(r.b.source?'<div class="mu">'+esc(tt('imp.source',{src:buildSrc(r.b)}))+'</div>':'')+r.warns.map(w=>'<div class="mu">'+esc(impWarn(w))+'</div>').join(''))}
function dropBuild(id){const left=guidesRemove(userBuilds(),id);store.set('ubuilds',left);
  if(S.build===id){S.build=guidesAfterRemove(left,id);store.set('custom',null)}
  loadBuilds(BUILDS.filter(x=>!x.user));save();renderAll();if(!left.length)showStart()}
/* ---------- стартовое окно и список гайдов в настройках ---------- */
const showStart=()=>{$('#start').classList.add('on');$('#set').classList.remove('on');$('#startFile').previousElementSibling.focus()};
async function startImport(text=$('#startIn').value){
  const out=(c,t)=>{$('#startOut').innerHTML=`<div class="${c}">${t}</div>`};
  const r=await importFromText(text,out);if(!r)return;
  $('#startIn').value='';$('#startOut').innerHTML='';$('#start').classList.remove('on');renderAll()}
// файл билда: читаем и отправляем тем же путём, что и вставку
function pickBuildFile(input,load){$(input).onchange=async e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length||files.some(f=>f.size>5e6))return;
  let text='';try{text=await readBuildFiles(files)}catch{} // битый zip: «пусто»
  load(text)}}
pickBuildFile('#impFile',doImport);pickBuildFile('#startFile',startImport);
let renaming=null;
const charRecords=()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('poe2_char_')).map(k=>[k.slice(10),store.get(k.slice(5),null)]));
function renderGuides(){
  const l=userBuilds(),own=guideOwners(charRecords(),S.name?{name:S.name,build:S.build}:null);
  $('#guides').innerHTML=l.map(b=>b.id===renaming
    ?`<div class="row grow"><input class="gname" data-gid="${esc(b.id)}" maxlength="${GUIDE_NAME_MAX}" value="${esc(loc(b.name))}"><button class="lbtn" data-gok="${esc(b.id)}">OK</button></div>`
    :`<div class="row grow"><button class="lbtn gsel ${b.id===S.build?'on':''}" data-guide="${esc(b.id)}">${esc(loc(b.name))}${own[b.id]?`<span class="mu"> · ${esc(own[b.id].join(', '))}</span>`:''}${b.source?`<span class="mu"> · ${esc(buildSrc(b))}</span>`:''}</button><button class="lbtn" data-gedit="${esc(b.id)}" aria-label="${esc(tt('bld.edit'))}" title="${esc(tt('bld.edit'))}">${gly('gear')}</button><button class="lbtn" data-gren="${esc(b.id)}" aria-label="${esc(tt('set.renameGuide'))}">✎</button><button class="lbtn" data-ubdel="${esc(b.id)}" aria-label="${esc(tt('set.delBuild'))}">✕</button></div>`).join('');
  const i=$('#guides .gname');if(i){i.focus();i.select()}}
function renameGuide(id,name){store.set('ubuilds',guidesRename(userBuilds(),id,name));renaming=null;loadBuilds(BUILDS.filter(x=>!x.user));renderAll()}
