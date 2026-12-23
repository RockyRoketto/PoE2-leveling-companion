/* Конструктор: разметка. Состояние B и действия в ui/builder.js, модель в core/builder.js */
const FACE={Warrior:'Boneshatter',Ranger:'Lightning Arrow',Huntress:'Whirling Slash',Mercenary:'Explosive Shot',Duelist:'Engage',Shadow:'Ethereal Knives',Witch:'Contagion',Sorceress:'Arc',Monk:'Tempest Flurry',Druid:'Volcano'};
const CLS_COL={Warrior:'#6b2a1c',Ranger:'#2f5a25',Huntress:'#4d5a1f',Mercenary:'#6a4a1a',Duelist:'#6e1f3a',Shadow:'#33304f',Witch:'#4a2560',Sorceress:'#1f4470',Monk:'#1f5a58',Druid:'#5a3a22'};
const B_STEPS=['cls','asc','main','sup','more','pass','wep','done'],B_PROFILES=['melee','ranged','spell','minion','flask'];
const bim=(f,c='')=>f?`<img class="b-im ${c}" alt="" src="/data/icons/${esc(f)}.webp">`:`<span class="b-im ${c}"></span>`;
const gemOf=n=>B.cat?.by(n)||B.cat?.by(n,true),gname=g=>g?gemName(g):'';
const face=c=>B.cat?.by(FACE[c])?.i||'';
const bTile=(act,x,label,pic,on,st='')=>`<button class="b-tile ${on?'on':''}" data-b="${act}" data-x="${esc(x)}" style="${st}">${pic}<span>${esc(label)}</span></button>`;
const clsTiles=cur=>BUILD_CLASSES().map(c=>bTile('cls',c,className(c),bim(face(c)),cur===c,`--k:${CLS_COL[c]}`)).join('');
const bTitle=()=>{const d=B.d,s=d.ui.step,k=d.skills[d.ui.cur];return s==='sup'&&k?tt('bld.step.sup')+': '+esc(gname(gemOf(k.id))||k.id):tt('bld.step.'+s)};
const mini=k=>k.sup.filter(Boolean).map(n=>bim(gemOf(n)?.i)).join('');
const nodeName=id=>{const t=nodeText(id,B.d.cls,DB.tree);return t?t.n:String(id)};
const pts=()=>passiveCost(B.d,DB.tree);
const setsInfo=p=>p.sets[0]||p.sets[1]?p.sets.map((n,i)=>`, ${WSET_NAME[i+1]}: ${n>WSET_MAX?`<b class="bad">${n}</b>`:n}/${WSET_MAX}`).join(''):'';
/* ---------- лист билда слева ---------- */
function sheetLine(step,ic,lab,val,{c='',cur=false,html=''}={}){
  return`<button class="b-ln ${cur?'cur':''} ${val||html?'':'no'}" data-b="go" data-x="${step}" data-c="${c}" ${canGo(step)?'':'disabled'}>${ic||bim('')}<span><small>${lab}</small><b>${val||tt('bld.none')}</b>${html}</span></button>`}
function sheet(){
  const d=B.d,s=d.ui.step,none=!d.cls,p=pts(),w=WEAPONS.find(x=>x[0]===d.weapon);
  const sk=d.skills.map((k,i)=>{const g=gemOf(k.id);
    return`<button class="b-ln ${s==='sup'&&d.ui.cur===i?'cur':''}" data-b="skill" data-c="${i}">${bim(g?.i)}<span><small>${tt(k.main?'bld.mainSkill':'bld.skill')}, ${tt('bld.fromLvl',{n:k.level})}</small><b>${esc(gname(g)||k.id)}</b><span class="b-mini">${mini(k)}</span></span></button>`}).join('');
  return`<section class="pan b-col b-sheet"><h2>${none?tt('bld.sheet'):esc(shownName(d,B.cat||{by:()=>null}))}</h2>
  ${sheetLine('cls',d.cls&&bim(face(d.cls)),tt('bld.step.cls'),d.cls&&className(d.cls),{cur:s==='cls'})}
  ${sheetLine('asc','',tt('bld.step.asc'),d.asc&&esc(ascName(d.asc)),{cur:s==='asc',html:ascPicked()?`<small>${ascPicked()}</small>`:''})}
  ${sk||sheetLine('main','',tt('bld.mainSkill'),'',{cur:s==='main'})}
  ${d.skills.length?`<button class="b-ln no ${s==='more'?'cur':''}" data-b="go" data-x="more"><span><b>${tt('bld.addSkill')}</b></span></button>`:''}
  ${sheetLine('pass','<i class="b-dia"></i>',d.goals.length?tt('bld.passives')+', '+tt('bld.points',{n:p.points})+setsInfo(p):tt('bld.passives'),d.goals.map(nodeName).join(', '),{cur:s==='pass'})}
  ${sheetLine('wep',w&&bim(w[1],'sq'),tt('bld.weapon'),w&&tt('weapon.'+w[0]),{cur:s==='wep'})}
  <span class="b-sp"></span><button class="gbtn" data-b="fin" ${draftReady(d)?'':'disabled'}>${tt('bld.toTracker')}</button></section>`}
