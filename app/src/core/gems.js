/* ---------- выпал камень: что с ним делать ---------- */
const GEM_REQ=[0,0,3,6,10,14,18,22,26,31,36,41,46,52,58,64,66,72,78,84,90]; // уровень камня -> уровень персонажа
const GEM_IC={skill:'uncutskillgem',sup:'uncutsupportgem',spirit:'uncutskillgembuff'},GEM_RU={skill:'Камень умения',sup:'Камень поддержки',spirit:'Камень духа'};
const gemMin=k=>skillOf(k)?.source?.gem||0; // с какого уровня камня доступно умение
const gl=k=>S.gl[k]||gemMin(k);
const ofKind=t=>build.skills.filter(s=>s.source?.kind===t&&s.source.gem).map(s=>s.id);
const mainFirst=a=>a.map(k=>[k,skillOf(k).main?0:1]).sort((x,y)=>x[1]-y[1]).map(x=>x[0]);
function gemAdvice(type,l){ // l: уровень камня, если известен
  const h=k=>S.have[k],ru=ruName;
  if(type==='skill'){
    const all=ofKind('skill').filter(k=>!replaced(k)).sort((a,b)=>skLvl(a)-skLvl(b)||gemMin(b)-gemMin(a)),list=all.filter(k=>!h(k));
    const n=list.find(k=>S.lvl>=skLvl(k)&&(!l||l>=gemMin(k)));
    if(n)return{t:`Выучи ${ru(n)}`,w:l?'Нажми на камень и выбери это умение':`Подойдёт камень ${gemMin(n)} уровня или выше`,b:'Выучил',a:['learn',n,l||gemMin(n)]};
    const up=mainFirst(all.filter(h).sort((a,b)=>gemMin(b)-gemMin(a))),wait=list.filter(k=>S.lvl<skLvl(k));
    if(!up.length)return{t:'Отложи',w:'Сейчас билду не нужен'};
    const nx=wait[0],soon=nx?` На ${skLvl(nx)} уровне из камня ${gemMin(nx)}+ выучишь ${ru(nx)}.`:'';
    if(l){const k=up.find(x=>l>gl(x)),lt=wait.filter(x=>l>=gemMin(x)).pop();
      if(!k)return{t:'Отложи',w:`${ru(up[0])} уже ${gl(up[0])} уровня, этот камень его не усилит.${lt?` Пригодится на ${skLvl(lt)} уровне: ${ru(lt)}.`:''}`};
      if(GEM_REQ[l]>S.lvl)return{t:`Придержи до ${GEM_REQ[l]} уровня`,w:`Потом прокачаешь им ${ru(k)}`};
      return{t:`Прокачай ${ru(k)}`,w:`Станет ${l} уровня вместо ${gl(k)}, будет бить сильнее`,b:'Прокачал',a:['up',k,l]}}
    const k=up[0],t=Math.min(20,gl(k)+1);
    return GEM_REQ[t]<=S.lvl?{t:`Прокачай ${ru(k)}`,w:`Сейчас уровень ${gl(k)}, нужен камень ${t} уровня или выше. Слабее отложи.${soon}`,b:'Прокачал',a:['up',k,t]}
      :{t:`Отложи до ${GEM_REQ[t]} уровня`,w:`${ru(k)} уже ${gl(k)} уровня, дальше нужен камень ${t}+, а он с ${GEM_REQ[t]} уровня.${soon}`}}
  if(type==='sup'){
    for(const k of mainFirst(skillIds()))if(h(k)&&!replaced(k))for(const x of skillOf(k).supports||[])if(!S.sup[k+'|'+x])return{t:`Сделай ${ru(x)}`,w:`Вставь в умение ${ru(k)}`,b:'Вставил',a:['sup',k+'|'+x,1]};
    return{t:'Отложи',w:'Всё нужное уже вставлено, пригодится под следующее умение'}}
  const sp=ofKind('spirit').filter(k=>!replaced(k)),k=sp.filter(x=>!h(x)).sort((a,b)=>skLvl(a)-skLvl(b))[0];
  if(!k)return{t:'Отложи',w:sp.length?`${ru(sp[0])} уже есть, больше духа пока не на что`:'Билду не нужен'};
  const m=gemMin(k),note=loc(skillOf(k).source.note);
  if(l&&l<m)return{t:'Отложи',w:`Нужен камень духа ${m} уровня или выше: ${ru(k)}`};
  return S.lvl>=skLvl(k)?{t:`Выучи ${ru(k)}`,w:`Нужен камень ${m} уровня или выше${note?' и '+note:''}`,b:'Выучил',a:['learn',k,l||m]}
    :{t:`Придержи до ${skLvl(k)} уровня`,w:`Сделаешь ${ru(k)}, нужен камень ${m} уровня или выше`}}
const gemBtn=(x,c)=>x.a?`<button class="${c}" data-gem="${esc(x.a.join('~'))}">${x.b}</button>`:'';
const gemsOn=()=>build.skills.some(s=>s.source?.gem&&DB.skills[s.id]);
function gemDrop(txt){const m=txt.match(/^(?!(?:Класс предмета|Item Class)).*(?:Неогран[её]нн\S* кам\S+ (умени|поддержк|дух)|Uncut (Skill|Support|Spirit) Gem).*$/im);if(!m||!gemsOn())return null;
  const k=(m[1]||m[2]).toLowerCase(),lv=m[0].match(/(?:уров\S*|level)\D{0,3}(\d+)/i)||txt.match(/^(?:Уровень|Level):\s*(\d+)/im);
  return{type:/умен|skill/.test(k)?'skill':/подд|supp/.test(k)?'sup':'spirit',l:lv?+lv[1]:null}}
