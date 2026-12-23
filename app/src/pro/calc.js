// Формулы и калькуляторы Про-режима. Формулы сверены с Path of Building PoE2 (MIT, см. NOTICE.md)
const F={
 armour:(a,hit)=>hit<=0?0:Math.min(90,a/(a+10*hit)*100),
 evade:(ev,acc)=>100-Math.max(5,Math.min(100,Math.round((1-.95*ev/(ev+4*acc))*100))),
 // самый сильный удар, который переживёшь: физический через броню и по сопротивлению
 maxPhys:(pool,a)=>{const h=(10*pool+Math.sqrt(100*pool*pool+40*pool*a))/20;return F.armour(a,h)>=90?pool/.1:h},
 maxRes:(pool,res)=>pool/(1-Math.min(75,res)/100),
 attr:(lvl,multi)=>{if(!multi)return 0;const r=Math.round((5+(lvl-3)*1.7)*Math.pow(multi/100,.9))+4;return r<8?0:r},
 at:(v,l)=>Array.isArray(v)?v[Math.min(v.length,l)-1]:v,
 // средний удар, скорость и урон в секунду умения на уровне гема l
 skill(g,l,o){
  const own=g.dmg&&g.dmg[l-1],atk=g.t==='Attack'||!!g.bm,avg=own?(own[0]+own[1])/2:(o.pmin+o.pmax+o.emin+o.emax)/2;
  const base=avg*(atk?F.at(g.bm,l)??1:1),cr=Math.min(100,own?F.at(g.crit,l)||0:o.crit)/100;
  const hit=base*(1+o.inc/100)*(1+o.more/100),mean=hit*(1+cr*o.cb/100);
  const rate=(atk?o.aps*(1+(F.at(g.as,l)||0)/100):1/(g.cast||1))*(1+o.spd/100);
  return{hit,mean,rate,dps:mean*rate,mana:(F.at(g.mana,l)||0)*rate}}};
const PEN=[[tt('pro.act')+' 1',0],[tt('pro.act')+' 2',10],[tt('pro.act')+' 3',20],[tt('pro.act')+' 4',30],[tt('pro.act')+' 5',40],[tt('pro.act')+' 6',50],[tt('pro.final'),60]]; // штраф к стихийным сопротивлениям
const n1=v=>(Math.round(v*10)/10).toLocaleString('ru-RU'),n0=v=>Math.round(v).toLocaleString('ru-RU');
const gemBy=k=>PRO.gems.find(g=>g.en===k),gName=g=>I18N.lang==='ru'?g.ru||g.en:g.en;
const minLvl=g=>Math.max(1,PRO.req[Math.max(0,g.tier-1)]);

/* ---------- что известно о персонаже ---------- */
// узлы другого набора оружия не действуют: считаем общие и выбранный
const inSet=x=>!x.s||x.s===(P.ws||1);
const setPick=()=>twoSets()?`<div class="seg">${[1,2].map(s=>`<button class="${(P.ws||1)===s?'on':''}" data-x="ws:${s}" aria-pressed="${(P.ws||1)===s}">${esc(tt('wset.n',{n:WSET_NAME[s]}))}</button>`).join('')}</div>`:'';
const treeLines=()=>{const o=owned();return seq().filter(x=>o.has(x.n)&&inSet(x)).flatMap(x=>nodeInfo(x.n).d)};
const treeSum=re=>treeLines().reduce((a,d)=>{const m=d.match(re);return a+(m?+m[1]:0)},0);
const gearSum=k=>Object.values(S.gear).reduce((a,g)=>a+(g.stats?.[k]||0),0);
const spiritHave=()=>gearSum('spirit')+Object.keys(S.got).filter(k=>S.got[k]).reduce((a,k)=>{const[,i,n]=k.split('|');return a+(Z()[i]?.o.find(o=>o.n===n)?.r||[]).reduce((b,r)=>b+ +(r.match(/(\d+) к (?:максимуму духа|духу)/)?.[1]||0),0)},0);
const weaponOf=it=>{if(!it?.lines)return null;const t=it.lines.join('\n'),r=re=>t.match(re),f=x=>parseFloat(String(x).replace(',','.')),p=r(/(?:Физический урон|Physical Damage):\s*(\d+)\s*[-–]\s*(\d+)/),a=r(/(?:Атак в секунду|Attacks per Second):\s*([\d.,]+)/);
 if(!a)return null;const c=r(/(?:Шанс крит[^:]*|Critical Hit Chance):\s*([\d.,]+)/),e=[...t.matchAll(/^(?:Урон от (?:огня|холода|молнии|хаоса)|(?:Fire|Cold|Lightning|Chaos|Elemental) Damage):\s*(\d+)\s*[-–]\s*(\d+)/gm)];
 return{pmin:p?+p[1]:0,pmax:p?+p[2]:0,emin:e.reduce((s,m)=>s+ +m[1],0),emax:e.reduce((s,m)=>s+ +m[2],0),aps:f(a[1]),crit:c?f(c[1]):5}};
