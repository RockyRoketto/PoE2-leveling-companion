/* Общие советы по вещам для любого билда: по уровню, акту, типу билда и скопированным вещам.
   Без страницы и состояния: всё нужное приходит в x (собирает ui/advice.js), числа в advice-data.js */
const tierAt=(k,lvl)=>ADVICE.tiers[k].filter(t=>t[0]<=lvl).at(-1);
const lastBy=(list,lvl)=>list.filter(t=>t[0]<=lvl).at(-1);
const nextBy=(list,lvl)=>list.find(t=>t[0]>lvl);
const advName=t=>I18N.lang==='ru'?t[3]:t[2];
const actByLvl=lvl=>lvl>64?7:ADVICE.acts.filter(l=>l<=lvl).length;
// уровень, которого требует вещь
const needLvl=it=>+(((it?.lines||[]).join('\n').match(/(?:Требу|Requires)[^\n]*?(?:[Уу]ров|Level)[^\d\n]*(\d+)/)||[])[1]||0);
const ADV_TYPE={melee:'lvlMelee',ranged:'lvlRanged',spell:'lvlSpell',minion:'lvlMinion'};
const ADV_LIFE=['Helmet','Body','Gloves','Boots','Belt','Amulet','Ring 1','Ring 2'];
const ADV_AIL=t=>!['fire','cold','lightning'].includes(t[1]);

