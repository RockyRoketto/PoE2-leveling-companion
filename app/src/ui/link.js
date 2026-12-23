/* ---------- связь ---------- */
function warn(t){$('#warn').textContent=t||'';$('#warn').style.display=t?'block':'none'}
function applyState(st){
  chars=st.chars||[];isNew=!!st.new;
  // у каждого персонажа свой прогресс; только что созданный начинает с чистого и пока без имени
  if(isNew?S.name:st.name&&st.name!==S.name&&(S.name||store.get('char_'+st.name,null))){
    if(S.name)store.set('char_'+S.name,charSave(S,store.get('custom',null)));
    const c=charLoad(store.get('char_'+st.name,null),BUILDS.map(b=>b.id));Object.assign(S,c.state);S.name=st.name||'';
    if(c.guide){store.set('custom',c.guide.custom);useBuild(c.guide.id)}else renderGuides();last=null;view=null;S.deaths=0;S.cls='';document.querySelectorAll('.pr').forEach((x,i)=>x.value=S.pr[i])}
  if(JSON.stringify(st.alloc||null)!==JSON.stringify(S.alloc))view=null;
  S.alloc=st.alloc||null;S.fresh=st.fresh||0;warn(st.alloc?'':tt('link.oldHelper'));
  if(st.level&&st.level!==S.lvl){S.lvl=st.level;view=null}
  if((st.area_id||null)!==S.areaId)actSel=null;
  S.zone=st.zone||S.zone;S.area=st.area_level??S.area;S.areaId=st.area_id||null;S.deaths=st.deaths??S.deaths;S.cls=st.cls||S.cls;S.name=st.name||S.name;
  const id=zoneId();S.seen=[...new Set([...S.seen,...(st.seen||[]),...(id?[id]:[])])];gameOn=!!st.online;save();renderAll()}
const renderLangs=()=>{$('#langs').innerHTML=I18N.langs.map(l=>`<button class="lbtn ${I18N.lang===l?'on':''}" data-lang="${l}">${tt('lang.'+l)}</button>`).join('')};
const renderAbout=()=>{$('#aboutText').innerHTML=['reads','never','find','files','net','window','data'].map(k=>`<p><b>${esc(tt('about.'+k+'.t'))}</b> ${esc(tt('about.'+k))}</p>`).join('')+(DI?.app?`<p class="mu">${esc(tt('about.ver',{v:DI.app}))}</p>`:'')};
async function start(){
  applyStatic();renderLangs();renderAbout();loadGemDesc();
  fs();
  if(location.protocol==='file:'){fetch('http://127.0.0.1:8765/',{mode:'no-cors'}).then(()=>location.replace('http://127.0.0.1:8765/')).catch(()=>{});warn(tt('link.runStart'));renderAll();return}
  await loadInfo();
  try{const[a,b,c,d,e]=await Promise.all(['data/items','data/skills','data/world','data/tree','builds'].map(n=>fetch(n==='builds'?'/builds':`/${n}.json`).then(r=>{if(!r.ok)throw 0;return r.json()})));const gems=trackerGems(b,await fetch('/data/pro.json').then(r=>r.ok?r.json():null).catch(()=>null));GEM_RU=gems.ru;
    DB={items:a,skills:gems.skills,world:c,tree:d};loadBuilds(e)}
  catch{warn(tt('link.oldHelper2'))}
  renderAll();if(!userBuilds().length)showStart();initBuilder();const es=new EventSource('/events');
  es.onopen=()=>{helperOn=true;renderBar();loadInfo()};es.onerror=()=>{helperOn=false;renderBar()};
  es.addEventListener('info',loadInfo);es.addEventListener('state',e=>applyState(JSON.parse(e.data)));es.addEventListener('item',e=>handleItem(JSON.parse(e.data).text))}
start();
