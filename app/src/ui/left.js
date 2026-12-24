/* ---------- слева ---------- */
function doNow(){ // всё, что можно сделать прямо сейчас, по важности
  // в эндгейме вместо локаций и наград кампании идёт следующий шаг цепочки
  const end=inEnd(),A=end?chainCard():[],q=rest(),id=zoneId(),z=end?null:Z()[id],nz=nextZone(),f=free();
  // по карточке на общие узлы и на каждый набор оружия
  const can=readyNow(q);for(const x of can.filter((x,i)=>can.findIndex(y=>y.s===x.s)===i)){const i=nodeInfo(x.n),n=q.filter(y=>y.t===x.t&&y.s===x.s).length,m=twoSets()?can.filter(y=>y.s===x.s).length:f;
    A.push({kick:(m>1?tt('now.points',{n:m}):tt('now.point1'))+setTag(x.s),t:esc(i.n),w:`<span class="gain">${esc(i.d.join(', '))}</span>${n>1?`<br>${esc(tt('now.until',{name:nodeInfo(x.t).n,n}))}`:''}`,ic:im(i.i,'ic r'),at:'data-tab="tree"',b:tt('btn.onTree'),tip:'node:'+x.n})}
  const rew=(zi,o,far)=>({kick:far?esc(tt('now.missed',{zone:zname(Z()[zi])})):tt(verb(o)==='kill'?'now.bossHere':'now.here'),t:tt('verb.'+verb(o))+': '+esc(oname(o)),w:tt('now.reward',{r:`<span class="gain">${esc(orew(o).join(', '))}</span>`})+(hintOf(zi,o.e||o.n)?`<br>${esc(hintOf(zi,o.e||o.n))}`:''),ic:glIc(verb(o)==='kill'?'boss':'drop'),at:`data-got="${esc('b|'+zi+'|'+o.n)}"`,b:tt(verb(o)==='kill'?'btn.killed':'btn.found')});
  const open=i=>Z()[i]?perm(Z()[i]).filter(o=>!S.got['b|'+i+'|'+o.n]).map(o=>[i,o]):[];
  if(z)A.push(...open(id).map(([i,o])=>rew(i,o)));
  // боссы и места этой зоны без постоянной награды: только подсказка
  const paid=z?perm(z).map(o=>o.n):[];
  if(z)A.push(...hinted(id,z).filter(o=>!paid.includes(o.n)&&!S.got['b|'+id+'|'+o.n]).map(o=>({kick:tt(verb(o)==='kill'?'now.bossHere':'now.here'),t:tt('verb.'+verb(o))+': '+esc(oname(o)),w:esc(o.hint),ic:glIc(verb(o)==='kill'?'boss':'drop'),at:`data-got="${esc('b|'+id+'|'+o.n)}"`,b:tt(verb(o)==='kill'?'btn.killed':'btn.found')})));
  const inGems=s=>{const k=s.skills;return gemsOn()&&k.length&&k.every(gemMin)}; // про них говорит блок камней
  A.push(...steps().filter(s=>!isLoot(s)&&!isDone(s)&&!inGems(s)&&s.lvl<=S.lvl&&(s.lvl>=S.lvl-8||/gem|ascendancy/.test(s.kind))).map(s=>({kick:s.lvl<S.lvl-8?tt('now.missedLvl',{n:s.lvl}):kick(s.kind),t:R(s.t),w:R(s.w)+s.skills.filter(srcText).map((k,i,a)=>`<br>${a.length>1?skName(k)+': ':tt('now.where')}${srcText(k)}`).join(''),ic:stepIcon(s),at:`data-done="${esc(s.k)}"`,b:tt(s.kind==='gem'?'btn.learned':'btn.done'),tip:firstSkill(s)&&'skill:'+firstSkill(s)})));
  if(nz)A.push({kick:tt('now.next'),t:esc(zname(Z()[nz])),w:tt('lvl',{n:Z()[nz].l})+(Z()[nz].b.length?', '+esc(tt('now.boss',{name:bosses(Z()[nz])[0]})):''),ic:glIc('zones'),at:'data-tab="map"',b:tt('btn.onMap'),tip:'zone:'+nz});
  if(!end)A.push(...S.seen.filter(i=>i!==id).flatMap(open).map(([i,o])=>rew(i,o,1)));
  return A}
