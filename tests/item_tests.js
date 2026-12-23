/* Item parser. Run by test_core.py */
const item=(cls,...mods)=>parseItem([cls,'Rarity: Rare','Name','Base','--------',...mods].join('\n'));
const WAND_EN='Item Class: Wands',WAND_RU='Класс предмета: Жезлы';

test('items: more Spell Damage is read in both languages',()=>{
  eq(item(WAND_EN,'31% more Spell Damage').stats,{spelldmg:31});
  eq(item(WAND_RU,'На 31% больше урона от чар').stats,{spelldmg:31});
  eq(item(WAND_EN,'31(27-32)% more Spell Damage').stats,{spelldmg:31});
  eq(item(WAND_RU,'На 31(27—32)% больше урона от чар (desecrated)').stats,{spelldmg:31})});
test('items: the hybrid with mana gives both stats',()=>{
  eq(item('Item Class: Foci','12% more Spell Damage','+35 to maximum Mana').stats,{spelldmg:12,mana:35});
  eq(item('Класс предмета: Фокусы','На 12% больше урона от чар','+35 к максимуму маны').stats,{spelldmg:12,mana:35})});
test('items: increased damage stays as before, conditional more is not counted',()=>{
  eq(item(WAND_EN,'40% increased Spell Damage').stats,{dmg:40});
  eq(item(WAND_RU,'40% увеличение урона от чар').stats,{dmg:40});
  eq(item(WAND_EN,'75% more Spell Damage with Spells that cost Life').stats,{})});
test('items: more Spell Damage raises the score of spell builds only',()=>{
  const bare=item(WAND_EN,'+35 to maximum Mana'),more=item(WAND_EN,'+35 to maximum Mana','31% more Spell Damage');
  const was=[globalThis.S,globalThis.build];
  try{globalThis.S={lvl:20};
    for(const a of Object.keys(ARCH_WEIGHTS)){globalThis.build={weights:a};eq(score(more)>score(bare),a==='spell',a)}
  }finally{[globalThis.S,globalThis.build]=was}});
test('items: the stat has a label in both languages',()=>{
  for(const l of['ru','en'])withLang(l,()=>eq(!!LBL.spelldmg,true,l))});
const copied=(...l)=>parseItem(l.join('\n'));
test('items: a flask or a normal item has no base taken from its properties',()=>{
  eq(copied('Item Class: Life Flasks','Rarity: Normal','Medium Life Flask','--------','Recovers 90 Life over 5 Seconds').base,'');
  eq(copied('Item Class: Gloves','Rarity: Rare','Dusk Talons','Rope Cuffs','--------','Armour: 13').base,'Rope Cuffs')});
test('items: modifier headers and flask properties are not sent as unknown lines',()=>{
  const sent=[],was=[globalThis.fetch,globalThis.helperOn];
  try{globalThis.fetch=(u,o)=>{sent.push([u,JSON.parse(o.body)]);return Promise.resolve()};globalThis.helperOn=true;
    const txt=['Item Class: Boots','Rarity: Magic',"Runner's Frayed Shoes",'--------','Item Level: 6','--------','{ Prefix Modifier "Runner\'s" (Tier: 6) — Speed }','10% increased Movement Speed'].join('\n');
    sendLearn(parseItem(txt),txt);
    const flask=['Item Class: Life Flasks','Rarity: Normal','Medium Life Flask','--------','Recovers 90 Life over 5 Seconds','Consumes 10 of 65 Charges on use','Currently has 65 Charges'].join('\n');
    sendLearn(parseItem(flask),flask);
    eq(sent,[])
  }finally{[globalThis.fetch,globalThis.helperOn]=was}});