// в счёт идут только те пассивки, которые действуют на выбранное умение
const autoDmg=g=>{const atk=g.t==='Attack'||!!g.bm,has=t=>g.tags.split(', ').includes(t),el=g.dmg&&(has('Cold')||has('Fire')||has('Lightning'));
 return{...((!(atk&&g.dmg)&&weaponOf(S.gear.Weapon))||{pmin:0,pmax:0,emin:0,emax:0,aps:UNARMED,crit:5}),inc:(has('Projectile')?treeSum(/^(\d+)% увеличение урона снарядов$/):0)+(atk?treeSum(/^(\d+)% увеличение урона от атак$/):0)+(el?treeSum(/^(\d+)% увеличение урона от стихий$/):0),more:0,spd:treeSum(/^(\d+)% повышение скорости умений$/)+(atk?treeSum(/^(\d+)% повышение скорости атаки$/):0),cb:100}};
const autoDef=()=>{const t=totals(),z=Z()[zoneId()];return{life:28+12*S.lvl+gearSum('life')+treeSum(/^\+(\d+) к максимуму здоровья$/),es:gearSum('esb')||gearSum('es'),ar:gearSum('arm'),ev:7+gearSum('eva')*(1+treeSum(/^(\d+)% увеличение уклонения$/)/100),mon:z&&!z.t?z.l:S.lvl,mul:1,fire:t.fire,cold:t.cold,lightning:t.lightning,chaos:t.chaos}};
const UNARMED=1.65; // атак в секунду без оружия
// значения: свои правки поверх того, что прочитано из игры
const val=(c,auto)=>{const e=P.edit[c]||{},o={...auto};for(const k in e)o[k]=e[k];return o};
const fld=(c,k,l,v,step=1)=>`<label class="fld"><span>${l}</span><input type="number" id="f-${c}-${k}" data-f="${c}|${k}" value="${Math.round(v*100)/100}" step="${step}" ${k in(P.edit[c]||{})?'class="mine"':''}></label>`;
const reset=c=>Object.keys(P.edit[c]||{}).length?`<button class="lbtn" data-x="reset:${c}">${tt('pro.restoreFromGame')}</button>`:'';
const big=(v,l,c='')=>`<div class="big ${c}"><b>${v}</b><span>${l}</span></div>`;

