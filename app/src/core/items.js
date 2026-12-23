// подписи статов берутся из словаря (lbl.<ключ>); неизвестный ключ даёт undefined, как раньше у объекта
const LBL=new Proxy({},{get:(_,k)=>typeof k==='string'&&tHas('lbl.'+k)?tt('lbl.'+k):undefined});
const RULES_RU=[
 [/([+-]?\d+)% к сопротивлению огню/i,'fire'],[/([+-]?\d+)% к сопротивлению холоду/i,'cold'],[/([+-]?\d+)% к сопротивлению молнии/i,'lightning'],[/([+-]?\d+)% к сопротивлению хаосу/i,'chaos'],
 [/([+-]?\d+)% к сопротивлению всем стихиям/i,'allres'],
 [/([+-]?\d+) к максимуму здоровья/i,'life'],[/([+-]?\d+) к максимуму энергетического щита/i,'es'],[/([+-]?\d+) к максимуму маны/i,'mana'],
 [/(\d+)% повышение скорости передвижения/i,'ms'],
 [/([+-]?\d+) к силе/i,'str'],[/([+-]?\d+) к ловкости/i,'dex'],[/([+-]?\d+) к интеллекту/i,'int'],[/([+-]?\d+) ко всем характеристикам/i,'allattr'],
 [/([+-]?\d+) к (?:максимуму духа|духу)/i,'spirit'],
 [/([+-]?\d+) к меткости/i,'acc'],
 [/\+(\d+) к уровню всех .*(?:умений|камней)/i,'gemlvl'],
 [/(\d+)% повышение скорости (?:атаки|сотворения чар|умений)/i,'atkspeed'],
 [/Добавляет от (\d+) до (\d+) физического урона/i,'phys'],
 [/(\d+)% увеличение (?:физического |стихийного )?урона(?: от чар)?$/i,'dmg'],
 [/(\d+)% (?:увеличение бонуса к критическому урону|повышение шанса критического удара(?: для чар)?)/i,'crit'],[/\+(\d+)% к бонусу критического урона/i,'crit'],
 [/(\d+)% больше урона от чар(?: \([^)]*\))?$/i,'spelldmg'],
 [/(\d+)% повышение брони/i,'armour'],
 [/(\d+)% повышение редкости найденных предметов/i,'rarity']
];

