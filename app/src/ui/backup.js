/* ---------- копия гайдов в файл и обратно ---------- */
function saveBackup(){
  const a=document.createElement('a'),d=new Date(),p=n=>String(n).padStart(2,'0');
  a.href=URL.createObjectURL(new Blob([guidesBackup(userBuilds())],{type:'application/json'}));
  a.download=`poe2-guides-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}.json`;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
async function loadBackup(file){
  const say=(c,t)=>{$('#bakOut').innerHTML=`<div class="${c}">${esc(t)}</div>`};
  if(!file)return;if(file.size>20e6)return say('bad',tt('bak.err'));
  const r=guidesRestore(userBuilds(),await file.text(),b=>!validateBuild(b,{weights:Object.keys(ARCH_WEIGHTS)}).length);
  if(r.error||!r.n)return say('bad',tt('bak.err'));
  store.set('ubuilds',r.list);loadBuilds(BUILDS.filter(x=>!x.user));save();renderAll();
  say('ok',tt('bak.done',{n:r.n})+(r.bad?' '+tt('bak.bad',{n:r.bad}):''))}
$('#bakIn').onchange=e=>{loadBackup(e.target.files[0]);e.target.value=''};
