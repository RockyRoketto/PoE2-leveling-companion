/* ---------- вещи ---------- */
const itemIcon=it=>{if(!it)return null;const f=s=>s&&(DB.items[s]||DB.items[Object.keys(DB.items).filter(n=>s.includes(n)).sort((a,b)=>b.length-a.length)[0]]);return f(it.name)||f(it.base)||null};
const rar=it=>/Уник|Unique/i.test(it.rarity||'')?3:/Редк|Rare/i.test(it.rarity||'')?2:/Волш|Magic/i.test(it.rarity||'')?1:0;
function itemTip(it){
  let body='';
  if(it.lines){body=it.lines.join('\n').split('--------').slice(1).map(x=>x.split('\n').map(l=>l.trim()).filter(l=>l&&!/^\{/.test(l))).filter(x=>x.length).map(x=>'<section>'+x.map(l=>{
      l=l.replace(/\s*\(augmented\)/g,'');const p=l.match(/^([^:+\d]{3,40}:)\s*(.+)$/);
      if(p&&!/^(?:Дарует|Grants)/.test(l))return`<div class="p">${esc(p[1])} <b>${esc(p[2])}</b></div>`;
      return/\d|^(?:Дарует|Grants)/.test(l)?`<div class="m">${esc(l).replace(/\(([\d.,]+[-–—][\d.,]+)\)/g,' <i>($1)</i>')}</div>`:`<div class="p">${esc(l)}</div>`}).join('')+'</section>').join('')}
  else body='<section>'+(Object.entries(it.stats||{}).map(([k,v])=>`<div class="m">${LBL[k]||k}: ${v}</div>`).join(''))+'<div class="p">'+tt('gear.recopy')+'</div></section>';
  return[`t${rar(it)}`,`<header>${esc(it.name)}${it.base&&it.base!==it.name?'<br>'+esc(it.base):''}</header>${body}<section class="f">${tt('gear.score')}: ${score(it)}</section>`]}
const EMPTY={Quiver:'Колчан охотничьих стрел',Helmet:'Потрёпанный капюшон',Body:'Ржавая кираса',Gloves:'Верёвочные манжеты',Boots:'Кольчужные сабатоны',Amulet:'Алый амулет','Ring 1':"Железное кольцо",'Ring 2':"Железное кольцо",Belt:"Матерчатый пояс"};
function tGear(){
  const G=S.gear;let h='';
  if(last)h+=`<div class="last" data-tip="last">${im(itemIcon(last.it),'')}<div><b class="${last.c}">${last.big}</b><br>${esc(last.it.name)}</div>${last.can?`<button class="gbtn" data-a="wear">${tt('btn.worn')}</button>`:''}</div>`;
  const hands=emptyHands(build),blank=k=>k==='Weapon'?[hands.weapon,k]:k!=='Quiver'?[DB.items[EMPTY[k]],k]:hands.off==='quiver'?[DB.items[EMPTY.Quiver],k]:[hands.off,'Offhand'];
  return h+`<div class="doll">${DOLL.map(([a,k])=>{const key=k==='Quiver'?OFF.find(x=>G[x])||k:k,g=G[key];
    return g?`<div class="sl it r${rar(g)}" style="grid-area:${a}" data-tip="gear:${key}">${im(itemIcon(g),'')||esc(g.name)}<span class="nm">${esc(g.name)}</span></div>`:`<div class="sl em" style="grid-area:${a}">${im(blank(k)[0],'')}<span>${tt('slot.'+blank(k)[1])}</span></div>`}).join('')}</div>${wantedGear()}${adviceList()}`}