function renderLeft(){
  const A=doNow(),[a,...more]=A,tip=x=>x.tip?`data-tip="${esc(x.tip)}"`:'';
  let h='';
  h+=a?`<div class="now"><div class="hero" ${tip(a)}>${a.ic}<div><span class="kick">${a.kick}</span><h1>${a.t}</h1></div></div><div class="why">${a.w}</div><div class="act"><button class="gbtn" ${a.at}>${a.b}</button></div></div>`:`<div class="now"><div class="hero"><h1>${tt('now.idle')}</h1></div></div>`;
  if(inEnd())h+=whereHere();
  if(more.length)h+=`<div class="sec"><h2>${tt('sec.more')}</h2>${more.slice(0,4).map(x=>`<div class="ln" ${tip(x)}>${x.ic}<div><span class="tag">${x.kick}</span><b>${x.t}</b><span class="mu">${x.w}</span></div><button class="lbtn" ${x.at}>${x.b}</button></div>`).join('')}</div>`;
  if(gemsOn()&&gemSide){const x=gemAdvice(gemSide.type,gemSide.l);h+=`<div class="sec"><h2>${tt('sec.gem')}</h2><div class="ln">${im(GEM_IC[gemSide.type])}<div><span class="tag">${tt('gem.'+gemSide.type)}${gemSide.l?', '+tt('lvl',{n:gemSide.l}):''}</span><b>${esc(x.t)}</b><span class="mu">${esc(x.w)}</span></div>${gemBtn(x,'lbtn')||`<button class="lbtn" data-a="gemx">${tt('btn.ok')}</button>`}</div></div>`}
  const loot=steps().filter(s=>isLoot(s)&&!isDone(s)&&s.lvl<=S.lvl+5);
  const tips=advice().slice(0,Math.max(0,2-loot.length));
  if(loot.length||tips.length)h+=`<div class="sec"><h2>${tt('sec.loot')}</h2>${loot.slice(0,2).map(s=>`<div class="ln">${stepIcon(s)}<div><b>${R(s.t)}</b><span class="mu">${R(s.w)}</span></div><button class="lbtn" data-done="${esc(s.k)}">${tt('btn.have')}</button></div>`).join('')}${tips.map(adviceRow).join('')}</div>`;
  const q=rest(),soon=steps().filter(s=>!isLoot(s)&&!isDone(s)&&s.lvl>S.lvl&&s.lvl<=S.lvl+(innerHeight/S.font>52?16:8)).slice(0,innerHeight/S.font>52?4:2);let l='';
  if(q[0]&&!readyNow(q).length){const i=nodeInfo(q[0].n);l+=`<div class="ln" data-tip="node:${q[0].n}">${im(i.i,'ic r')}<div><span class="tag">${tt('soon.node',{n:q[0].lvl})}${setTag(q[0].s)}</span><b>${esc(i.n)}</b><span class="mu">${esc(i.d.join(', '))}</span></div></div>`}
  l+=soon.map(x=>`<div class="ln">${stepIcon(x)}<div><span class="tag">${tt('lvl',{n:x.lvl})}${kick(x.kind)?', '+kick(x.kind).toLowerCase():''}</span><b>${R(x.t)}</b></div></div>`).join('');
  if(l)h+=`<div class="sec"><h2>${tt('sec.soon')}</h2><div class="soon">${l}</div></div>`;
  $('#left').innerHTML=h;fitTitle()}
// длинное слово в крупном заголовке: уменьшаем шрифт, а не рвём посреди слова (разрыв остаётся крайним случаем из CSS)
function fitTitle(){const h=$('#left .hero h1');if(!h)return;
  h.style.fontSize='';h.style.overflowWrap='normal';
  let s=parseFloat(getComputedStyle(h).fontSize);const min=s*.6;
  while(h.scrollWidth>h.clientWidth&&s>min)h.style.fontSize=--s+'px';
  h.style.overflowWrap=''}
addEventListener('resize',fitTitle);
