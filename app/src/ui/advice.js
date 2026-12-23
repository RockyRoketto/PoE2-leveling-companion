/* Общие советы по вещам: собирает данные для core/advice.js и рисует их в «Вещах», слева и в Про */
const ADV_IC={boots:'Кольчужные сабатоны',res:'Железное кольцо',life:'Ржавая кираса',amulet:'Алый амулет',bow:'Грубый лук',crossbow:'Самодельный самострел',wand:'Увядший жезл',staff:'Пепельный посох',sceptre:'Гремящий скипетр',spear:'Копьё из твёрдой древесины',mace:'Кованая булава'};
const advIcon=a=>im(a.ic==='gems'?GEM_IC.skill:a.ic==='spirit'?GEM_IC.spirit:DB.items[ADV_IC[a.ic]||a.ic]||DB.items[EMPTY.Weapon]);
// о чём уже пишет автор билда: свой совет не повторяем
function advTold(){const s=new Set(),on=wantedNow().filter(g=>g.stats||g.unique||g.base).map(g=>g.slot);
  if(on.includes('Weapon'))s.add('weapon');if(on.includes('Boots'))s.add('boots');if(on.some(x=>/flask/i.test(x)))s.add('flask');if(on.some(x=>/charm/i.test(x)))s.add('charm');
  for(const n of steps())if(isLoot(n)&&!isDone(n)&&n.lvl<=S.lvl+5){if(n.kind==='resist')s.add('res');if(n.done?.slot==='Boots')s.add('boots');if(n.done?.slot==='Weapon')s.add('weapon')}
  return s}
function advice(){
  if(!build.id&&!build.skills.length)return[];
  const z=Z()[zoneId()],field=z&&!z.t,t=totals(),bw=build.weapon,known=z||S.seen.some(i=>Z()[i]);
  const main=mainFirst(skillIds()).find(k=>S.have[k]&&S.gl[k]&&!replaced(k));
  return gearAdvice({lvl:S.lvl,at:inEnd()?findLevel(S.areaId,S.area,S.maps,S.lvl):field?z.l:S.lvl,act:S.lvl>64||inEnd()?7:known?curAct():actByLvl(S.lvl),kind:build.weights||'ranged',gear:S.gear,res:t,cap:S.cap,got:S.got,bag:S.bag,
    weapon:bw?.class,noWeapon:!!bw?.until&&skillDone(bw.until),told:advTold(),gem:main&&{name:skName(main),l:S.gl[main]},zone:i=>zname(Z()[i])})}
const adviceRow=a=>`<div class="ln">${advIcon(a)}<div><b class="${a.hot?'ok':''}">${esc(a.t)}</b><span class="mu">${esc(a.w)}</span></div></div>`;
const adviceList=()=>{const A=advice();return A.length?`<h3 class="rule">${tt('adv.title')}</h3><div class="two tight adv">${A.map(adviceRow).join('')}</div>`:''};
// скопированный флакон или оберег запоминаем: о том, что уже есть, не советуем
function keepFlask(it){const f=flaskOf(it);if(!f)return;const b=S.bag||={};b.charms||=[];
  if(f.charm){if(!b.charms.includes(f.charm))b.charms.push(f.charm)}else for(const k in f)b[k]=Math.max(b[k]||0,f[k]);
  save();renderAll()}
