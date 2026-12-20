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
