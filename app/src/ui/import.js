/* ---------- свой билд: PoB-код или JSON ---------- */
const impErr=c=>tHas('imp.err.'+c)?tt('imp.err.'+c):c;
const impWarn=w=>tHas('imp.warn.'+w.code)?tt('imp.warn.'+w.code,{n:w.n,names:(w.names||[]).join(', ')}):w.code;
const impMsg=(cls,t)=>{$('#impOut').innerHTML=`<div class="${cls}">${t}</div>`};
const userBuilds=()=>store.get('ubuilds',[]);
let GEMS=null;
async function doImport(){
  const text=$('#imp').value;
  try{GEMS||=await fetch('/data/gems.json').then(r=>r.json())}catch{impMsg('bad',tt('imp.nogems'));return}
  const r=await importAny(text,{gems:GEMS,tree:DB.tree});
  if(r.error){impMsg('bad',esc(impErr(r.error))+(r.errors?'<br>'+r.errors.slice(0,4).map(esc).join('<br>'):''));return}
  const b=r.build;b.id='u'+textHash(JSON.stringify(b)).toString(36);
  store.set('ubuilds',[...userBuilds().filter(x=>x.id!==b.id),b]);
  loadBuilds(BUILDS.filter(x=>!x.user));S.build=b.id;store.set('custom',null);useBuild(b.id);save();
  $('#imp').value='';renderAll();
  impMsg('ok',tt('imp.loaded')+': '+esc(loc(b.name))+r.warns.map(w=>'<div class="mu">'+esc(impWarn(w))+'</div>').join(''))}
function dropBuild(id){store.set('ubuilds',userBuilds().filter(b=>b.id!==id));if(S.build===id){S.build='';store.set('custom',null)}
  loadBuilds(BUILDS.filter(x=>!x.user));save();renderAll()}
