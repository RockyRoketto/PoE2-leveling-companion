/* ---------- мои персонажи: список, переключение, удаление ---------- */
// что лог сказал в последний раз: [имя, уровень, смерти]
let logSig=[null,null,0],charsHtml='';
const charRec=n=>store.get('char_'+n,null);
const curRec=()=>S.name?{name:S.name,...charSave(S,store.get('custom',null))}:null;
const myChars=()=>charList(charRecords(),chars,curRec(),store.get('charGone',{}));
// все записи для копии, вместе с текущим персонажем
const allChars=()=>({...charRecords(),...(S.name?{[S.name]:charSave(S,store.get('custom',null))}:{})});
function applyRec(rec){
  const c=charLoad(rec,BUILDS.map(b=>b.id));Object.assign(S,c.state);
  if(c.guide){store.set('custom',c.guide.custom);useBuild(c.guide.id)}else renderGuides();
  S.maps=[];S.mapIds=[];S.mapCount=0;S.areaId=null;
  last=null;view=null;actSel=null;document.querySelectorAll('.pr').forEach((x,i)=>x.value=S.pr[i])}
// уходим с текущего и открываем прогресс другого; name '' значит только что созданный, ещё без имени
function useChar(name){
  if(S.name)store.set('char_'+S.name,charSave(S,store.get('custom',null)));
  applyRec(charRec(name));S.name=name}
// ручной выбор. Помощнику передаём то, что помним: персонажа из копии или прошлого лога он не знает
async function switchChar(name){
  const c=myChars().find(x=>x.name===name);if(!c||c.current)return;
  const rec=charRec(name),level=c.lvl||1,over=S.pick&&logSig[0]===S.pick.name?S.pick.over:logSig;
  if(over[0]===name)delete S.pick;else S.pick={name,over};
  useChar(name);S.lvl=level;S.cls=c.cls;save();renderAll();
  try{const r=await fetch('/char',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,level,cls:c.cls,alloc:rec?.alloc||[],deaths:rec?.deaths||0})});
    if(!r.ok)throw 0}catch{delete S.pick;save()}}
// лог прислал состояние: false, если это повтор после перезапуска, а выбор вручную всё ещё в силе
function followLog(st){
  logSig=[st.name||null,st.level||null,st.deaths||0];
  if(S.pick){
    if(S.name===S.pick.name&&st.name!==S.pick.name&&JSON.stringify(logSig)===JSON.stringify(S.pick.over)){resendPick();return false}
    if(st.new||st.name&&st.name!==S.pick.name)delete S.pick}
  // у каждого персонажа свой прогресс; только что созданный начинает с чистого и пока без имени
  if(st.new?S.name:st.name&&st.name!==S.name&&(S.name||charRec(st.name)))useChar(st.name||'');
  const gone=store.get('charGone',{});if(st.name&&st.name in gone){delete gone[st.name];store.set('charGone',gone)}
  return true}
async function resendPick(){
  const name=S.pick.name,rec=charRec(name);
  try{const r=await fetch('/char',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,level:S.lvl,cls:S.cls,alloc:S.alloc||rec?.alloc||[],deaths:S.deaths||0})});
    if(!r.ok)throw 0}catch{delete S.pick;save()}}
function dropChar(name){
  const c=myChars().find(x=>x.name===name);if(!c||c.current)return;
  store.set('charGone',{...store.get('charGone',{}),[name]:c.lvl});localStorage.removeItem('poe2_char_'+name);
  save();renderAll()}
function setCharBuild(name,id){
  if(name===S.name){
    if(store.get('custom',null)&&!confirm(tt('ev.replaceSteps')))return renderChars(true);
    store.set('custom',null);useBuild(id);save()}
  else{const c=myChars().find(x=>x.name===name);
    store.set('char_'+name,{...(charRec(name)||{...charBlank(),lvl:c?.lvl||1,cls:c?.cls||''}),build:id,custom:null})}
  renderAll()}
// из копии: тот же персонаж заменяется, текущий сразу получает восстановленный прогресс
function restoreChars(map){
  const gone=store.get('charGone',{});
  for(const[n,rec]of Object.entries(map||{})){delete gone[n];if(n===S.name)applyRec(rec);else store.set('char_'+n,rec)}
  store.set('charGone',gone)}
const showChars=()=>{$('#set').classList.remove('on');$('#chars').classList.add('on');renderChars(true);$('#chars [data-a="charsclose"]').focus()};
const hideChars=()=>$('#chars').classList.remove('on');
// перерисовываем только при изменениях: события лога не должны закрывать открытый список гайдов
function renderChars(force){
  if(!$('#chars').classList.contains('on'))return;
  const opts=id=>(BUILDS.some(b=>b.id===id)?'':'<option value="" selected disabled>—</option>')+BUILDS.map(b=>`<option value="${esc(b.id)}"${b.id===id?' selected':''}>${esc(loc(b.name))}</option>`).join('');
  const rows=myChars().map(c=>{const a=c.current?curAct():charAct(c.seen,Z());
    return`<li class="chr${c.current?' on':''}"><div class="chn"><b>${esc(c.name)}</b><span class="mu">${[c.cls,c.lvl&&tt('bar.lvShort',{n:c.lvl}),a&&tt('map.act',{n:a})].filter(Boolean).map(esc).join(' · ')}</span></div>
     <select data-cbuild="${esc(c.name)}" aria-label="${esc(tt('chars.guide'))}">${opts(c.build)}</select>
     ${c.current?`<span class="chc ok">${tt('chars.current')}</span>`:`<button class="lbtn chc" data-cpick="${esc(c.name)}">${tt('chars.pick')}</button>`}
     <button class="lbtn chx" data-cdel="${esc(c.name)}" aria-label="${esc(tt('chars.del'))}" title="${esc(tt('chars.del'))}"${c.current?' disabled':''}>✕</button></li>`}).join('');
  const html=`<section class="pan chbox"><div class="row"><h2 style="flex:1">${tt('chars.title')}</h2><button class="lbtn" data-a="charsclose">${tt('set.close')}</button></div>${isNew?`<p class="ok">${tt('bar.newChar')}</p>`:''}${rows?`<ul>${rows}</ul>`:`<p class="mu">${tt('chars.empty')}</p>`}</section>`;
  if(force||html!==charsHtml)$('#chars').innerHTML=charsHtml=html}
document.addEventListener('click',e=>{
  if(e.target.id==='chars')return hideChars();
  const d=e.target.closest('button')?.dataset;if(!d)return;
  if(d.a==='chars')showChars();else if(d.a==='charsclose')hideChars();
  else if(d.cpick)switchChar(d.cpick);
  else if(d.cdel){if(confirm(tt('chars.delAsk',{name:d.cdel})))dropChar(d.cdel)}});
document.addEventListener('change',e=>{
  if(e.target.id==='charpick'&&e.target.value)switchChar(e.target.value);
  else if(e.target.dataset?.cbuild&&e.target.value)setCharBuild(e.target.dataset.cbuild,e.target.value)});
addEventListener('keydown',e=>{if(e.key==='Escape')hideChars()},true);
