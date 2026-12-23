/* ---------- эндгейм: вид области, цепочка заданий, карты. Чистые функции ---------- */
function areaKind(id,zones={}){
  if(!id)return'';
  if(/^MapUberBoss_/.test(id))return'boss';
  if(/^Map/.test(id))return'map';
  if(/^Hideout/i.test(id))return'hideout';
  if(/^Sanctum_|^G2_13|^G3_10/.test(id))return'trial';
  return zones[id]?.t||/_town$/i.test(id)?'town':'campaign'}
const isMapArea=id=>/^Map/.test(id||'');
// дошёл ли персонаж до эндгейма: был в городе эндгейма или на карте
const reachedEnd=(ids)=>ids.some(i=>i==='G_Endgame_Town'||isMapArea(i));
// ярус обычной карты по уровню области (64 + ярус). Irradiated даёт +1 к уровню, поэтому может быть завышен
const mapTier=(id,level)=>areaKind(id)==='map'&&level>64?Math.min(16,level-64):0;
// уровень находок в эндгейме: на карте её уровень, в убежище и городе уровень последней карты.
// maps: последние карты, последняя в конце; иначе (испытание, кампания) уровень персонажа
function findLevel(id,level,maps,lvl){
  const k=areaKind(id);
  if((k==='map'||k==='boss')&&level)return level;
  return(k==='hideout'||k==='town')&&maps?.at(-1)?.level||lvl}
// шаги цепочки: done: отмечен кликом или был вход в область более позднего этапа; here: в область шага уже входили.
// entered: id областей, где побывал персонаж; marked: {ключ: true}
function chainState(chain,entered,marked={}){
  const hit=s=>s.ids?s.ids.some(i=>entered.includes(i)):entered.some(isMapArea);
  const reached=Math.max(0,...chain.filter(s=>s.ids&&hit(s)).map(s=>s.stage));
  return chain.map(s=>({...s,done:!!marked[s.k]||s.stage<reached,here:hit(s)}))}
