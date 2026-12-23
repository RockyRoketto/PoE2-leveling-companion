/* ---------- подсказки ---------- */
// описание умения: русское из данных poe2db; в английском интерфейсе английское из PoB (data/gems.json), если есть
let GEMDESC=null;
const skDesc=k=>I18N.lang==='en'&&GEMDESC?.[k]||DB.skills[k]?.d||'';
async function loadGemDesc(){if(GEMDESC||I18N.lang!=='en')return;try{GEMDESC=Object.fromEntries((await fetch('/data/gems.json').then(r=>r.json())).map(g=>[g.name,g.desc]))}catch{}}
function tipHTML(k){const i=k.indexOf(':'),t=i<0?k:k.slice(0,i),v=k.slice(i+1);
  if(t==='gear')return S.gear[v]&&itemTip(S.gear[v]);if(t==='last')return last&&itemTip(last.it);
  if(t==='node'){const n=nodeInfo(v);return n&&['',`<header>${esc(n.n)}</header>${setOfNode(v)?`<section>${setTag(setOfNode(v))}</section>`:''}<section>${n.d.map(x=>`<div class="m">${esc(x)}</div>`).join('')}</section>`]}
  if(t==='skill'){const s=DB.skills[v],st=steps().find(x=>x.skills.includes(v))||steps().find(x=>x.t.includes(v));return['',`<header>${esc(skName(v))}</header>${skDesc(v)?`<section class="p">${esc(skDesc(v))}</section>`:''}${st?`<section class="f">${R(st.w)}</section>`:''}${srcText(v)&&!S.have[v]?`<section>${tt('now.where')}${srcText(v)}</section>`:''}<section class="${S.have[v]?'ok':'p'}">${S.have[v]?tt('tip.learned')+(gemMin(v)?', '+tt('lvl',{n:gl(v)}):''):tt('tip.notYet',{n:skLvl(v)})}</section>`]}
  if(t==='zone'){const z=Z()[v];return['',`<header>${esc(zname(z))}</header><section>${z.t?tt('tip.town'):tt('lvl',{n:z.l})}${z.w?', '+tt('tip.waypoint'):''}</section>${z.b.length?`<section class="p">${tt('tip.boss')}: <b>${esc(bosses(z).join(', '))}</b></section>`:''}${perm(z).map(o=>`<section class="f">${esc(oname(o))}: ${esc(orew(o).join(', '))}</section>`).join('')}${hinted(v,z).map(o=>`<section>${esc(oname(o))}: ${esc(o.hint)}</section>`).join('')}`]}}
document.addEventListener('mousemove',e=>{const t=e.target.closest?.('[data-tip]'),b=$('#tip');if(!t||drag){hideTip();return}
  if(b.k!==t.dataset.tip){const r=tipHTML(t.dataset.tip);if(!r){hideTip();return}b.k=t.dataset.tip;b.className='tip '+r[0];b.innerHTML=r[1]}b.style.display='block';
  const w=b.offsetWidth,h=b.offsetHeight;b.style.left=Math.max(6,e.clientX+18+w>innerWidth?e.clientX-w-14:e.clientX+18)+'px';b.style.top=Math.max(6,Math.min(innerHeight-h-6,e.clientY+14))+'px'});
