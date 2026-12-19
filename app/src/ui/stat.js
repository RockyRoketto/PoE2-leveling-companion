/* ---------- статы ---------- */
function tStat(){
  const t=totals(),sum={};Object.values(S.gear).forEach(g=>Object.entries(g.stats||{}).forEach(([k,v])=>{if(!RES.includes(k)&&k!=='allres')sum[k]=(sum[k]||0)+v}));
  return`<h3 class="rule">Резисты</h3><div class="dials">${RES.map(k=>`<div class="dial" style="--c:var(--${k});--v:${Math.max(0,Math.min(100,t[k]/S.cap*100))}%"><u><b>${t[k]}%</b></u>${LBL[k]}<small>из ${S.cap}%</small></div>`).join('')}</div>
   <h3 class="rule">С вещей</h3><div class="nums">${Object.entries(sum).map(([k,v])=>`<p><span>${LBL[k]||k}</span><b>${Math.round(v*10)/10}</b></p>`).join('')||'<span class="mu">Пока пусто</span>'}</div>
   <h3 class="rule">${esc(S.name||'Персонаж')}</h3><div class="nums">${[[esc(S.cls||'Класс'),S.lvl+' ур.'],['Смертей',S.deaths||0],['Талантов вкачано',spent()],['Локаций пройдено',S.seen.filter(i=>Z()[i]&&!Z()[i].t).length]].map(([a,b])=>`<p><span>${a}</span><b>${b}</b></p>`).join('')}</div>`}
