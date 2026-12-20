/* ---------- отличия от Дьябло ---------- */
const VS=['skills','supports','passives','ascendancy','res','dmg','spirit','flasks'];
const tVs=()=>`<div class="vs">${VS.map(k=>`<div><h3 class="rule">${tt('vs.'+k)}</h3><p>${tt('vs.'+k+'.t')}</p></div>`).join('')}</div>`;
