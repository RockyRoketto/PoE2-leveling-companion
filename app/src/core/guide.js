/* ---------- гайд ---------- */
const steps=()=>guide.split('\n').map(l=>l.match(/^\s*(\d+)\s*[:–-]\s*(?:([а-яё]+)\s*:\s*)?(.+)$/i)).filter(Boolean).map(m=>{
  let [t,w]=m[3].split(/\s*\|\s*/);if(!w){const c=t.match(/^(.{4,60}?)(?:\s—\s|\.\s|:\s)(.+)$/);if(c)[,t,w]=c}
  return{lvl:+m[1],tag:m[2]||'',t,w:w||'',k:'s|'+m[1]+'|'+t}});
const stepSkills=s=>s.tag==='гем'?(BUILD[S.arch]||[]).filter(k=>s.t.includes(k)):[];
const concDone=()=>S.arch==='flask'&&steps().some(x=>/^Explosive Concoction/.test(x.t)&&x.tag==='гем'&&(S.done[x.k]||S.have['Explosive Concoction']));
const isDone=s=>{if(S.done[s.k])return true;if(s.tag==='шмот'&&/лук/i.test(s.t)&&concDone())return true; // со Взрывной смесью лук не нужен
  const k=stepSkills(s);if(k.length)return k.every(x=>S.have[x]);
  if(/сапоги/i.test(s.t))return(S.gear.Boots?.stats?.ms||0)>0;if(s.tag==='ресы'){const t=totals();return['fire','cold','lightning'].every(x=>t[x]>=S.cap)}return false};
const firstSkill=t=>Object.keys(GLOSS).filter(k=>t.includes(k)&&DB.skills[k]?.i).sort((a,b)=>t.indexOf(a)-t.indexOf(b)||b.length-a.length)[0];
const KICK={'гем':'Новое умение','саппорты':'Саппорты','шмот':'Ищи в луте','ресы':'Добей','асценданси':'Иди','квест':'Сделай','пассивки':'Качай'};
const anyItem=re=>Object.entries(DB.items).find(([n])=>re.test(n))?.[1];
function stepIcon(s){const k=firstSkill(s.t);if(k&&k!=='Pathfinder')return im(DB.skills[k].i);
  if(/лук/i.test(s.t))return im(DB.items['Грубый лук']);if(/сапог/i.test(s.t))return im(anyItem(/сапоги|ботинки/i));
  if(/Следопыт/.test(s.t))return im(DB.tree?.pass['Brew Concoction'].i,'ic r');if(s.tag==='шмот'||s.tag==='ресы')return im(anyItem(/железное кольцо|кольцо/i));
  return im(DB.tree?.pass['Honed Instincts'].i,'ic r')}
const R=t=>esc(String(t).replace(GL_RE,m=>GLOSS[m]));
