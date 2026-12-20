/* Тексты узлов дерева. Без страницы и состояния.
   Русские описания собраны не для всех узлов, у остальных английские из экспорта GGG */
const CLASS_RU={Huntress:'Копейщица'}; // так poe2db помечает строки, которые у класса свои
// самые частые строки: их показываем по-русски, и их же ищут калькуляторы
const LINE_RU=[[/^(\d+)% increased Projectile Damage$/,'$1% увеличение урона снарядов'],[/^(\d+)% increased Attack Damage$/,'$1% увеличение урона от атак'],
  [/^(\d+)% increased Elemental Damage$/,'$1% увеличение урона от стихий'],[/^(\d+)% increased Skill Speed$/,'$1% повышение скорости умений'],
  [/^(\d+)% increased Attack Speed$/,'$1% повышение скорости атаки'],[/^(\d+)% increased Evasion Rating$/,'$1% увеличение уклонения'],
  [/^\+(\d+) to maximum Life$/,'+$1 к максимуму здоровья'],[/^\+(\d+) to any Attribute$/,'+$1 к любой характеристике'],
  [/^\+(\d+) to Strength$/,'+$1 к силе'],[/^\+(\d+) to Dexterity$/,'+$1 к ловкости'],[/^\+(\d+) to Intelligence$/,'+$1 к интеллекту']];
const lineRu=d=>{const r=LINE_RU.find(([re])=>re.test(d));return r?d.replace(r[0],r[1]):d};
// -> {n имя, d строки, i иконка}; у некоторых классов тот же узел другой (tree.over)
function nodeText(n,cls,tree){
  const ru=tree.info[n]||tree.info[tree.same[n]],own=tree.over[cls]?.[n],en=own||tree.en[n],mark=CLASS_RU[cls]+': ';
  if(!ru&&!en)return undefined;
  if(I18N.lang==='en'&&en)return{n:en[0],d:en.slice(1),i:ru?.i||null}; // оригинал английский, русский только из данных poe2db
  const mine=ru?ru.d.filter(x=>x.startsWith(mark)).map(x=>x.slice(mark.length)):[];
  if(own)return{n:own[0],d:mine.length?mine:own.slice(1).map(lineRu),i:ru?.i||null};
  if(ru)return{...ru,d:ru.d.filter(x=>!Object.values(CLASS_RU).some(c=>x.startsWith(c+': ')))};
  return{n:en[0],d:en.slice(1).map(lineRu),i:null}}