const ascPicked=()=>(B.d.nodes||[]).map(id=>esc(ascNode(DB.tree,B.d.asc,id)?.n||id)).join(', ');
const ascPts=()=>ascRoute(DB.tree,B.d.asc,B.d.nodes||[]).points;
/* ---------- списки ---------- */
const lvlOf=g=>g.tier>0?GEM_REQ[g.tier]||1:1;
function gemRow(g,act,on,x={}){
  const sub=I18N.lang==='ru'&&g.ru?g.en:g.tags;
  return`<button class="b-gem ${on?'on':''} ${x.maybe?'maybe':''} ${x.cur?'cur':''}" data-b="${act}" data-x="${esc(g.en)}">${bim(g.i)}<span><b>${esc(gname(g))}</b><small>${esc(sub)}</small></span>${g.support?'':`<span class="b-num">${lvlOf(g)}<small>${tt('bld.lvShort')}</small></span>`}</button>`}
const noMatch=()=>`<div class="mu">${tt('bld.noMatch')}</div>`;
// узлы класса: поиск по имени и описанию в текущем языке, индекс один раз на класс и язык
let NODE_IX={};
function nodeRows(){
  const d=B.d,key=d.cls+I18N.lang;
  if(!NODE_IX[key]){const list=nodeChoices(d.cls,DB.tree).map(n=>({...n,t:nodeText(n.id,d.cls,DB.tree)})).filter(n=>n.t);
    NODE_IX={[key]:{list,ix:searchIndex(list,n=>[n.t.n,DB.tree.en[n.id][0]],n=>n.t.d)}}}
  const{list,ix}=NODE_IX[key],l=B.q?searchFind(ix,B.q,80):list.slice(0,80);
  return l.map(n=>`<button class="b-gem ${d.goals.includes(n.id)?'on':''}" data-b="goal" data-x="${n.id}">${n.t.i?bim(n.t.i):`<i class="b-dia ${n.key?'key':''}"></i>`}<span><b>${esc(n.t.n)}</b><small>${n.t.d.slice(0,3).map(esc).join('<br>')}</small></span><span class="b-num">${n.steps}<small>${tt('bld.ptShort')}</small></span></button>`).join('')||noMatch()}
function listHtml(){
  const d=B.d,s=d.ui.step,k=d.skills[d.ui.cur];
  if(!B.cat)return`<div class="mu">…</div>`;
  if(s==='pass')return nodeRows();
  if(s==='sup'&&k){const here=k.sup[d.ui.sock];
    return supportChoices(B.cat,k.id,B.q,B.maybe).map(([g,f])=>gemRow(g,'sup',k.sup.includes(g.en),{maybe:f===SUP_MAYBE,cur:g.en===here})).join('')||noMatch()}
  const used=d.skills.map(x=>x.id);
  return skillChoices(B.cat,d.cls,B.q,B.all).slice(0,150).map(g=>gemRow(g,'skill',used.includes(g.en)&&(s==='more'||d.skills[mainOf(d)].id===g.en))).join('')||noMatch()}
const toggle=(act,x,label,on)=>`<button class="lbtn ${on?'on':''}" data-b="${act}" data-x="${x}" aria-pressed="${!!on}">${esc(label)}</button>`;
function finder(){
  const s=B.d.ui.step,sk=s==='main'||s==='more';
  const tg=sk?toggle('all',0,className(B.d.cls),!B.all)+toggle('all',1,tt('bld.allClasses'),B.all):s==='sup'?toggle('maybe',B.maybe?0:1,tt('bld.maybe'),B.maybe):'';
  return`<div class="b-row"><input class="b-q" id="bq" value="${esc(B.q)}" placeholder="${esc(tt('bld.search'))}" aria-label="${esc(tt('bld.search'))}" autocomplete="off" spellcheck="false">${tg}${s==='sup'||s==='more'?toggle('quick',0,tt('bld.quick'),B.quickOn):''}</div>
  ${B.quickOn&&(s==='sup'||s==='more')?quickBox():''}<div class="b-scr"><div class="b-gems" id="blist">${listHtml()}</div></div>`}
