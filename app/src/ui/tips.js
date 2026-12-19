/* ---------- подсказки ---------- */
function tipHTML(k){const i=k.indexOf(':'),t=i<0?k:k.slice(0,i),v=k.slice(i+1);
  if(t==='gear')return S.gear[v]&&itemTip(S.gear[v]);if(t==='last')return last&&itemTip(last.it);
  if(t==='node'){const n=nodeInfo(v);return n&&['',`<header>${esc(n.n)}</header><section>${n.d.map(x=>`<div class="m">${esc(x)}</div>`).join('')}</section>`]}
  if(t==='skill'){const s=DB.skills[v],st=steps().find(x=>x.skills.includes(v))||steps().find(x=>x.t.includes(v));return['',`<header>${esc(s.ru)}</header><section class="p">${esc(s.d)}</section>${st?`<section class="f">${R(st.w)}</section>`:''}${srcText(v)&&!S.have[v]?`<section>Где взять: ${srcText(v)}</section>`:''}<section class="${S.have[v]?'ok':'p'}">${S.have[v]?'Выучено'+(gemMin(v)?`, ${gl(v)} уровень`:''):`Ещё не отмечено, доступно с ${skLvl(v)} уровня`}</section>`]}
  if(t==='zone'){const z=Z()[v];return['',`<header>${esc(z.n)}</header><section>${z.t?'Город':z.l+' уровень'}${z.w?', вейпоинт':''}</section>${z.b.length?`<section class="p">Босс: <b>${esc(z.b.join(', '))}</b></section>`:''}${perm(z).map(o=>`<section class="f">${esc(o.n)}: ${esc(o.r.join(', '))}</section>`).join('')}`]}}
document.addEventListener('mousemove',e=>{const t=e.target.closest?.('[data-tip]'),b=$('#tip');if(!t||drag){hideTip();return}
  if(b.k!==t.dataset.tip){const r=tipHTML(t.dataset.tip);if(!r){hideTip();return}b.k=t.dataset.tip;b.className='tip '+r[0];b.innerHTML=r[1]}b.style.display='block';
  const w=b.offsetWidth,h=b.offsetHeight;b.style.left=Math.max(6,e.clientX+18+w>innerWidth?e.clientX-w-14:e.clientX+18)+'px';b.style.top=Math.max(6,Math.min(innerHeight-h-6,e.clientY+14))+'px'});