/* ---------- урон ---------- */
const dmgGems=()=>{const b=skillIds();return PRO.gems.filter(g=>g.t!=='Support'&&(g.bm||g.dmg)).sort((x,y)=>b.includes(y.en)-b.includes(x.en)||gName(x).localeCompare(gName(y),'ru'))};
const dmgGem=()=>gemBy(P.dg)||skillIds().map(gemBy).find(g=>g&&(g.bm||g.dmg))||dmgGems()[0];
const dmgLvl=g=>Math.max(g.tier||1,P.dl||S.gl[g.en]||1);
const dmgNow=()=>{const g=dmgGem(),l=dmgLvl(g),o=val('dmg',autoDmg(g));return{g,l,o,r:F.skill(g,l,o)}};
let roomy=false; // подробный вид: места хватает, поля открыты сразу
const tune=(c,h)=>{const o=roomy||P.frm[c],b=(roomy?'':`<button class="lbtn" data-x="frm:${c}" aria-expanded="${!!o}">${o?tt('pro.hideNumbers'):tt('pro.editNumbers')}</button>`)+reset(c);return(roomy?`<div class="form">${h}</div>`:'')+(b?`<div class="row">${b}</div>`:'')+(!roomy&&o?`<div class="form">${h}</div>`:'')};
function dmgOut(){const{g,l,o,r}=dmgNow(),all=PRO.req.map((q,i)=>i+1<(g.tier||1)?null:F.skill(g,i+1,o).dps),mx=Math.max(...all,1),nx=all[l];
 return`<div class="bigs">${big(n0(r.dps),tt('pro.damagePerSecond2'),'hot')}${big(n0(r.mean),tt('pro.averageHit'))}${big(n1(r.rate),tt('pro.hitsS'))}${big(n1(r.mana),tt('pro.manaS'))}</div>
 <div class="bars" role="img" aria-label="${tt('pro.damagePerSecondByGemLevel')}">${all.map((v,i)=>v===null?'':`<button data-x="dl:${i+1}" class="${i+1===l?'on':''} ${PRO.req[i]>S.lvl?'far':''}" title="${tt('pro.gemTitle',{n:i+1,v:n0(v),c:Math.max(1,PRO.req[i])})}"><i style="height:${Math.max(3,v/mx*100)}%"></i><span>${i+1}</span></button>`).join('')}</div>
 ${nx&&r.dps?`<p class="sumline">${tt('pro.gemGives',{n:l+1,v:`<b class="ok">+${n0((nx/r.dps-1)*100)}%</b>`,need:PRO.req[l]>S.lvl?tt('pro.needLvl',{n:PRO.req[l]}):tt('pro.lvlEnough')})}</p>`:''}`}
function cDmg(){const{g,l,o}=dmgNow(),w=last&&weaponOf(last.it);
 return setPick()+`<div class="pick"><label class="fld"><span>${tt('pro.skill')}</span><select id="dg" data-s="dg">${dmgGems().map(x=>`<option value="${esc(x.en)}" ${x===g?'selected':''}>${esc(gName(x))}</option>`).join('')}</select></label><label class="fld"><span>${tt('pro.gemLevel')}</span><input type="number" id="dl" data-s="dl" min="${g.tier||1}" max="20" value="${l}"></label></div>
 <div class="out" data-out="dmg">${dmgOut()}</div>
 ${w?`<button class="lbtn" data-x="trylast">${tt('pro.tryOn')} ${esc(last.it.name)}</button>`:''}${tune('dmg',`${g.dmg?'<span class="mu wide">'+tt('pro.damageComesFromTheGemItselfTheWeaponDoes')+'</span>':fld('dmg','pmin',tt('pro.physFrom'),o.pmin)+fld('dmg','pmax',tt('pro.physTo'),o.pmax)+fld('dmg','emin',tt('pro.elementalFrom'),o.emin)+fld('dmg','emax',tt('pro.elementalTo'),o.emax)+fld('dmg','crit',tt('pro.critical')+' %',o.crit,.1)}${g.t==='Spell'&&!g.bm?'':fld('dmg','aps',tt('pro.attacksS'),o.aps,.05)}${fld('dmg','inc',tt('pro.increased')+' %',o.inc)}${fld('dmg','more',tt('pro.more')+' %',o.more)}${fld('dmg','spd',tt('pro.speed')+' %',o.spd)}${fld('dmg','cb',tt('pro.critBonus')+' %',o.cb)}`)}`}

/* ---------- живучесть ---------- */
function defNow(){const o=val('def',autoDef()),i=Math.max(1,Math.min(100,o.mon))-1,hit=PRO.mon.dmg[i]*o.mul,pool=Math.max(1,o.life+o.es),cp=Math.max(1,o.life+o.es/2);
 return{o,i,hit,pool,rows:[[tt('pro.physical'),'--pale',F.maxPhys(pool,o.ar),hit*(1-F.armour(o.ar,hit)/100),pool],...[[tt('pro.fire'),'fire'],[tt('pro.cold'),'cold'],[tt('pro.lightning'),'lightning']].map(([n,k])=>[n,'--'+k,F.maxRes(pool,o[k]),hit*(1-Math.min(75,o[k])/100),pool]),[tt('pro.chaos2'),'--chaos',F.maxRes(cp,o.chaos),hit*(1-Math.min(75,o.chaos)/100),cp]]}}
