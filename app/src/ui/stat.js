/* ---------- статы ---------- */
function tStat(){
  const t=totals(),sum={};Object.values(S.gear).forEach(g=>Object.entries(g.stats||{}).forEach(([k,v])=>{if(!RES.includes(k)&&k!=='allres')sum[k]=(sum[k]||0)+v}));
  return`<h3>Резисты</h3><div>${RES.map(k=>`<div class="rb"><span>${LBL[k]}</span><u><i style="width:${Math.max(0,Math.min(100,t[k]/S.cap*100))}%;background:var(--${k})"></i></u><b>${t[k]}% / ${S.cap}</b></div>`).join('')}</div>
   <h3>С вещей</h3><div class="nums">${Object.entries(sum).map(([k,v])=>`<span>${LBL[k]||k}</span><b>${Math.round(v*10)/10}</b>`).join('')||'<span class="mu">Пока пусто</span>'}</div>
   <h3>${esc(S.name||'Персонаж')}</h3><div class="nums"><span>${esc(S.cls||'Класс')}</span><b>${S.lvl} ур.</b><span>Смертей</span><b>${S.deaths||0}</b><span>Талантов вкачано</span><b>${spent()}</b><span>Локаций пройдено</span><b>${S.seen.filter(i=>Z()[i]&&!Z()[i].t).length}</b></div>`}