// x: lvl, at уровень находок, act, kind тип билда, gear надетое, res сопротивления без штрафа, cap, got отметки заданий,
//    bag {life,mana,charms} скопированные флаконы и обереги, weapon класс оружия, noWeapon, told о чём пишет автор, gem {name,l}, zone(id)
// -> [{k, t что искать, w зачем, hot важно сейчас, ic вещь для картинки}], сначала важное
function gearAdvice(x){
  const out=[],G=x.gear||{},worn=Object.keys(G).length>0,bag=x.bag||{},told=x.told||new Set();
  const add=(k,ic,t,w,hot=false)=>{if(!told.has(k))out.push({k,ic,t,w:w.filter(Boolean).join(' '),hot})};
  const tier=k=>tierAt(k,x.at),ilvl=t=>t[0]>1?tt('adv.ilvl',{n:t[0]}):'',spelly=x.kind==='spell'||x.kind==='minion';

  const ms=tier('ms'),mn=nextBy(ADVICE.tiers.ms,x.at),run=G.Boots?.stats?.ms||0;
  if(run<ms[1])add('boots','boots',tt('adv.boots',{v:ms[1]}),[ilvl(ms),G.Boots&&(run?tt('adv.bootsHave',{v:run}):tt('adv.bootsNone')),mn&&tt('adv.bootsNext',{v:mn[1],n:mn[0]})],!!G.Boots&&!run);

  const pen=ADVICE.pen[x.act],next=ADVICE.pen[x.act+1],r=tier('res'),el=['fire','cold','lightning'].map(k=>[k,(x.res?.[k]||0)-pen]);
  const low=el.filter(e=>e[1]<x.cap).sort((a,b)=>a[1]-b[1]);
  if(low.length)add('res','res',worn?tt('adv.res',{k:low.slice(0,2).map(e=>LBL_EL(e[0])).join(', ')}):tt('adv.resAny'),
    [worn&&tt('adv.resNow',{v:el.map(([k,v])=>`${LBL_EL(k)} ${v}%`).join(', ')}),pen?tt('adv.pen',{n:pen}):'',next?tt('adv.penNext',{n:next}):'',tt('adv.resTier',{v:r[1]}),ilvl(r)],worn&&low[0][1]<0);

  const life=tier('life'),es=tier('es'),bare=ADV_LIFE.filter(s=>G[s]&&!(G[s].stats?.life>0)&&!(spelly&&(G[s].stats?.es>0||G[s].stats?.esb>0)));
  if(!worn||bare.length||ADV_LIFE.some(s=>!G[s]))add('life','life',tt(spelly?'adv.lifeEs':'adv.life'),
    [tt('adv.lifeTier',{v:life[1]}),!(spelly&&es[0]===life[0])&&ilvl(life),spelly&&tt('adv.esTier',{v:es[1]}),spelly&&ilvl(es),bare.length&&tt('adv.bare',{s:[...new Set(bare.map(s=>tt('slot.'+s)))].join(', ')})]);

  if(!x.noWeapon&&x.kind!=='flask'){
    const cls=x.weapon,mine=x.kind==='spell'?(cls==='staff'||cls==='wand'?[cls]:cls?[]:['wand','staff']):x.kind==='minion'?(!cls||cls==='sceptre'?['sceptre']:[]):['phys'];
    const req=needLvl(G.Weapon),old=mine.length&&req&&tierAt(mine[0],req)&&tierAt(mine[0],req)[0]<tier(mine[0])[0];
    if(mine.length)add('weapon',cls||{spell:'wand',minion:'sceptre',melee:'mace',ranged:'bow'}[x.kind],cls?tt('adv.weaponIs',{w:tt('weapon.'+cls)}):tt('slot.Weapon'),
      [...mine.map(k=>tt('adv.w.'+k,{v:tier(k)[1]})),ilvl(tier(mine[0])),x.kind==='minion'&&tt('adv.sceptreSpirit'),old&&tt('adv.weaponOld',{n:req})],!!old)}
  const lk=ADV_TYPE[x.kind],lt=lk&&tier(lk);
  if(lt&&!((G.Amulet?.stats?.gemlvl||0)>=lt[1]))add('gemlvl','amulet',tt('adv.'+lk,{v:lt[1]}),[tt('adv.on.'+lk),ilvl(lt)]);

  const fl=['life','mana'].map(k=>[k,lastBy(ADVICE[k],x.lvl)]).filter(([k,t])=>(bag[k]||0)<t[0]);
  if(fl.length){const n=nextBy(ADVICE.life,x.lvl);
    add('flask',fl[0][1][3],fl.map(f=>advName(f[1])).join(', '),[...fl.map(([k,t])=>tt('adv.fl.'+k,{v:t[1]})),n&&tt('adv.flNext',{n:n[0]})],fl.some(([k,t])=>bag[k]&&bag[k]<t[0]))}

  const has=t=>(bag.charms||[]).includes(t[1]),open=ADVICE.charms.filter(t=>t[0]<=x.lvl&&!has(t));
  const stone=el.slice().sort((a,b)=>a[1]-b[1]).map(e=>open.find(t=>t[1]===e[0])).find(Boolean),ail=open.filter(ADV_AIL).at(-1),q=ADVICE.charmQuest,pick=[stone,ail].filter(Boolean);
  if(pick.length)add('charm',pick[0][3],pick.map(advName).join(', '),
    [...pick.map(t=>ADV_AIL(t)?tt('adv.ch.'+t[1]):tt('adv.chRes',{v:ADVICE.charmRes,k:LBL_EL(t[1])})),tt('adv.chBelt'),x.act===q[0]&&!x.got?.[`b|${q[1]}|${q[2]}`]&&tt('adv.chQuest',{z:x.zone(q[1])})]);

  const sq=ADVICE.spiritQuests.find(([a,z,n])=>a>=x.act&&!(n&&x.got?.[`b|${z}|${n}`])),sp=tier('spirit'),noSp=!G.Amulet?.stats?.spirit&&!G.Body?.stats?.spirit;
  if(sq||sp&&noSp)add('spirit','spirit',tt('adv.spirit'),[sq&&tt('adv.spQuest',{v:sq[3],a:sq[0],z:x.zone(sq[1])}),sp&&noSp&&tt('adv.spItem',{v:sp[1]}),sp&&noSp&&ilvl(sp)]);

  let c=1;while(c<20&&GEM_REQ[c+1]<=x.lvl)c++;
  const behind=x.gem&&x.gem.l<c;
  if(behind||c<20)add('gems','gems',behind?tt('adv.gemUp',{name:x.gem.name,n:c}):tt('adv.gems',{n:c}),[behind&&tt('adv.gemNow',{n:x.gem.l}),c<20&&tt('adv.gemNext',{n:c+1,l:GEM_REQ[c+1]})],!!behind);
  return out.map((a,i)=>[a,i]).sort((a,b)=>b[0].hot-a[0].hot||a[1]-b[1]).map(a=>a[0])}
const LBL_EL=k=>tt('lbl.'+k).toLowerCase();

// скопированный флакон или оберег: что это -> {life:16} | {mana:16} | {charm:'fire'} | null
function flaskOf(it){
  const s=[it?.name,it?.base].filter(Boolean).join('\n').toLowerCase(),hit=l=>l.find(t=>s.includes(t[2].toLowerCase())||s.includes(t[3].toLowerCase()));
  for(const k of['life','mana']){const t=hit(ADVICE[k]);if(t)return{[k]:t[0]}}
  const c=hit(ADVICE.charms);return c?{charm:c[1]}:null}
