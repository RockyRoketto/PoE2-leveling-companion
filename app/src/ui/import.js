/* ---------- свой билд: PoB-код или JSON ---------- */
const IMP_ERR={empty:'Пусто',link:'Ссылки не читаются, нужен код или JSON',decode:'Код не распознан',xml:'Это не билд PoB',poe1:'Это билд Path of Exile 1',noskills:'В билде нет умений',json:'JSON не читается',invalid:'Билд не прошёл проверку'};
const IMP_WARN={levels:'Уровни умений взяты по уровню камня',asclevel:'У аскенданси нет уровня, шага для неё нет',treeclass:'Пассивки пропущены: для класса нет старта в дереве',nopassives:'Ни одной пассивки в дереве не нашлось',granted:'Атаки оружия и умения с вещей пропущены',detour:'Часть пассивок не связана, путь найдёт программа',added:'Маршрут добавил узлы, которых ты не брал',loose:'Лишние малые узлы пропущены',dropped:'Узлы вне дерева пропущены',unknowngems:w=>'Неизвестные гемы: '+w.names.join(', '),lost:w=>`Недостижимых целей: ${w.n}`};
const impMsg=(cls,t)=>{$('#impOut').innerHTML=`<div class="${cls}">${t}</div>`};
const userBuilds=()=>store.get('ubuilds',[]);
let GEMS=null;
async function doImport(){
  const text=$('#imp').value;
  try{GEMS||=await fetch('/data/gems.json').then(r=>r.json())}catch{impMsg('bad','Нет данных гемов');return}
  const r=await importAny(text,{gems:GEMS,tree:DB.tree});
  if(r.error){impMsg('bad',esc(IMP_ERR[r.error]||r.error)+(r.errors?'<br>'+r.errors.slice(0,4).map(esc).join('<br>'):''));return}
  const b=r.build;b.id='u'+textHash(JSON.stringify(b)).toString(36);
  store.set('ubuilds',[...userBuilds().filter(x=>x.id!==b.id),b]);
  loadBuilds(BUILDS.filter(x=>!x.user));S.build=b.id;store.set('custom',null);useBuild(b.id);save();
  $('#imp').value='';renderAll();
  impMsg('ok','Загружен: '+esc(loc(b.name))+r.warns.map(w=>{const m=IMP_WARN[w.code];return'<div class="mu">'+esc(typeof m==='function'?m(w):m||w.code)+'</div>'}).join(''))}
function dropBuild(id){store.set('ubuilds',userBuilds().filter(b=>b.id!==id));if(S.build===id){S.build='';store.set('custom',null)}
  loadBuilds(BUILDS.filter(x=>!x.user));save();renderAll()}
