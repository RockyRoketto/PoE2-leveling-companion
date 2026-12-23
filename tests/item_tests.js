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