function defOut(){const{o,i,hit,pool,rows}=defNow(),mx=Math.max(...rows.map(r=>r[2])),n=Math.ceil(pool/Math.max(.1,rows[0][3])),lo=Math.min(...rows.map(r=>r[2])),weak=rows.filter(r=>r[2]<lo*1.02);
 return`<div class="bigs">${big(n0(pool),tt('pro.lifeAndShield'),'hot')}${big(n0(F.evade(o.ev,PRO.mon.acc[i]))+'%',tt('pro.evasion3'))}${big(n0(F.armour(o.ar,hit))+'%',tt('pro.armourWillCut'))}${big(n0(hit),tt('pro.monsterHit'))}</div>
 <p class="sumline">${tt('pro.mobKills',{m:o.mon,k:`<b>${n} ${tt('pro.hit',{n})}</b>`})}${weak.length<5?tt('pro.weakest',{v:`<b>${weak.map(r=>r[0].toLowerCase()).join(', ')}</b>`}):''}</p>
 <table><thead><tr><th>${tt('pro.damage')}</th><th colspan="2">${tt('pro.youSurviveOneHitUpTo')}</th><th class="num">${tt('pro.monsterTakesOff')}</th></tr></thead><tbody>${rows.map(([n,c,m,t])=>`<tr><td style="color:var(${c})">${n}</td><td class="meter"><i style="width:${m/mx*100}%;background:var(${c})"></i></td><td class="num"><b>${n0(m)}</b></td><td class="num">${n1(t)}</td></tr>`).join('')}</tbody></table>`}
function cDef(){const{o}=defNow();
 return setPick()+`<div class="out" data-out="def">${defOut()}</div>${tune('def',`${fld('def','mon',tt('pro.monsterLevel'),o.mon)}${fld('def','mul',tt('pro.strongerTimes'),o.mul,.5)}${fld('def','life',tt('pro.life2'),o.life)}${fld('def','es',tt('pro.energyShield'),o.es)}${fld('def','ar',tt('pro.armour2'),o.ar)}${fld('def','ev',tt('pro.evasion2'),o.ev)}${RES.map(k=>fld('def',k,LBL[k]+', %',o[k])).join('')}`)}`}

/* ---------- резисты по актам ---------- */
function cRes(){const t=totals(),a=P.pen??(inEnd()?6:Math.max(0,Math.min(6,curAct()-1))),p=PEN[a][1],at=(k,i)=>t[k]-(k==='chaos'?0:PEN[i][1]);let miss=0;
 const d=RES.map(k=>{const v=at(k,a),need=Math.max(0,S.cap-v);if(k!=='chaos')miss+=need;return`<div class="dial" style="--c:var(--${k});--v:${Math.max(0,Math.min(100,v/S.cap*100))}%"><u><b class="${v<0?'bad':''}">${v}%</b></u>${LBL[k]}<small>${need?`${tt('pro.toAdd')} ${need}%`:tt('pro.cap')}</small></div>`}).join('');
 return`<div class="dials">${d}</div><table class="pick1"><thead><tr><th>${tt('pro.ifYouDoNotMakeItUp')}</th>${RES.map(k=>`<th class="num" style="color:var(--${k})">${LBL[k]}</th>`).join('')}</tr></thead><tbody>${PEN.map(([n],i)=>`<tr data-x="pen:${i}" class="${i===a?'sel':''}"><td><button>${n}</button></td>${RES.map(k=>`<td class="num ${at(k,i)<0?'bad':''}">${at(k,i)}%</td>`).join('')}</tr>`).join('')}</tbody></table>
 ${roomy?`<p class="sumline">${tt('pro.penalty',{a:PEN[a][0],p})} ${tt('pro.capMiss',{v:`<b>${miss}%</b>`,extra:miss?tt('pro.capExtra',{n:Math.ceil(miss/25),w:tt('pro.mod',{n:Math.ceil(miss/25)})}):''})}</p>`:''}`}

