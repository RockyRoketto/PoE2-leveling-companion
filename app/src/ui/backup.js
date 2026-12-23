/* ---------- копия гайдов и персонажей в файл и обратно ---------- */
function saveBackup(){
  const a=document.createElement('a'),d=new Date(),p=n=>String(n).padStart(2,'0');
  a.href=URL.createObjectURL(new Blob([guidesBackup(userBuilds(),allChars())],{type:'application/json'}));
  a.download=`poe2-guides-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}.json`;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
async function loadBackup(file){
  const say=(c,t)=>{$('#bakOut').innerHTML=`<div class="${c}">${esc(t)}</div>`};
  if(!file)return;if(file.size>20e6)return say('bad',tt('bak.err'));
  const r=guidesRestore(userBuilds(),await file.text(),b=>!validateBuild(b,{weights:Object.keys(ARCH_WEIGHTS)}).length);
  const names=Object.keys(r.chars||{});
  if(r.error||!r.n&&!names.length)return say('bad',tt('bak.err'));
  store.set('ubuilds',r.list);loadBuilds(BUILDS.filter(x=>!x.user));restoreChars(r.chars);save();renderAll();
  say('ok',[r.n&&tt('bak.done',{n:r.n}),names.length&&tt('bak.chars',{n:names.length}),r.bad&&tt('bak.bad',{n:r.bad})].filter(Boolean).join('. '))}
$('#bakIn').onchange=e=>{loadBackup(e.target.files[0]);e.target.value=''};
