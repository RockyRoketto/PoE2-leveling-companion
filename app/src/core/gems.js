/* ---------- выпал камень: что с ним делать ---------- */
const GEM_REQ=[0,0,3,6,10,14,18,22,26,31,36,41,46,52,58,64,66,72,78,84,90]; // уровень камня -> уровень персонажа
const GEM_MIN={'Escape Shot':1,'Snipe':3,'Ice Shot':5,'Elemental Weakness':7,'Frost Bomb':1};
const GEM_SUP={'Escape Shot':['Ice Bite I'],'Snipe':['Elemental Armament I','Cold Attunement'],'Ice Shot':['Elemental Armament I','Cold Attunement'],'Herald of Ice':['Elemental Armament I']};
const GEM_IC={skill:'uncutskillgem',sup:'uncutsupportgem',spirit:'uncutskillgembuff'},GEM_RU={skill:'Камень умения',sup:'Камень поддержки',spirit:'Камень духа'};
const gl=k=>S.gl[k]||GEM_MIN[k];
function gemAdvice(type,l){ // l: уровень камня, если известен
  const h=k=>S.have[k],ru=k=>GLOSS[k],later=!h('Frost Bomb')&&S.lvl<22?' Позже сделаешь из него Морозную бомбу.':'';
  if(type==='skill'){
    const list=Object.keys(GEM_MIN).filter(k=>!h(k)&&!(k==='Escape Shot'&&h('Ice Shot')));
    const n=list.find(k=>S.lvl>=skLvl(k)&&(!l||l>=GEM_MIN[k]));
    if(n)return{t:`Выучи ${ru(n)}`,w:l?'Нажми на камень и выбери это умение':`Подойдёт камень ${GEM_MIN[n]} уровня или выше`,b:'Выучил',a:['learn',n,l||GEM_MIN[n]]};
    const up=[...(h('Explosive Concoction')?['Elemental Weakness','Frost Bomb']:h('Ice Shot')?['Ice Shot','Snipe']:['Escape Shot','Snipe'])].filter(h);
    if(!up.length)return{t:'Отложи',w:'Сейчас билду не нужен'};
    const nx=list.filter(k=>k!=='Frost Bomb'&&S.lvl<skLvl(k))[0],soon=nx?` На ${skLvl(nx)} уровне из камня ${GEM_MIN[nx]}+ выучишь ${ru(nx)}.`:'';
    if(l){const k=up.find(x=>l>gl(x));
      if(!k)return{t:'Отложи',w:`${ru(up[0])} уже ${gl(up[0])} уровня, этот камень его не усилит.${later}`};
      if(GEM_REQ[l]>S.lvl)return{t:`Придержи до ${GEM_REQ[l]} уровня`,w:`Потом прокачаешь им ${ru(k)}`};
      return{t:`Прокачай ${ru(k)}`,w:`Станет ${l} уровня вместо ${gl(k)}, будет бить сильнее`,b:'Прокачал',a:['up',k,l]}}
    const k=up[0],t=Math.min(20,gl(k)+1);
    return GEM_REQ[t]<=S.lvl?{t:`Прокачай ${ru(k)}`,w:`Сейчас уровень ${gl(k)}, нужен камень ${t} уровня или выше. Слабее отложи.${soon}`,b:'Прокачал',a:['up',k,t]}
      :{t:`Отложи до ${GEM_REQ[t]} уровня`,w:`${ru(k)} уже ${gl(k)} уровня, дальше нужен камень ${t}+, а он с ${GEM_REQ[t]} уровня.${soon}`}}
  if(type==='sup'){
    for(const k of [h('Ice Shot')?'Ice Shot':'Escape Shot','Snipe','Herald of Ice'])if(h(k))for(const x of GEM_SUP[k])if(!S.sup[k+'|'+x])return{t:`Сделай ${ru(x)}`,w:`Вставь в умение ${ru(k)}`,b:'Вставил',a:['sup',k+'|'+x,1]};
    return{t:'Отложи',w:'Всё нужное уже вставлено, пригодится под следующее умение'}}
  if(h('Herald of Ice'))return{t:'Отложи',w:'Вестник льда уже есть, больше духа пока не на что'};
  if(l&&l<4)return{t:'Отложи',w:'Для Вестника льда нужен камень духа 4 уровня или выше'};
  return S.lvl>=skLvl('Herald of Ice')?{t:'Выучи Вестник льда',w:'Нужен камень 4 уровня или выше и 30 духа за Хозяина в Туманах во Фрейторне',b:'Выучил',a:['learn','Herald of Ice',l||4]}
    :{t:`Придержи до ${skLvl('Herald of Ice')} уровня`,w:'Сделаешь Вестник льда, нужен камень 4 уровня или выше'}}
const gemBtn=(x,c)=>x.a?`<button class="${c}" data-gem="${esc(x.a.join('~'))}">${x.b}</button>`:'';
const gemsOn=()=>S.arch==='flask'&&DB.skills['Escape Shot'];
function gemDrop(txt){const m=txt.match(/^(?!(?:Класс предмета|Item Class)).*(?:Неогран[её]нн\S* кам\S+ (умени|поддержк|дух)|Uncut (Skill|Support|Spirit) Gem).*$/im);if(!m||!gemsOn())return null;
  const k=(m[1]||m[2]).toLowerCase(),lv=m[0].match(/(?:уров\S*|level)\D{0,3}(\d+)/i)||txt.match(/^(?:Уровень|Level):\s*(\d+)/im);
  return{type:/умен|skill/.test(k)?'skill':/подд|supp/.test(k)?'sup':'spirit',l:lv?+lv[1]:null}}
