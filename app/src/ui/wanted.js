/* Что автор билда советует в слоты (build.gear, из файла .build): уникальная вещь, база, приоритет свойств */
// «Weapon 2», «Offhand 2»: запасной набор оружия
const wantName=slot=>{const set=/^(Weapon|Offhand) 2$/.test(slot);return tt('slot.'+(set?slot.slice(0,-2):slot))+(set?' II':'')};
// только нынешний этап; до первого этапа показываем его
function wantedNow(){const all=build.gear||[],at=Math.max(S.lvl,Math.min(...all.map(g=>g.level)));return all.filter(g=>g.level<=at&&at<=(g.till||100))}
function wantedGear(){
  const l=wantedNow();if(!l.length)return'';
  return`<h3 class="rule">${tt('gear.priority')}</h3><div class="wanted">${l.map(g=>`<div><b>${esc(wantName(g.slot))}</b>${g.level>S.lvl?`<span class="tag">${tt('lvl.from',{n:g.level})}</span>`:''}${g.unique?`<span class="q3">${esc(g.unique)}</span>`:''}${g.base?`<span class="mu">${esc(g.base)}</span>`:''}${g.stats?`<ol>${g.stats.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:''}</div>`).join('')}</div>`}
