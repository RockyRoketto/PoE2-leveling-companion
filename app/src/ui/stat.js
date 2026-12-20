/* ---------- статы ---------- */
function tStat(){
  const t=totals(),sum={};Object.values(S.gear).forEach(g=>Object.entries(g.stats||{}).forEach(([k,v])=>{if(!RES.includes(k)&&k!=='allres')sum[k]=(sum[k]||0)+v}));
  return`<h3 class="rule">${tt('stat.res')}</h3><div class="dials">${RES.map(k=>`<div class="dial" style="--c:var(--${k});--v:${Math.max(0,Math.min(100,t[k]/S.cap*100))}%"><u><b>${t[k]}%</b></u>${LBL[k]}<small>${tt('stat.of',{n:S.cap})}</small></div>`).join('')}</div>
   <h3 class="rule">${tt('stat.gear')}</h3><div class="nums">${Object.entries(sum).map(([k,v])=>`<p><span>${LBL[k]||k}</span><b>${Math.round(v*10)/10}</b></p>`).join('')||'<span class="mu">'+tt('stat.empty')+'</span>'}</div>
   <h3 class="rule">${esc(S.name||tt('stat.char'))}</h3><div class="nums">${[[esc(S.cls||tt('stat.class')),tt('bar.lvShort',{n:S.lvl})],[tt('stat.deaths'),S.deaths||0],[tt('stat.passives'),spent()],[tt('stat.zones'),S.seen.filter(i=>Z()[i]&&!Z()[i].t).length]].map(([a,b])=>`<p><span>${a}</span><b>${b}</b></p>`).join('')}</div>`}
