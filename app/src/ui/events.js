/* ---------- клики ---------- */
document.addEventListener('click',e=>{
  if(e.target.id==='veil'){veil=false;drawVeil();return}
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.mode){S.mode=d.mode;view=null;save();renderAll()}
  else if(d.tab&&isPro()){view=null;proOpen(d.tab)}
  else if(d.tab){S.tab=d.tab;actSel=null;view=null;save();renderTab()}
  else if(d.done){S.done[d.done]=true;const s=steps().find(x=>x.k===d.done);if(s)stepSkills(s).forEach(k=>S.have[k]=true);save();renderAll()}
  else if(d.gem){const[a,k,n]=d.gem.split('~');if(a==='sup')S.sup[k]=1;else{S.have[k]=true;S.gl[k]=+n}veil=false;gemV=null;gemSide=null;save();drawVeil();renderAll()}
  else if(d.skill){S.have[d.skill]=!S.have[d.skill];steps().filter(s=>stepSkills(s).includes(d.skill)).forEach(s=>delete S.done[s.k]);save();renderAll()}
  else if(d.got){S.got[d.got]=!S.got[d.got];save();renderAll()}
  else if(d.act){actSel=+d.act;renderTab()}
  else if(d.pt){S.ptOff=Math.max(0,Math.min(seq().length,owned().size+ +d.pt))-(S.lvl-2);view=null;save();renderAll()}
  else if(d.fs!==undefined){S.font=+d.fs?Math.max(11,Math.min(28,S.font+ +d.fs)):FONT;save();fs();if(isPro())renderPro()}
  else if(d.guide){const pf=d.guide==='pf';if(!confirm('Заменить шаги гайда?'))return;guide=pf?GUIDE_PF:GUIDE_LICH;S.arch=pf?'flask':'spell';store.set('custom',guide);$('#custom').value=guide;save();renderAll()}
  else if(d.a==='set')$('#set').classList.toggle('on');
  else if(d.a==='center'){view=null;renderTab()}
  else if(d.a==='wear')wear();else if(d.a==='skip'){veil=false;drawVeil()}
  else if(d.a==='gemx'){gemSide=null;renderLeft()}
  else if(d.a==='savecustom'){guide=$('#custom').value;store.set('custom',guide);renderAll()}
  else if(d.a==='check'){const t=$('#itemIn').value.trim();if(t){$('#set').classList.remove('on');handleItem(t)}}});
addEventListener('keydown',e=>{if(e.key==='Escape'){veil=false;drawVeil();$('#set').classList.remove('on')}});
$('#lvl').onchange=e=>{S.lvl=Math.max(1,Math.min(100,+e.target.value||1));view=null;save();renderAll()};
document.querySelectorAll('.pr').forEach((x,i)=>{x.value=S.pr[i];x.onchange=()=>{S.pr[i]=+x.value||0;save();renderAll()}});$('#custom').value=guide;
const log=t=>{$('#log').insertAdjacentHTML('afterbegin',`<div>${new Date().toLocaleTimeString()} ${esc(t)}</div>`)};
const FONT=16,fs=()=>{S.font||=FONT;document.documentElement.style.fontSize=S.font+'px';$('#fsv').textContent=S.font};
addEventListener('resize',fs);
