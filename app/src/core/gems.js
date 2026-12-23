/* ---------- выпал камень: что с ним делать ---------- */
const GEM_IC={skill:'uncutskillgem',sup:'uncutsupportgem',spirit:'uncutskillgembuff'};
const gemMin=k=>skillOf(k)?.source?.gem||0; // с какого уровня камня доступно умение
const gl=k=>S.gl[k]||gemMin(k);
const ofKind=t=>build.skills.filter(s=>s.source?.kind===t&&s.source.gem).map(s=>s.id);
const mainFirst=a=>a.map(k=>[k,skillOf(k).main?0:1]).sort((x,y)=>x[1]-y[1]).map(x=>x[0]);
function gemAdvice(type,l){ // l: уровень камня, если известен
  const h=k=>S.have[k],ru=skName;
  if(type==='skill'){
    const all=ofKind('skill').filter(k=>!replaced(k)).sort((a,b)=>skLvl(a)-skLvl(b)||gemMin(b)-gemMin(a)),list=all.filter(k=>!h(k));
    const n=list.find(k=>S.lvl>=skLvl(k)&&(!l||l>=gemMin(k)));
    if(n)return{t:tt('gem.learn',{name:ru(n)}),w:l?tt('gem.pressPick'):tt('gem.anyLevel',{n:gemMin(n)}),b:tt('btn.learned'),a:['learn',n,l||gemMin(n)]};
    const up=mainFirst(all.filter(h).sort((a,b)=>gemMin(b)-gemMin(a))),wait=list.filter(k=>S.lvl<skLvl(k));
    if(!up.length)return{t:tt('gem.skip'),w:tt('gem.notNeeded')};
    const nx=wait[0],soon=nx?tt('gem.soon',{lvl:skLvl(nx),gem:gemMin(nx),name:ru(nx)}):'';
    if(l){const k=up.find(x=>l>gl(x)),lt=wait.filter(x=>l>=gemMin(x)).pop();
      if(!k)return{t:tt('gem.skip'),w:tt('gem.noUp',{name:ru(up[0]),n:gl(up[0])})+(lt?tt('gem.useAt',{lvl:skLvl(lt),name:ru(lt)}):'')};
      if(GEM_REQ[l]>S.lvl)return{t:tt('gem.holdUntil',{n:GEM_REQ[l]}),w:tt('gem.thenLevel',{name:ru(k)})};
      return{t:tt('gem.levelUp',{name:ru(k)}),w:tt('gem.becomes',{n:l,old:gl(k)}),b:tt('gem.btnUp'),a:['up',k,l]}}
    const k=up[0],tl=Math.min(20,gl(k)+1);
    return GEM_REQ[tl]<=S.lvl?{t:tt('gem.levelUp',{name:ru(k)}),w:tt('gem.nowLevel',{cur:gl(k),n:tl,soon}),b:tt('gem.btnUp'),a:['up',k,tl]}
      :{t:tt('gem.skipUntil',{n:GEM_REQ[tl]}),w:tt('gem.nextNeed',{name:ru(k),cur:gl(k),n:tl,req:GEM_REQ[tl],soon})}}
  if(type==='sup'){
    for(const k of mainFirst(skillIds()))if(h(k)&&!replaced(k))for(const x of supAt(skillOf(k),S.lvl))if(!S.sup[k+'|'+x])return{t:tt('gem.make',{name:ru(x)}),w:tt('gem.insertInto',{name:ru(k)}),b:tt('gem.btnInserted'),a:['sup',k+'|'+x,1]};
    return{t:tt('gem.skip'),w:tt('gem.allIn')}}
  const sp=ofKind('spirit').filter(k=>!replaced(k)),k=sp.filter(x=>!h(x)).sort((a,b)=>skLvl(a)-skLvl(b))[0];
  if(!k)return{t:tt('gem.skip'),w:sp.length?tt('gem.noMoreSpirit',{name:ru(sp[0])}):tt('gem.notNeededB')};
  const m=gemMin(k),note=loc(skillOf(k).source.note);
  if(l&&l<m)return{t:tt('gem.skip'),w:tt('gem.spiritMin',{n:m,name:ru(k)})};
  return S.lvl>=skLvl(k)?{t:tt('gem.learn',{name:ru(k)}),w:tt('gem.needGem',{n:m})+(note?tt('gem.andNote',{note}):''),b:tt('btn.learned'),a:['learn',k,l||m]}
    :{t:tt('gem.holdUntil',{n:skLvl(k)}),w:tt('gem.willMake',{name:ru(k),n:m})}}
const gemBtn=(x,c)=>x.a?`<button class="${c}" data-gem="${esc(x.a.join('~'))}">${x.b}</button>`:'';
const gemsOn=()=>build.skills.some(s=>s.source?.gem&&DB.skills[s.id]);
function gemDrop(txt){const m=txt.match(/^(?!(?:Класс предмета|Item Class)).*(?:Неогран[её]нн\S* кам\S+ (умени|поддержк|дух)|Uncut (Skill|Support|Spirit) Gem).*$/im);if(!m||!gemsOn())return null;
  const k=(m[1]||m[2]).toLowerCase(),lv=m[0].match(/(?:уров\S*|level)\D{0,3}(\d+)/i)||txt.match(/^(?:Уровень|Level):\s*(\d+)/im);
  return{type:/умен|skill/.test(k)?'skill':/подд|supp/.test(k)?'sup':'spirit',l:lv?+lv[1]:null}}
