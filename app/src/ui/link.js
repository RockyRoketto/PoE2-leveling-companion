/* ---------- связь ---------- */
function warn(t){$('#warn').textContent=t||'';$('#warn').style.display=t?'block':'none'}
function applyState(st){
  if(st.name&&S.name&&st.name!==S.name){ // у каждого персонажа свой прогресс
    const ks=['seen','got','done','gear','have','gl','sup','ptOff','pr'];store.set('char_'+S.name,Object.fromEntries(ks.map(k=>[k,S[k]])));
    Object.assign(S,{seen:[],got:{},done:{},gear:{},have:{},gl:{},sup:{},ptOff:0,pr:[0,0,0,0]},store.get('char_'+st.name,{}));last=null;view=null;S.deaths=0;S.cls='';document.querySelectorAll('.pr').forEach((x,i)=>x.value=S.pr[i])}
  if(JSON.stringify(st.alloc||null)!==JSON.stringify(S.alloc))view=null;
  S.alloc=st.alloc||null;S.fresh=st.fresh||0;warn(st.alloc?'':tt('link.oldHelper'));
  if(st.level&&st.level!==S.lvl){S.lvl=st.level;view=null}
  if((st.area_id||null)!==S.areaId)actSel=null;
  S.zone=st.zone||S.zone;S.area=st.area_level??S.area;S.areaId=st.area_id||null;S.deaths=st.deaths??S.deaths;S.cls=st.cls||S.cls;S.name=st.name||S.name;
  const id=zoneId();S.seen=[...new Set([...S.seen,...(st.seen||[]),...(id?[id]:[])])];gameOn=!!st.online;save();renderAll()}
const renderLangs=()=>{$('#langs').innerHTML=I18N.langs.map(l=>`<button class="lbtn ${I18N.lang===l?'on':''}" data-lang="${l}">${tt('lang.'+l)}</button>`).join('')};
async function start(){
  applyStatic();renderLangs();loadGemDesc();
  fs();
  if(location.protocol==='file:'){fetch('http://127.0.0.1:8765/',{mode:'no-cors'}).then(()=>location.replace('http://127.0.0.1:8765/')).catch(()=>{});warn(tt('link.runStart'));renderAll();return}
  try{const[a,b,c,d,e]=await Promise.all(['data/items','data/skills','data/world','data/tree','builds'].map(n=>fetch(n==='builds'?'/builds':`/${n}.json`).then(r=>{if(!r.ok)throw 0;return r.json()})));DB={items:a,skills:b,world:c,tree:d};loadBuilds(e)}
  catch{warn(tt('link.oldHelper2'))}
  renderAll();if(!userBuilds().length)showStart();initBuilder();const es=new EventSource('/events');
  es.onopen=()=>{helperOn=true;renderBar()};es.onerror=()=>{helperOn=false;renderBar()};
  es.addEventListener('state',e=>applyState(JSON.parse(e.data)));es.addEventListener('item',e=>handleItem(JSON.parse(e.data).text))}
start();
