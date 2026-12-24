/* ---------- низ ---------- */
const skLvl=k=>Math.max(DB.skills[k]?.lv||1,steps().find(s=>s.skills.includes(k))?.lvl||skillOf(k)?.level||1);
let DI=null;
if(window.poeGetTop)poeGetTop().then(v=>{S.top=!!v;renderBar()}).catch(()=>{});
const dataBadge=()=>DI?`<span class="dv${DI.stale?' old':''}" title="${esc(DI.date?tt('bar.data',{d:DI.date}):'')}">${esc(!DI.app||DI.app==='dev'?'dev':'v'+DI.app)}</span>`:'';
// свежая база скачалась на ходу: страница перечитывает её, когда человек ничего не вводит и не смотрит вердикт
let dataVer=null,dataWait=0;
const idle=()=>!veil&&!['set','start','bld','chars','report'].some(id=>$('#'+id).classList.contains('on'))&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
const reloadIdle=()=>{clearTimeout(dataWait);if(idle())location.reload();else dataWait=setTimeout(reloadIdle,15000)};
const loadInfo=()=>fetch('/data-info').then(r=>r.ok?r.json():null).then(d=>{if(!d)return;DI=d;dataVer??=d.version;renderBar();renderAbout();if(d.version!==dataVer)reloadIdle()}).catch(()=>{});
const updBtn=()=>DI?.update&&window.poeRestart?`<button class="lbtn on" data-a="restart" title="${esc(tt('about.ver',{v:DI.update}))}">${tt('bar.update')}</button>`:'';
// имя в панели: список для быстрого переключения (лог не говорит, что вернулись на старого) и вход на экран персонажей
function charName(){
  const l=myChars(),btn=`<button class="chbtn" data-a="chars" aria-label="${esc(tt('chars.title'))}" title="${esc(tt('chars.title'))}">${gly('men')}</button>`;
  if(l.length<(isNew?1:2))return esc(S.name||tt(isNew?'bar.newChar':'bar.waiting'))+(l.length?btn:'');
  const opt=(v,t,on)=>`<option value="${esc(v)}"${on?' selected':''}>${esc(t)}</option>`;
  return`<select id="charpick" aria-label="${esc(tt('stat.char'))}">${S.name?'':opt('',tt(isNew?'bar.newChar':'bar.waiting'),true)}${l.map(c=>opt(c.name,c.lvl?`${c.name}, ${tt('bar.lvShort',{n:c.lvl})}`:c.name,c.current)).join('')}</select>${btn}`}
function renderBar(){
  const t=totals(),z=Z()[zoneId()],onMap=isMapArea(S.areaId);
  $('#bar').innerHTML=`<div class="lv"><b>${S.lvl}</b><div>${charName()}<small>${[z?zname(z):onMap?mapName(S.areaId):S.zone||S.cls,z?(z.t?tt('bar.town'):tt('bar.enemies',{n:z.l})):onMap&&S.area&&tt('bar.enemies',{n:S.area})].filter(Boolean).map(esc).join(', ')}</small></div></div>
   <div class="sk">${skillIds().filter(k=>DB.skills[k]).map(k=>{const l=skLvl(k),h=S.have[k];return`<button class="${h?'has':l>S.lvl?'no':''}" data-skill="${esc(k)}" aria-label="${esc(skName(k))}" aria-pressed="${!!h}" data-tip="skill:${k}">${im(DB.skills[k].i,'')}${h?'<i>✓</i>':l>S.lvl?`<span>${tt('bar.lvShort',{n:l})}</span>`:''}</button>`}).join('')}</div>
   <div class="rs">${RES.map(k=>`<span style="color:var(--${k})" title="${LBL[k]}">${t[k]}%</span>`).join('')}</div>${proReady?`<div class="seg">${['simple','pro'].map(k=>`<button class="${isPro()===(k==='pro')?'on':''}" data-mode="${k}">${tt('mode.'+k)}</button>`).join('')}</div>`:''}${dataBadge()}${updBtn()}${window.poeSetTop?`<button class="lbtn ${S.top?'on':''}" data-a="top" aria-pressed="${!!S.top}">${tt('bar.top')}</button>`:''}<button class="lbtn ${S.compact?'on':''}" data-a="compact" aria-pressed="${!!S.compact}">${tt('bar.compact')}</button><button class="lbtn" data-a="set"><i class="dot ${helperOn?(gameOn?'on':'wait'):''}" title="${tt(helperOn?(gameOn?'bar.gameOn':'bar.waiting'):'bar.noHelper')}"></i> ${tt('bar.settings')}</button>`}
const TABS={gear:tGear,map:tMap,tree:tTree,stat:tStat,vs:tVs};
let proReady=false;const isPro=()=>proReady&&S.mode==='pro'&&!S.compact;
function renderTab(){if(isPro()){renderPro();return}document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));$('#tab').innerHTML=(TABS[S.tab]||tGear)()}
function hideTip(){$('#tip').style.display='none';$('#tip').k=''}
function renderAll(){renderChars();document.body.classList.toggle('pro',isPro());document.body.classList.toggle('compact',!!S.compact);fs();if(isPro()){$('#tab').innerHTML='';$('#left').innerHTML=''}else{$('#pro').innerHTML='';renderLeft()}renderTab();renderBar();$('#lvl').value=S.lvl;hideTip()}
