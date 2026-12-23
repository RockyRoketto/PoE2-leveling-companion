/* ---------- отчёт: помощник собирает и чистит текст, игрок видит его целиком и отправляет сам ---------- */
let repTimer=0,repBuilt=Promise.resolve(false);
const repPost=(path,body)=>fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:body&&JSON.stringify(body)}).then(r=>{if(!r.ok)throw 0;return r});
const repSay=(k,cls='ok')=>{$('#repOut').className=cls;$('#repOut').textContent=k?tt(k):''};
function buildReport(){
  clearTimeout(repTimer);repTimer=0;
  const req={note:$('#repNote').value,lang:I18N.lang,kind:areaKind(S.areaId,DB?.world.zones),errors:PAGE_ERRORS,names:Object.keys(allChars())};
  return repBuilt=repPost('/report',req).then(r=>r.json()).then(r=>{
    $('#repText').value=r.text;$('#repLong').hidden=$('#repSave').hidden=!r.long;return true})
    .catch(()=>{$('#repText').value='';repSay('rep.err','bad');return false})}
function openReport(){$('#set').classList.remove('on');$('#report').classList.add('on');repSay('');buildReport()}
// перед действием досылаем то, что ещё не попало в текст
const repReady=()=>repTimer?buildReport():repBuilt;
function repCopyText(){
  const t=$('#repText'),old=()=>{t.select();const ok=document.execCommand('copy');t.setSelectionRange(0,0);return ok};
  return navigator.clipboard?.writeText(t.value).then(()=>true,old)??Promise.resolve(old())}
async function reportAction(a){
  if(a==='report')return openReport();
  if(a==='repclose')return $('#report').classList.remove('on');
  if(!await repReady())return repSay('rep.err','bad');
  try{
    if(a==='repcopy'){if(!await repCopyText())throw 0;repSay('rep.copied')}
    else if(a==='repsave'){await repPost('/report/save');repSay('rep.saved')}
    else if(a==='repsend'){await repPost('/report/open');repSay('')}
  }catch{repSay('rep.err','bad')}}
$('#repNote').oninput=()=>{clearTimeout(repTimer);repSay('');repTimer=setTimeout(buildReport,500)};
