/* ---------- клики ---------- */
document.addEventListener('click',e=>{
  if(e.target.id==='veil'){veil=false;drawVeil();return}
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.mode){S.mode=d.mode;view=null;save();renderAll()}
  else if(d.tab&&isPro()){view=null;proOpen(d.tab)}
  else if(d.tab){S.tab=d.tab;actSel=null;view=null;save();renderTab()}
  else if(d.done){S.done[d.done]=true;const s=steps().find(x=>x.k===d.done);if(s)s.skills.forEach(k=>S.have[k]=true);save();renderAll()}
  else if(d.gem){const[a,k,n]=d.gem.split('~');if(a==='sup')S.sup[k]=1;else{S.have[k]=true;S.gl[k]=+n}veil=false;gemV=null;gemSide=null;save();drawVeil();renderAll()}
  else if(d.skill){S.have[d.skill]=!S.have[d.skill];steps().filter(s=>s.skills.includes(d.skill)).forEach(s=>delete S.done[s.k]);save();renderAll()}
  else if(d.got){S.got[d.got]=!S.got[d.got];save();renderAll()}
  else if(d.act){actSel=+d.act;renderTab()}
  else if(d.pt){S.ptOff=Math.max(0,Math.min(seq().length,owned().size+ +d.pt))-(S.lvl-2);view=null;save();renderAll()}
  else if(d.fs!==undefined){S.font=+d.fs?Math.max(11,Math.min(28,S.font+ +d.fs)):FONT;save();fs();if(isPro())renderPro()}
  else if(d.guide){if(store.get('custom',null)&&!confirm(tt('ev.replaceSteps')))return;store.set('custom',null);useBuild(d.guide);save();renderAll()}
  else if(d.lang){S.lang=d.lang;save();location.reload()}
  else if(d.a==='set')$('#set').classList.toggle('on');
  else if(d.a==='backup')saveBackup();else if(d.a==='restore')$('#bakIn').click();
  else if(d.a==='center'){view=null;renderTab()}
  else if(d.a==='wear')wear();else if(d.a==='skip'){veil=false;drawVeil()}
  else if(d.a==='gemx'){gemSide=null;renderLeft()}
  else if(d.a==='savecustom'){const t=$('#custom').value.trim();store.set('custom',t&&t!==stepsToText(buildSteps(base))?t:null);useBuild(S.build);renderAll()}
  else if(d.a==='top'){S.top=!S.top;poeSetTop(S.top);renderBar()}
  else if(d.a==='restart')poeRestart();
  else if(d.a==='compact'){S.compact=!S.compact;view=null;save();renderAll()}
  else if(d.a==='import')doImport();
  else if(d.a==='startimp')startImport();
  else if(d.a==='impfile')$('#impFile').click();else if(d.a==='startfile')$('#startFile').click();
  else if(d.gedit)editBuild(d.gedit);
  else if(d.gren){renaming=d.gren;renderGuides()}
  else if(d.gok)renameGuide(d.gok,$('#guides .gname').value);
  else if(d.ubdel){if(confirm(tt('ev.delBuild')))dropBuild(d.ubdel)}
  else if(d.a==='check'){const t=$('#itemIn').value.trim();if(t){$('#set').classList.remove('on');handleItem(t)}}});
addEventListener('keydown',e=>{
  if(e.target.classList?.contains('gname')){if(e.key==='Enter')renameGuide(e.target.dataset.gid,e.target.value);else if(e.key==='Escape'){renaming=null;renderGuides();e.stopPropagation()}return}
  if(e.key==='Escape'){veil=false;drawVeil();$('#set').classList.remove('on')}},true);
document.addEventListener('change',e=>{if(e.target.id==='charpick'&&e.target.value)fetch('/char',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:e.target.value})}).catch(()=>{})});
$('#lvl').onchange=e=>{S.lvl=Math.max(1,Math.min(100,+e.target.value||1));view=null;save();renderAll()};
document.querySelectorAll('.pr').forEach((x,i)=>{x.value=S.pr[i];x.onchange=()=>{S.pr[i]=+x.value||0;save();renderAll()}});
const log=t=>{$('#log').insertAdjacentHTML('afterbegin',`<div>${new Date().toLocaleTimeString()} ${esc(t)}</div>`)};
const FONT=16,fs=()=>{S.font||=FONT;document.documentElement.style.fontSize=S.font+'px';$('#fsv').textContent=S.font};
addEventListener('resize',fs);
// нет файла картинки (новый гем, пакет иконок ещё не скачан): пустое место вместо битого значка
addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.style.visibility='hidden'},true);