function quickBox(){const o=B.quickOut;
  return`<div class="b-quick"><textarea id="bquick" rows="2" placeholder="${esc(tt('bld.quickIn'))}" aria-label="${esc(tt('bld.quickIn'))}"></textarea><button class="lbtn" data-b="quickgo">${tt('bld.quickAdd')}</button>
  ${o?o.unknown.map(u=>`<div class="b-miss">${esc(u.text)}${u.hint?` <button class="lbtn" data-b="${B.d.ui.step==='sup'?'sup':'skill'}" data-x="${esc(u.hint.en)}">${tt('bld.maybeName',{name:esc(gname(u.hint))})}</button>`:''}</div>`).join(''):''}</div>`}
/* ---------- кольцо саппортов ---------- */
const RING=[[50,10],[88,38],[74,86],[26,86],[12,38]];
function ring(){
  const d=B.d,k=d.skills[d.ui.cur],g=k&&gemOf(k.id);
  return`<div class="b-ring"><div><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${RING.map(p=>`<path d="M50 50L${p[0]} ${p[1]}"/>`).join('')}</svg>
  <button class="b-sock big" style="left:50%;top:50%" data-b="go" data-x="${k?.main?'main':'more'}" aria-label="${esc(gname(g))}">${g?bim(g.i,'f'):'+'}</button>
  ${RING.map((p,i)=>{const n=k?.sup[i],sg=n&&gemOf(n);return`<button class="b-sock ${i===d.ui.sock?'cur':''}" style="left:${p[0]}%;top:${p[1]}%" data-b="sock" data-x="${i}" aria-label="${esc(sg?gname(sg):tt('bld.socket',{n:i+1}))}" title="${esc(sg?gname(sg):tt('bld.socket',{n:i+1}))}" aria-pressed="${i===d.ui.sock}">${sg?bim(sg.i,'f'):'+'}</button>`}).join('')}</div></div>`}
function skillBar(){
  const d=B.d,i=d.ui.cur,k=d.skills[i];if(!k)return'';
  const b=(a,l,t,dis)=>`<button class="lbtn" data-b="${a}" aria-label="${esc(t)}" title="${esc(t)}" ${dis?'disabled':''}>${l}</button>`;
  return`<div class="b-bar">${b('lvl-','−',tt('bld.lvLess'))}<span class="b-lv">${tt('bld.lvl',{n:k.level})}</span>${b('lvl+','+',tt('bld.lvMore'))}${b('main','★',tt('bld.makeMain'),k.main)}${b('up','▲',tt('bld.up'),i===0)}${b('down','▼',tt('bld.down'),i===d.skills.length-1)}${b('del','✕',tt('bld.remove'))}</div>`}
/* ---------- шаги ---------- */
const weapTiles=()=>WEAPONS.map(([k,i])=>bTile('wep',k,tt('weapon.'+k),bim(i,'sq'),B.d.weapon===k)).join('');
function profiles(){const d=B.d,m=d.skills[mainOf(d)],eff=d.weights||(m&&guessWeights(gemOf(m.id)))||'';
  return`<div class="b-row">${B_PROFILES.map(p=>toggle('prof',p,tt('bld.prof.'+p),eff===p)).join('')}</div>`}
function goalChips(){const g=B.d.goals;if(!g.length)return'';
  return`<div class="b-chips">${g.map((id,i)=>`<span class="b-chip"><b>${i+1}</b> ${esc(nodeName(id))}${isKeystone(id,DB.tree)?'':`<button class="ws ws${goalSet(B.d,id)}" data-b="gset" data-x="${id}" title="${esc(tt('bld.wset'))}" aria-label="${esc(tt('bld.wset')+': '+WSET_NAME[goalSet(B.d,id)])}">${WSET_NAME[goalSet(B.d,id)]}</button>`}<button data-b="gup" data-x="${i}" aria-label="${esc(tt('bld.up'))}" ${i?'':'disabled'}>◀</button><button data-b="gdown" data-x="${i}" aria-label="${esc(tt('bld.down'))}" ${i<g.length-1?'':'disabled'}>▶</button><button data-b="goal" data-x="${id}" aria-label="${esc(tt('bld.remove'))}">✕</button></span>`).join('')}</div>`}
function summary(){const d=B.d;
  return`<div class="b-sum">${d.skills.map(k=>{const g=gemOf(k.id);return`<div class="b-gem">${bim(g?.i)}<span><b>${esc(gname(g)||k.id)}</b><small>${k.sup.filter(Boolean).map(n=>esc(gname(gemOf(n))||n)).join(', ')||tt('bld.noSup')}</small></span><span class="b-num">${k.level}<small>${tt('bld.lvShort')}</small></span></div>`}).join('')}
  ${d.goals.map(id=>{const t=nodeText(id,d.cls,DB.tree);return`<div class="b-gem"><i class="b-dia"></i><span><b>${esc(t?.n||id)}</b>${setTag(goalSet(d,id))}<small>${(t?.d||[]).slice(0,2).map(esc).join('<br>')}</small></span></div>`}).join('')}</div>`}
