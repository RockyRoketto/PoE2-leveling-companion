/* Совместимость саппорта с умением. Без страницы и состояния.
   needs из data/gems.json: постфиксная запись над типами умения (AND, OR, NOT; без знаков остаток читается как OR, как в PoB).
   У умения в данных есть тип (type), теги (tags) и оружие (weapons), а типов в needs больше: часть выводится, часть неизвестна.
   Три значения вместо двух: 2 подходит, 1 возможно (в needs есть тип, которого по данным не вывести), 0 не подходит */
const SUP_NO=0,SUP_MAYBE=1,SUP_YES=2;
// тип из needs -> теги умения, по которым он узнаётся
const NEED_TAG={Area:['AoE'],Channel:['Channelling'],CreatesMinion:['Minion'],SummonsTotem:['Totem'],ThrowsTrap:['Trap'],AppliesCurse:['Curse'],
  CrossbowAmmoSkill:['Ammunition'],ProjectileNumber:['Projectile'],ProjectileSpeed:['Projectile'],Chains:['Chaining'],Companion:['Companion'],CommandableMinion:['Minion']};
// тип needs -> оружие в поле weapons
const NEED_WEAPON={Bow:'Bow',Spear:'Spear',CrossbowSkill:'Crossbow'};
// типы, у которых тег Attack/Spell не делает умение атакой или заклинанием (это бафы и кличи, влияющие на них)
const TAG_NOT_KIND=new Set(['Buff','Warcry','Mark','Banner','Command','Link','Meta']);
// Hit: бьёт ли умение. true/false там, где ясно по типу, остальное неизвестно
const HIT_TYPE={Attack:true,Spell:true,Buff:false,Warcry:false,Mark:false,Banner:false,Minion:false,Command:false,Link:false,Meta:false};
const skillWords=g=>({type:g.type||'',tags:new Set((g.tags||'').split(/,\s*/).filter(Boolean)),weapons:g.weapons||''});
// словарь того, что в данных вообще бывает: тип, которого в нём нет и который нельзя вывести, остаётся неизвестным, а не «нет»
function skillVocab(gems){const v=new Set();
  for(const g of gems)if(!g.support){v.add(g.type);for(const t of(g.tags||'').split(/,\s*/))if(t)v.add(t)}
  return v}
// значение типа для умения: true, false или null (неизвестно)
function needHas(tok,w,vocab){
  const{type,tags,weapons}=w;
  if(tok==='Hit')return Object.hasOwn(HIT_TYPE,type)?HIT_TYPE[type]&&!tags.has('Persistent'):null;
  if(tok==='Attack'||tok==='Spell')return type===tok||tags.has(tok)&&!TAG_NOT_KIND.has(type);
  if(tok==='Persistent')return tags.has(tok)||type==='Buff';
  if(tok==='Buff')return type==='Buff'||tags.has('Buff');
  if(NEED_WEAPON[tok])return weapons.includes(NEED_WEAPON[tok]);
  const alias=NEED_TAG[tok]||[tok];
  if(alias.some(t=>type===t||tags.has(t)))return true;
  return vocab.has(alias[0])?false:null}
const and3=(a,b)=>a===false||b===false?false:a===null||b===null?null:true;
const or3=(a,b)=>a===true||b===true?true:a===null||b===null?null:false;
// -> SUP_YES | SUP_MAYBE | SUP_NO
function supportFit(needs,skill,vocab){
  if(!needs||!needs.length)return SUP_YES;
  const w=skillWords(skill),st=[],pop=()=>st.length?st.pop():null;
  for(const t of needs){
    if(t==='AND'||t==='OR'){const b=pop(),a=pop();st.push(t==='AND'?and3(a,b):or3(a,b))}
    else if(t==='NOT'){const a=pop();st.push(a===null?null:!a)}
    else st.push(needHas(t,w,vocab))}
  const r=st.reduce(or3,false);
  return r===true?SUP_YES:r===null?SUP_MAYBE:SUP_NO}
