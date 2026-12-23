/* ---------- библиотека своих гайдов: чистые функции над списком билдов ---------- */
const GUIDE_NAME_MAX=60;
const guideId=b=>'u'+textHash(JSON.stringify(b)).toString(36);
// новый гайд: тот же id заменяет старый и встаёт в конец списка
const guidesAdd=(list,b)=>[...list.filter(x=>x.id!==b.id),b];
const guideName=s=>String(s??'').replace(/\s+/g,' ').trim().slice(0,GUIDE_NAME_MAX);
// пустое имя не принимается: список остаётся прежним
const guidesRename=(list,id,name)=>{const n=guideName(name);return n?list.map(b=>b.id===id?{...b,name:n}:b):list};
const guidesRemove=(list,id)=>list.filter(b=>b.id!==id);
// какой гайд открыть после удаления: текущий, если он остался, иначе последний в списке, иначе пусто
const guidesAfterRemove=(list,cur)=>list.some(b=>b.id===cur)?cur:list.at(-1)?.id||'';
/* резервная копия: файл со всеми своими гайдами и прогрессом персонажей */
const BACKUP_KIND='poe-leveling-companion/guides';
// version остаётся 1: прошлые версии программы прочитают из нового файла гайды и пропустят персонажей
const guidesBackup=(list,chars={})=>JSON.stringify({kind:BACKUP_KIND,version:1,guides:list.map(({user,...b})=>b),chars},null,1);
// -> {list, n, chars} или {error}; битые гайды пропускаются (bad), гайд с тем же id заменяется; в старых копиях chars пуст
function guidesRestore(list,text,valid){
  let d;try{d=JSON.parse(String(text).replace(/^\uFEFF/,''))}catch{return{error:'backup'}}
  if(d?.kind!==BACKUP_KIND||d.version!==1||!Array.isArray(d.guides))return{error:'backup'};
  const good=d.guides.filter(b=>b&&typeof b.id==='string'&&/^[\w-]{1,80}$/.test(b.id)&&valid(b));
  const chars=Object.fromEntries(Object.entries(d.chars||{}).filter(([n])=>charNameOk(n)).map(([n,c])=>[n,charClean(c)]).filter(([,c])=>c));
  return{list:good.reduce(guidesAdd,list),n:good.length,bad:d.guides.length-good.length,chars}}