function tplRow(){const l=templates();if(!l.length)return'';
  return`<div class="b-row b-tpl"><span class="mu">${tt('bld.templates')}</span>${l.map((t,i)=>`<button class="lbtn" data-b="tpl" data-x="${i}">${esc(loc(t.name))}</button>`).join('')}</div>`}
function stepBody(){
  const d=B.d,s=d.ui.step;
  if(s==='cls')return`<div class="b-scr"><div class="b-tiles">${clsTiles(d.cls)}</div></div>${d.cls?'':tplRow()}`;
  if(s==='asc')return ascBody();
  if(s==='wep')return`<div class="b-scr"><div class="b-tiles low">${weapTiles()}</div>${profiles()}</div>`;
  if(s==='pass')return goalChips()+finder();
  if(s==='done')return`<div class="b-scr b-col" style="padding:4px"><input class="b-q" id="bname" aria-label="${esc(tt('bld.name'))}" value="${esc(shownName(d,B.cat||{by:()=>null}))}" maxlength="${GUIDE_NAME_MAX}">${summary()}</div>`;
  if(s==='sup')return`<div class="b-rs"><div class="b-col">${ring()}${skillBar()}</div><div class="b-col">${finder()}</div></div>`;
  return finder()}
function ascBody(){const d=B.d,list=ascChoices(DB.tree,d.asc,d.nodes||[]),max=ascMax(DB.tree),pts=list.length?ascPts():0;
  const tiles=`<div class="b-tiles ${ASC_OF[d.cls].length===3?'n3':'n2'} ${list.length?'low':''}">${ASC_OF[d.cls].map(a=>bTile('asc',a,ascName(a),'',d.asc===a,`--k:${CLS_COL[d.cls]}`)).join('')}</div>`;
  const rows=list.map(c=>{const n=ascNode(DB.tree,d.asc,c.id),full=!c.on&&pts+c.add>max&&!DB.tree.asc[d.asc].nodes[c.id].p;
    return`<button class="b-gem ${c.on?'on':''}" data-b="anode" data-x="${c.id}" ${full?'disabled':''}><i class="b-dia"></i><span><b>${esc(n.n)}</b><small>${n.d.slice(0,3).map(esc).join('<br>')}</small></span><span class="b-num">${c.on?'✓':c.add}<small>${c.on?'':tt('bld.ptShort')}</small></span></button>`}).join('');
  return`<div class="b-scr">${tiles}${rows?`<div class="b-gems">${rows}</div>`:''}<button class="lbtn" style="margin-top:1rem" data-b="asc" data-x="">${tt('bld.noAsc')}</button></div>`}
function navInfo(){const d=B.d,s=d.ui.step,k=d.skills[d.ui.cur];
  if(s==='sup'&&k)return tt('bld.picked',{n:filledSockets(k),m:k.sup.length});
  if(s==='asc'&&d.nodes?.length)return tt('bld.points',{n:ascPts()})+' / '+ascMax(DB.tree);
  if(s==='more')return tt('bld.skillsN',{n:d.skills.length});
  if(s==='pass'){const p=pts();return p.points?tt('bld.pointsAt',{n:p.points,lvl:p.level})+setsInfo(p)+(p.lost.length?', '+tt('bld.lost',{n:p.lost.length}):''):''}
  return''}
function nav(){const d=B.d,s=d.ui.step,i=B_STEPS.indexOf(s);
  const last=s==='done',more=s==='done'?`<button class="lbtn" data-b="tplsave">${tt('bld.saveTpl')}</button><button class="lbtn" data-b="copy">${tt('bld.copy')}</button>`:'';
  return`<div class="b-row"><button class="lbtn" data-b="back">${tt(i?'bld.back':'bld.exit')}</button><span class="b-sp"></span>${more}<span class="mu">${navInfo()}</span>${last?`<button class="gbtn" data-b="fin" ${draftReady(d)?'':'disabled'}>${tt('bld.toTracker')}</button>`:`<button class="gbtn" data-b="next" ${canGo(B_STEPS[i+1])?'':'disabled'}>${tt('bld.next')}</button>`}</div>`}
const canGo=s=>!!B.d&&(s==='cls'||!!B.d.cls&&(!['main','sup','more','pass','wep','done'].includes(s)||s==='main'||B.d.skills.length>0));
function bldHtml(){return`<div class="b-two">${sheet()}<section class="pan b-col"><h1>${bTitle()}</h1>${stepBody()}${nav()}</section></div>`}
function startPanel(){
  const r=B.saved&&B.saved.cls;
  return`<h1>${tt('bld.new')}</h1>${r?`<button class="b-resume" data-b="resume"><b>${tt('bld.resume')}</b><span>${esc(shownName(B.saved,B.cat||{by:()=>null}))}</span></button>`:''}<div class="b-scr"><div class="b-tiles">${clsTiles('')}</div></div>${tplRow()}`}
