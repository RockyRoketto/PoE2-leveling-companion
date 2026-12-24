/* Каталог для конструктора: умения, саппорты, пассивки, классы, оружие. Без страницы и состояния.
   Названия игры: английское из data/gems.json, русское только если оно есть в data/pro.json или в GLOSS */
// какие характеристики и оружие у класса: по ним предлагаем умения в первую очередь
const CLASS_INFO={Warrior:{attr:[1,0,0],weap:['Mace']},Ranger:{attr:[0,1,0],weap:['Bow']},Huntress:{attr:[0,1,0],weap:['Spear']},
  Mercenary:{attr:[1,1,0],weap:['Crossbow']},Duelist:{attr:[1,1,0],weap:['Sword']},Shadow:{attr:[0,1,1],weap:['Dagger']},Witch:{attr:[0,0,1],weap:[]},Sorceress:{attr:[0,0,1],weap:[]},Monk:{attr:[0,1,1],weap:['Quarterstaff']},Druid:{attr:[1,0,1],weap:['Talisman']}};
const BUILD_CLASSES=()=>Object.keys(ASC_OF).filter(c=>CLASS_INFO[c]); // только классы с асценданси
// оружие билда (weapon.class), значок из data/icons. Посох и боевой посох, талисман: значки у них свои
const WEAPONS=[['mace','2hmace05'],['bow','bow05'],['crossbow','2hcrossbow05'],['spear','1hspear05'],['sword','1hsword05'],['dagger','dagger05'],['wand','wand05'],['staff','staff05'],['sceptre','sceptre05'],['quarterstaff','warstaff05'],['talisman','primaltalisman']];
// значки пустых рук по билду: оружие из weapon.class, без него по классу. off: что в левой руке, у двуручного пусто
const CASTER_WEAPON={Witch:'wand',Sorceress:'staff'};
function emptyHands(b){
  const kind=b?.weapon?.class||CLASS_INFO[b?.class]?.weap[0]?.toLowerCase()||CASTER_WEAPON[b?.class]||'bow';
  const off=kind==='bow'?'quiver':['wand','sceptre'].includes(kind)?'focus01':['mace','sword','spear'].includes(kind)?'buckler01':'';
  return{weapon:WEAPONS.find(w=>w[0]===kind)?.[1]||'',off}}
const classRu=c=>GUIDE_CLASS_RU[c]?GUIDE_CLASS_RU[c][0].toUpperCase()+GUIDE_CLASS_RU[c].slice(1):c;
const className=(c,l=I18N.lang)=>l==='ru'?classRu(c):c;
// gems.json + pro.json (gems и словарь ru для остальных) -> {all, skills, supports, vocab, by(name,support?)}
function gemCatalog(gems,pro,more={},gloss=typeof GLOSS!=='undefined'?GLOSS:{}){
  const ru=new Map(pro.map(p=>[p.en+'|'+(p.t==='Support'),p])),all=[];
  for(const g of gems){const p=ru.get(g.name+'|'+!!g.support);
    all.push({en:g.name,ru:p?.ru&&p.ru!==g.name?p.ru:gloss[g.name]||!p&&more[g.name]||'',i:p?.i||(g.support?'uncutsupportgem':'uncutskillgem'),support:!!g.support,type:g.type,tags:g.tags||'',weapons:g.weapons||'',tier:g.tier|0,needs:g.needs||[],a:[g.str,g.dex,g.int]})}
  // в данных одно имя бывает у нескольких записей (вариации, предметные копии): берём ту, у которой выше tier, то есть настоящий камень
  const best=new Map();for(const g of all){const k=g.en+'|'+g.support,o=best.get(k);if(!o||g.tier>o.tier)best.set(k,g)}
  all.splice(0,all.length,...all.filter(g=>best.get(g.en+'|'+g.support)===g));
  const skills=all.filter(g=>!g.support&&g.tier>0&&!/[{}]/.test(g.en)),supports=all.filter(g=>g.support),vocab=skillVocab(gems);
  const map=new Map(all.map(g=>[g.en+'|'+g.support,g]));
  return{all,skills,supports,vocab,by:(n,sup=false)=>map.get(n+'|'+sup)||null,
    sIndex:searchIndex(skills,g=>[g.ru,g.en],g=>g.tags.split(/,\s*/)),uIndex:searchIndex(supports,g=>[g.ru,g.en],g=>g.tags.split(/,\s*/))}}
