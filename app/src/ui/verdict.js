/* ---------- оценка предмета ---------- */
function judge(it){
  const slot=slotOf(it),cls=it.cls.toLowerCase(),need=+(it.lines.join('\n').match(/(?:Требу|Requires)[^\n]*?(?:[Уу]ров|Level)[^\d\n]*(\d+)/)||[])[1]||0;
  if(/ловуш|trap/.test(cls))return{it,slot,c:'bad',big:tt('v.no'),why:tt('v.trap'),can:false};
  if(!SLOTS.includes(slot))return{it,slot,c:'mu',big:tt('v.notGear'),why:esc(it.cls),can:false};
  let key=slot;if(slot==='Ring'){const a=S.gear['Ring 1'],b=S.gear['Ring 2'];key=!a?'Ring 1':!b?'Ring 2':score(a)<=score(b)?'Ring 1':'Ring 2'}
  if(OFF.includes(slot))key=OFF.find(x=>S.gear[x])||slot;
  const cur=S.gear[key],net=score(it)-(cur?score(cur):0)+resGain(it,key)*1.5*resK(),txt=it.lines.join();
  const bw=slot==='Weapon'&&build.weapon,wc=bw&&WEAPON[bw.class];
  let big,c,can=true;const d=[];
  if(Object.values(S.gear).some(g=>g.lines&&g.lines.join()===txt))return{it,slot:key,c:'mu',big:tt('v.already'),why:'',can:false};
  if(bw&&bw.until&&skillDone(bw.until)){big=tt('v.no');c='bad';d.push(esc(loc(bw.why)))}
  else if(wc&&!wc[0].test(cls)){big=tt('v.notYours');c='bad';d.push(tt('v.needWeapon',{w:tt('weapon.'+bw.class)}))}
  else if(need>S.lvl){big=tt('v.early',{n:need});c=net>15?'ok':'mu';d.push(tt(net>15?'v.hold':'v.notWorse'))}
  else if(!cur){big=tt('v.wear');c='ok';d.push(tt('v.empty'))}
  else if(net>15){big=tt('v.wear');c='ok'}else if(net<-15){big=tt('v.drop');c='bad'}else{big=tt('v.same');c='mu'}
  const wt=k=>W()[k]||0,ks=new Set([...Object.keys(it.stats),...Object.keys(cur?.stats||{})]);
  d.push(...[...ks].map(k=>[k,(it.stats[k]||0)-(cur?.stats?.[k]||0)]).filter(x=>Math.abs(x[1])>=.5).sort((x,y)=>Math.abs(y[1]*wt(y[0]))-Math.abs(x[1]*wt(x[0]))).slice(0,4).map(([k,v])=>`<span class="${v>0?'ok':'bad'}">${LBL[k]||k} ${v>0?'+':'−'}${Math.round(Math.abs(v)*10)/10}</span>`));
  return{it,slot:key,cur,c,big,can,why:d.join(', ')}}
function handleItem(txt){
  gemV=gemDrop(txt);if(gemV){gemSide=gemV;if(!isPro())renderLeft();veil=true;log(`${tt('v.gemLog')}: ${gemAdvice(gemV.type,gemV.l).t}`);hideTip();drawVeil();clearTimeout(veilT);veilT=setTimeout(()=>{veil=false;drawVeil()},25000);return}
  const it=parseItem(txt);sendLearn(it);last=judge(it);veil=true;log(`${it.name}: ${last.big}`);hideTip();drawVeil();renderTab();
  clearTimeout(veilT);veilT=setTimeout(()=>{veil=false;drawVeil()},25000)}
function drawVeil(){
  const v=$('#veil');
  if(veil&&gemV){const x=gemAdvice(gemV.type,gemV.l);v.className='on';v.innerHTML=`<div class="pan drop ${x.a?'v-ok':''}"><div class="duo">${im(GEM_IC[gemV.type],'')}</div><div class="mu">${tt('gem.'+gemV.type)}${gemV.l?', '+tt('lvl',{n:gemV.l}):''}</div><h1 class="${x.a?'ok':'mu'}">${esc(x.t)}</h1><div>${esc(x.w)}</div><div class="act" style="margin-top:1rem">${gemBtn(x,'gbtn')}<button class="lbtn" data-a="skip">${tt('btn.close')}</button></div></div>`;return}
  v.className=veil&&last?'on':'';if(!veil||!last){v.innerHTML='';return}
  const card=(it,t)=>{const[c,b]=itemTip(it);return`<div><h3>${t}</h3>${im(itemIcon(it),'')}<div class="tip ${c}">${b}</div></div>`};
  v.innerHTML=`<div class="pan drop v-${last.c}"><h1 class="${last.c}">${last.big}</h1><div>${last.why}</div><div class="duo">${card(last.it,tt('v.new'))}${last.cur?card(last.cur,tt('v.current')):''}</div><div class="act">${last.can?'<button class="gbtn" data-a="wear">'+tt('btn.worn')+'</button>':''}<button class="lbtn" data-a="skip">${tt('btn.close')}</button></div></div>`}
function wear(){if(!last)return;const{it,slot}=last,off=OFF.includes(slot);if(off)OFF.forEach(k=>delete S.gear[k]);
  S.gear[off?slotOf(it):slot]={name:it.name,base:it.base,rarity:it.rarity,cls:it.cls,stats:it.stats,lines:it.lines};log(tt('v.wornLog')+': '+it.name);last=null;veil=false;save();drawVeil();renderAll()}