/* ---------- дух ---------- */
function cSpirit(){const have=spiritHave()+(+P.sx||0),b=skillIds(),L=PRO.gems.filter(g=>g.t!=='Support'&&g.spirit).map(g=>[g,Array.isArray(g.spirit)?g.spirit.find(x=>x):g.spirit]).filter(x=>x[1]).sort((x,y)=>(P.aura[y[0].en]?1:0)-(P.aura[x[0].en]?1:0)||b.includes(y[0].en)-b.includes(x[0].en)||x[0].tier-y[0].tier||gName(x[0]).localeCompare(gName(y[0]),'ru')),use=L.reduce((s,[g,c])=>s+(P.aura[g.en]?c:0),0),left=have-use;
 return`<div class="bigs">${big(have,tt('pro.spiritHave'))}${big(use,tt('pro.reserved'))}${big(left,left<0?tt('pro.short'):tt('pro.free'),left<0?'cold':'hot')}</div><div class="tank"><i style="width:${Math.min(100,use/Math.max(have,use,1)*100)}%" class="${left<0?'over':''}"></i></div>
 <div class="flt"><label class="chk">${tt('pro.addSpirit')} <input type="number" id="sx" data-s="sx" value="${+P.sx||0}" step="5"></label></div>
 <div class="tw"><table><tbody>${L.map(([g,c])=>`<tr><td><label class="chk"><input type="checkbox" id="au-${esc(g.en)}" data-aura="${esc(g.en)}" ${P.aura[g.en]?'checked':''}>${gemIc(g)}<b>${esc(gName(g))}</b></label></td><td class="num ${minLvl(g)>S.lvl?'bad':'mu'}">${tt('lv.short',{n:minLvl(g)})}</td><td class="num">${c}</td></tr>`).join('')}</tbody></table></div>`}

/* ---------- атрибуты под гемы билда ---------- */
const BASE={Warrior:[15,7,7],Ranger:[7,15,7],Huntress:[7,15,7],Witch:[7,7,15],Sorceress:[7,7,15],Mercenary:[11,11,7],Duelist:[11,11,7],Shadow:[7,11,11],Monk:[7,11,11],Druid:[11,7,11]};
function cAttr(){const L=Math.max(1,Math.min(100,P.al||S.lvl+10)),gl=Math.max(1,PRO.req.filter(r=>r<=L).length),b=BASE[build.class]||[7,7,7],any=treeSum(/^\+(\d+) к любой характеристике$/);
 const have=['str','dex','int'].map((k,i)=>b[i]+gearSum(k)+gearSum('allattr')+treeSum([/^\+(\d+) к силе$/,/^\+(\d+) к ловкости$/,/^\+(\d+) к интеллекту$/][i])),rows=skillIds().map(gemBy).filter(g=>g&&g.t!=='Support'&&minLvl(g)<=L).map(g=>[g,g.a.map(m=>F.attr(Math.max(1,PRO.req[gl-1]),m))]),need=[0,1,2].map(i=>Math.max(0,...rows.map(r=>r[1][i]))),N=[tt('pro.strength'),tt('pro.dexterity'),tt('pro.intelligence')],C=['str','dex','int'];
 return`<div class="flt"><label class="chk">${tt('pro.toLevel')} <input type="number" id="al" data-s="al" min="1" max="100" value="${L}"></label><span class="mu">${tt('pro.gemsWillBe',{n:gl})}</span></div><div class="bigs">${N.map((n,i)=>`<div class="big"><b style="color:var(--${C[i]})">${have[i]}<small> / ${need[i]}</small></b><span>${n}${have[i]<need[i]?`, <span class="bad">${tt('pro.short')} ${need[i]-have[i]}</span>`:''}</span></div>`).join('')}</div>${any?`<p class="sumline">${tt('pro.andMore',{v:`<b>+${any}</b>`})}</p>`:''}
 <div class="tw"><table><thead><tr><th>${tt('pro.gem')}</th>${[tt('pro.str'),tt('pro.dex'),tt('pro.int')].map(x=>`<th class="num">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(([g,r])=>`<tr><td><span class="chk">${gemIc(g)}<b>${esc(gName(g))}</b></span></td>${r.map((v,i)=>`<td class="num ${v>have[i]?'bad':''}">${v||''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
