/* General gear advice for any build. Run by test_core.py */
const AK=['melee','ranged','spell','minion','flask'];
const ax=(o={})=>{const lvl=o.lvl||1;return{lvl,at:lvl,act:actByLvl(lvl),kind:'ranged',gear:{},res:{fire:0,cold:0,lightning:0},cap:75,got:{},zone:i=>i,...o}};
const akeys=o=>gearAdvice(ax(o)).map(a=>a.k),aone=(k,o)=>gearAdvice(ax(o)).find(a=>a.k===k);
const worn=(stats,extra={})=>({name:'x',stats,lines:[],...extra});

test('advice: every type gets it on every level of the campaign, in both languages',()=>{
  for(const l of['ru','en'])withLang(l,()=>{for(const kind of AK)for(let lvl=1;lvl<=100;lvl++){const A=gearAdvice(ax({lvl,kind}));
    if(lvl<65)for(const k of['boots','res','life','flask','spirit','gems'])if(!A.some(a=>a.k===k))throw Error(`${kind} ${lvl}: no ${k}`);
    if(lvl>=5&&!A.some(a=>a.k==='charm'))throw Error(`${kind} ${lvl}: no charm`);
    if(kind!=='flask'&&!A.some(a=>a.k==='weapon'))throw Error(`${kind} ${lvl}: no weapon`);
    for(const a of A){const s=a.t+' '+a.w;if(!a.t||!a.w&&lvl<65||/undefined|NaN|null|\{|adv\./.test(s))throw Error(`${kind} ${lvl}: ${s}`);
      if(l==='en'&&/[а-яё]/i.test(s))throw Error('russian in english: '+s)}}})});
test('advice: numbers follow the item level, the penalty follows the act',()=>{
  eq([1,15,16,32,33,46].map(at=>/(\d+)%/.exec(aone('boots',{at}).t)[1]),['10','10','15','15','20','25']);
  eq([1,15,16,33,46,54,61,65].map(actByLvl),[1,1,2,3,4,5,6,7]);
  eq(/снимает 20%/.test(aone('res',{lvl:35}).w),true);eq(/снимает/.test(aone('res',{lvl:5}).w),false)});
test('advice: the type of the build picks the weapon and the skill levels',()=>{
  const t=(kind,weapon)=>{const o={lvl:20,kind,weapon};return(aone('weapon',o)?.w||'')+(aone('gemlvl',o)?.t||'')};
  eq(/физического.*ближнего/.test(t('melee')),true);eq(/физического.*снарядов/.test(t('ranged','bow')),true);
  eq(/Жезл.*Посох.*чар/.test(t('spell')),true);eq(/Жезл/.test(t('spell','staff')),false);eq(/Скипетр.*100 духа.*приспешников/.test(t('minion')),true);
  eq(/энергощит/i.test(aone('life',{kind:'spell'}).t),true);eq(/энергощит/i.test(aone('life',{kind:'melee'}).t),false);
  eq(akeys({kind:'ranged',noWeapon:true}).includes('weapon'),false)});
test('advice: copied items close or raise it',()=>{
  eq(akeys({lvl:20,gear:{Boots:worn({ms:15})}}).includes('boots'),false);
  eq(gearAdvice(ax({lvl:20,gear:{Boots:worn({life:20})}}))[0].k,'boots');
  const old=aone('weapon',{lvl:35,gear:{Weapon:worn({},{lines:['Requires: Level 10']})}});eq([old.hot,/на 10 уровень/.test(old.w)],[true,true]);
  eq(aone('weapon',{lvl:35,gear:{Weapon:worn({},{lines:['Требуется: Уровень 33']})}}).hot,false);
  eq(akeys({lvl:20,gear:{Amulet:worn({gemlvl:1})}}).includes('gemlvl'),false);
  const r=aone('res',{lvl:20,gear:{Helmet:worn({})},res:{fire:75,cold:5,lightning:40}});eq([r.hot,/холод, молния/.test(r.t),/холод -5%/.test(r.w)],[true,true,true]);
  eq(akeys({lvl:20,res:{fire:85,cold:85,lightning:85}}).includes('res'),false);
  eq(/Шлем/.test(aone('life',{gear:{Helmet:worn({cold:5}),Boots:worn({life:9})}}).w),true)});
test('advice: copied flasks and charms are remembered',()=>{
  eq(flaskOf({name:'Насыщенный вместительный флакон жизни',base:''}),{life:16});eq(flaskOf({name:'Medium Mana Flask',base:''}),{mana:4});
  eq(flaskOf({name:'Ruby Charm',base:''}),{charm:'fire'});eq(flaskOf({name:'Каменный оберег',base:''}),{charm:'stun'});eq(flaskOf({name:'Железное кольцо',base:''}),null);
  eq(akeys({lvl:20,bag:{life:16,mana:16}}).includes('flask'),false);eq(aone('flask',{lvl:23,bag:{life:16,mana:16}}).hot,true);
  eq(aone('charm',{lvl:20,bag:{charms:['fire','cold','lightning','bleed','freeze','slow','stun']}}),undefined)});
test('advice: quests already done and what the author covers are left out',()=>{
  eq(/G1_12/.test(aone('spirit',{lvl:10}).w),true);eq(/G3_7/.test(aone('spirit',{lvl:10,got:{'b|G1_12|Хозяин в Туманах':true}}).w),true);
  eq(/G2_6/.test(aone('charm',{lvl:20}).w),true);eq(/G2_6/.test(aone('charm',{lvl:20,got:{'b|G2_6|Медальон':true}}).w),false);
  eq(akeys({told:new Set(['boots','res'])}).filter(k=>k==='boots'||k==='res'),[])});
test('advice: a skill gem behind the level comes first',()=>{
  eq(gearAdvice(ax({lvl:22,gem:{name:'Snipe',l:5}}))[0].t,'Snipe: можно 7 уровень');eq(aone('gems',{lvl:22,gem:{name:'Snipe',l:7}}).hot,false)});