/* ---------- парсер предмета ---------- */
function parseItem(txt){
  const lines=txt.replace(/\r/g,'').split('\n').map(l=>l.trim()).filter(Boolean);
  const it={cls:'',rarity:'',name:'',base:'',stats:{},mods:[],lines:[]};it.lines=lines;
  const g=k=>{const l=lines.find(x=>x.startsWith(k+':'));return l?l.slice(k.length+1).trim():''};
  it.cls=g('Item Class')||g('Класс предмета');it.rarity=g('Rarity')||g('Редкость');
  const hdr=lines.filter(l=>l!=='--------'),ri=hdr.findIndex(l=>/^(Rarity|Редкость):/.test(l));
  it.name=hdr[ri+1]||'';const top=lines.indexOf(hdr[ri+1]);it.base=lines[top+1]&&lines[top+1]!=='--------'&&!lines[top+1].includes(':')?lines[top+1]:''; // база стоит в шапке, до первого разделителя
  const add=(k,v)=>it.stats[k]=(it.stats[k]||0)+v;
  const rules=[
   [/([+-]?\d+)% to Fire Resistance/i,'fire'],[/([+-]?\d+)% to Cold Resistance/i,'cold'],[/([+-]?\d+)% to Lightning Resistance/i,'lightning'],[/([+-]?\d+)% to Chaos Resistance/i,'chaos'],
   [/([+-]?\d+)% to all Elemental Resistances/i,'allres'],
   [/([+-]?\d+) to maximum Life/i,'life'],[/([+-]?\d+) to maximum Energy Shield/i,'es'],[/([+-]?\d+) to maximum Mana/i,'mana'],
   [/(\d+)% increased Movement Speed/i,'ms'],
   [/([+-]?\d+) to Strength/i,'str'],[/([+-]?\d+) to Dexterity/i,'dex'],[/([+-]?\d+) to Intelligence/i,'int'],[/([+-]?\d+) to all Attributes/i,'allattr'],
   [/([+-]?\d+) to Spirit/i,'spirit'],
   [/([+-]?\d+) to Accuracy Rating/i,'acc'],
   [/\+(\d+) to Level of all .*Skills/i,'gemlvl'],[/\+(\d+) to Level of all .*Gems?/i,'gemlvl'],
   [/(\d+)% increased (?:Attack|Cast) Speed/i,'atkspeed'],
   [/(\d+)% increased (?:Spell |Physical |Elemental |Fire |Cold |Lightning |Chaos )?Damage/i,'dmg'],
   [/(\d+)% more Spell Damage(?: \([^)]*\))?$/i,'spelldmg'],
   [/Adds (\d+) to (\d+) Physical Damage/i,'phys'],
   [/(\d+)% increased Critical (?:Hit )?(?:Chance|Damage Bonus)/i,'crit'],
   [/([+-]?\d+) to Armour|(\d+)% increased Armour/i,'armour'],
   [/(\d+)% increased Rarity of Items/i,'rarity']
  ];
  for(const l of lines.slice(1)) for(const [re,k] of rules.concat(RULES_RU)){const m=l.replace(/\([+-]?[\d.,]+[-–—][\d.,]+\)/g,'').match(re);if(m){add(k,k==='phys'?(+m[1]+ +m[2])/2:+(m[1]||m[2]));it.mods.push(l);break}}
  const pm=txt.match(/(?:Физический урон|Physical Damage):\s*(\d+)\s*[-–]\s*(\d+)/);
  const am=txt.match(/(?:Атак в секунду|Attacks per Second):\s*([\d.,]+)/);
  if(pm&&am){add('dps',Math.round((+pm[1]+ +pm[2])/2*parseFloat(am[1].replace(',','.'))*10)/10);delete it.stats.phys} // у оружия добавленный физ. урон уже учтён в показанном уроне
  const bd=(re,k)=>{const m=txt.match(re);if(m)it.stats[k]=+m[1]};
  bd(/(?:^|\n)\s*(?:Броня|Armour):\s*(\d+)/,'arm');bd(/(?:^|\n)\s*(?:Уклонение|Evasion Rating):\s*(\d+)/,'eva');bd(/(?:^|\n)\s*(?:Энергетический щит|Energy Shield):\s*(\d+)/,'esb');
  return it;
}
function slotOf(it){
  const c=(it.cls||'').toLowerCase();
  const map={'boots':'Boots','gloves':'Gloves','helmets':'Helmet','body armours':'Body','amulets':'Amulet','belts':'Belt','rings':'Ring','shields':'Shield','quivers':'Quiver','foci':'Focus'};
  for(const k in map) if(c.includes(k)) return map[k];
  const ru=[['сапог','Boots'],['ботинк','Boots'],['перчатк','Gloves'],['шлем','Helmet'],['доспех','Body'],['амулет','Amulet'],['пояс','Belt'],['кольц','Ring'],['баклер','Shield'],['щит','Shield'],['колчан','Quiver'],['фокус','Focus']];
  for(const [k,v] of ru) if(c.includes(k)) return v;
  if(/bow|crossbow|sword|axe|mace|staff|wand|sceptre|spear|flail|dagger|claw|quarterstaff|talisman|талисман|лук|самострел|меч|топор|булав|посох|жезл|скипетр|копь|кистен|кинжал|когт/.test(c)) return 'Weapon';
  return it.cls||'Unknown';
}
// оружие билда: как класс пишется в предмете и как его назвать
const WEAPON={bow:[/^(?:луки|bows)/,'лук'],crossbow:[/^(?:самострел|арбалет|crossbow)/,'самострел'],wand:[/^(?:жезл|wand)/,'жезл'],staff:[/^(?:посох|stave|staff)/,'посох'],sceptre:[/^(?:скипетр|sceptre)/,'скипетр'],spear:[/^(?:копь|spear)/,'копьё'],mace:[/булав|mace/,'булава'],sword:[/меч|sword/,'меч'],dagger:[/^(?:кинжал|dagger)/,'кинжал'],quarterstaff:[/^(?:боев\S* посох|quarterstav|quarterstaff)/,'боевой посох'],talisman:[/^(?:талисман|talisman)/,'талисман']};
/* веса зависят от уровня: плоское здоровье и база защиты ценнее на низких уровнях, резисты — на высоких, скорость бега всегда */
function W(){const L=Math.max(1,S.lvl||1),a=build.weights,w={...(ARCH_WEIGHTS[a]||ARCH_WEIGHTS.ranged)};
  const hp=Math.min(2,Math.max(.3,200/(28+12*L))); // +здоровья относительно общего запаса
  w.life=w.life*hp;w.es=w.es*Math.min(2,Math.max(.4,hp));
  const rk=.4+.6*Math.min(1,L/25);for(const k of['fire','cold','lightning','chaos','allres'])w[k]*=rk;
  w.ms=10;w.arm=.3*Math.max(.3,hp);w.eva=.5*Math.max(.3,hp);w.esb=.4*Math.max(.3,hp);
  if(a==='melee')w.arm=.6*Math.max(.3,hp);if(a==='spell'||a==='minion')w.esb=.8*Math.max(.3,hp);
  w.rarity=.05;return w}
