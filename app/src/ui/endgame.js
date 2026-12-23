/* ---------- эндгейм: шаг цепочки, где я, вкладка «Карта» ---------- */
const emap=id=>DB.end?.maps?.[id];
// имя карты: из данных; незнакомую называет лог на языке игры, иначе виден только её id
const mapName=id=>{const m=emap(id);return m?I18N.lang==='en'?m.en:m.ru||m.en:id===S.areaId&&S.zone||id.replace(/^Map/,'')};
const chainNow=()=>chainState(DB.end?.chain||[],[...(S.mapIds||[]),S.areaId].filter(Boolean),
  Object.fromEntries((DB.end?.chain||[]).map(s=>[s.k,S.got['e|'+s.k]])));
const stepName=s=>s.ids?.length?mapName(s.ids.at(-1)):tt('end.first');
const stepKills=s=>!s.ids||s.ids.some(i=>emap(i)?.boss);
const stepInfo=s=>[s.lv&&tt('bar.lvShort',{n:s.lv}),s.tier&&tt('end.need',{n:s.tier}),s.ids?.some(i=>emap(i)?.once)&&tt('end.once')].filter(Boolean).join(', ');
// карточка следующего шага для «что делать сейчас»
function chainCard(){
  const s=chainNow().find(x=>!x.done);
  return s?[{kick:tt(s.here?'end.active':'end.next'),t:esc(stepName(s)),w:esc(stepInfo(s)),ic:glIc(stepKills(s)?'boss':'zones'),at:`data-got="e|${s.k}"`,b:tt(stepKills(s)?'btn.killed':'btn.done'),tip:''}]:[]}
function whereHere(){
  const id=S.areaId,kind=areaKind(id,Z()),run=S.maps?.at(-1),on=(kind==='map'||kind==='boss')&&run?.id===id;
  const trial=DB.end?.trials?.find(t=>t.ids.some(p=>id?.startsWith(p)));
  const name=on?mapName(id):trial?I18N.lang==='en'?trial.en:trial.ru||trial.en:S.zone||'';
  const tier=on?mapTier(id,run.level):0;
  const info=[on&&tt('bar.lvShort',{n:run.level}),tier&&tt('end.tier',{n:tier}),on&&tt('end.deaths',{n:run.deaths}),
    tt('end.session',{n:S.mapCount||0})].filter(Boolean).join(', ');
  return`<div class="sec"><h2>${tt('end.where')}</h2><div class="ln">${glIc('zones')}<div><b>${esc(name)}</b><span class="mu">${esc(info)}</span>${on&&emap(id)?.once?`<span class="tag">${tt('end.once')}</span>`:''}</div></div></div>`}
function tEnd(){
  const chain=chainNow().map(s=>`<button class="ln ${s.done?'got':''}" data-got="e|${s.k}"><span class="box">✓</span><div><b>${esc(stepName(s))}</b><span class="mu">${esc([!s.done&&s.here&&tt('end.active'),stepInfo(s)].filter(Boolean).join(', '))}</span></div></button>`).join('');
  const rows=[...(S.maps||[])].reverse().slice(0,12).map(m=>{const t=mapTier(m.id,m.level);
    return`<p><span>${esc(mapName(m.id))}</span><b>${esc([tt('bar.lvShort',{n:m.level}),t&&tt('end.tier',{n:t}),m.deaths&&tt('end.deathsShort',{n:m.deaths})].filter(Boolean).join(', '))}</b></p>`}).join('');
  return`${chain?`<div style="flex:none"><h3 class="rule">${tt('end.chain')}</h3><div class="two tight">${chain}</div></div>`:''}${rows?`<div style="flex:none"><h3 class="rule">${tt('end.recent')}</h3><div class="nums">${rows}</div></div>`:''}`}