const gemName=(g,l=I18N.lang)=>l==='ru'&&g.ru?g.ru:g.en;
// умение подходит классу: по оружию (если оно названо) или по характеристике, на которую рассчитано
function skillFitsClass(g,cls){const c=CLASS_INFO[cls];if(!c)return true;
  if(g.weapons)return c.weap.some(w=>g.weapons.includes(w))||/Any|Unarmed/.test(g.weapons);
  return g.a.some((v,i)=>v>=50&&c.attr[i])}
// список умений для выбора: по классу или все, отфильтрованный поиском
function skillChoices(cat,cls,query,all){
  const pool=all?cat.skills:cat.skills.filter(g=>skillFitsClass(g,cls));
  return query?searchFind(searchIndex(pool,g=>[g.ru,g.en],g=>g.tags.split(/,\s*/)),query):pool.slice().sort((a,b)=>a.tier-b.tier||gemName(a).localeCompare(gemName(b)))}
// саппорты для умения: подходящие, при maybe ещё и те, про которые по данным не ясно
function supportChoices(cat,skill,query,maybe){
  const g=typeof skill==='string'?cat.by(skill):skill;if(!g)return[];
  const fit=new Map(cat.supports.map(s=>[s,supportFit(s.needs,g,cat.vocab)]));
  const pool=cat.supports.filter(s=>fit.get(s)===SUP_YES||maybe&&fit.get(s)===SUP_MAYBE);
  const rank=g=>g.tier||99; // tier 0: наследные и особые саппорты, в конец
  const l=query?searchFind(searchIndex(pool,s=>[s.ru,s.en],s=>s.tags.split(/,\s*/)),query):pool.slice().sort((a,b)=>rank(a)-rank(b)||gemName(a).localeCompare(gemName(b)));
  return l.map(s=>[s,fit.get(s)])}
// заметные и ключевые узлы, до которых можно дойти от старта класса: [{id, key, steps}], ближние раньше
function nodeChoices(cls,tree){
  const root=treeRoot(cls,tree);if(root===undefined)return[];
  const near=new Map(),starts=new Set(Object.values(tree.starts));
  for(const[x,y]of tree.edges)for(const[u,v]of[[x,y],[y,x]]){if(!near.has(u))near.set(u,[]);near.get(u).push(v)}
  const dist=new Map([[root,0]]),q=[root],out=[];
  for(let i=0;i<q.length;i++){const u=q[i];if(u!==root&&tree.nodes[u]?.[2]===2)continue; // сквозь ключевой узел не ходим
    for(const v of near.get(u)||[])if(!dist.has(v)&&!starts.has(v)&&!tree.lock[v]&&tree.nodes[v]){dist.set(v,dist.get(u)+1);q.push(v)}}
  for(const[n,d]of dist){const t=tree.nodes[n][2];if(t>0&&tree.en[n]?.[0])out.push({id:+n,key:t===2,steps:d})}
  return out.sort((a,b)=>a.steps-b.steps||a.id-b.id)}
// быстрый ввод списком: «A, B» или по строке. -> {found:[gem], unknown:[{text, hint}]}
function quickParse(text,pool,index){
  const norm=new Map();for(const g of pool)for(const n of[g.en,g.ru])if(n)norm.set(srNorm(n),g);
  const found=[],unknown=[];
  for(const t of text.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean)){
    const g=norm.get(srNorm(t))||srForms(t.toLowerCase()).map(f=>norm.get(srNorm(f))).find(Boolean);
    if(g){if(!found.includes(g))found.push(g)}else unknown.push({text:t,hint:searchFind(index,t,1)[0]||null})}
  return{found,unknown}}