function resK(){return .4+.6*Math.min(1,Math.max(1,S.lvl||1)/25)}
const score=it=>{const w=W();let s=0;for(const k in it.stats)if(w[k]!==undefined)s+=it.stats[k]*w[k];return Math.round(s)};
function totals(){
  const t={fire:0,cold:0,lightning:0,chaos:0,life:0,es:0,ms:0,spirit:0};
  for(const sl in S.gear){const st=S.gear[sl].stats;
    ['fire','cold','lightning','chaos'].forEach(k=>t[k]+=(st[k]||0)+(k!=='chaos'?(st.allres||0):0));
    t.life+=st.life||0;t.es+=st.es||0;t.ms=Math.max(t.ms,st.ms||0);t.spirit+=st.spirit||0}
  ['fire','cold','lightning','chaos'].forEach((k,i)=>t[k]+=+S.pr[i]||0);
  for(const g in S.got)if(S.got[g]){const[,i,n]=g.split('|');for(const l of DB.world.zones[i]?.o.find(o=>o.n===n)?.r||[])for(const[re,k]of RULES_RU){const m=l.match(re);if(m&&t[k]!==undefined){t[k]+=+m[1];break}}}
  return t;
}
function resGain(it,slot){
  const cur=S.gear[slot],before=totals(),after={...before};
  const f=(st,k)=>(st[k]||0)+(k!=='chaos'?(st.allres||0):0);
  ['fire','cold','lightning','chaos'].forEach(k=>after[k]=before[k]-(cur?f(cur.stats,k):0)+f(it.stats,k));
  const eff=o=>['fire','cold','lightning'].reduce((a,k)=>a+Math.min(o[k],S.cap),0);
  return eff(after)-eff(before);
}

// для отчёта: предмет, который не узнан или понят не целиком; путевые камни и ключи испытаний всегда
const SLOTS_KNOWN=['Boots','Gloves','Helmet','Body','Amulet','Belt','Ring','Shield','Quiver','Focus','Weapon'];
const needsReport=(it,unknown)=>/waystone|barya|ultimatum|путевой камень|путевые камни|бари|барь|ультиматум/i.test(it.lines.slice(0,5).join(' '))
  ||!SLOTS_KNOWN.includes(slotOf(it))&&!/flask|флакон/i.test(it.cls)
  ||unknown.some(l=>!/^(Armour|Evasion Rating|Energy Shield|Block [Cc]hance|Броня|Уклонение|Энергетический щит|Шанс блока):/.test(l));
function sendLearn(it,txt){
  if(!helperOn)return;
  const skip=/^(Item Class|Класс предмета|Rarity|Редкость|Requires|Требуется|Level|Уровень|Item Level|Quality|Качество|Sockets|Гнезда|Физический урон|Physical Damage|Шанс крит|Critical|Атак в секунду|Attacks per Second|Можно использовать|Recovers|Consumes|Currently has|Восстанавливает|Расходует|Содержит зарядов|\{)/i; // «{ Prefix Modifier … }» — заголовок мода, не сам мод
  const lines=it.lines.filter(l=>l!=='--------'&&/\d/.test(l)&&l.length<150&&!skip.test(l)&&!it.mods.includes(l));
  if(lines.length)fetch('/learn',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lines})}).catch(()=>{});
  if(txt&&needsReport(it,lines))fetch('/report/item',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:txt})}).catch(()=>{});
}
