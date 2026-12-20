/* Поиск по именам (RU и EN): регистр, раскладка клавиатуры, одна опечатка, порядок выдачи. Без страницы и состояния.
   Индекс строится один раз: searchIndex(items, namesOf, extrasOf?) -> searchFind(index, query, limit?) -> [item].
   Порядок: имя целиком > начало имени > начало слова > часть слова > слово с одной опечаткой; теги (extras) слабее имён */
const SR_EN='qwertyuiop[]asdfghjkl;\'zxcvbnm,.`',SR_RU='йцукенгшщзхъфывапролджэячсмитьбюё';
const SR_TO_RU=Object.fromEntries([...SR_EN].map((c,i)=>[c,SR_RU[i]])),SR_TO_EN=Object.fromEntries([...SR_RU].map((c,i)=>[c,SR_EN[i]]));
const srNorm=s=>String(s??'').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
const srSwap=(s,m)=>[...s.toLowerCase()].map(c=>m[c]??c).join('');
// запрос в раскладке игрока и в другой: по-русски, набранное латиницей, и наоборот
const srForms=q=>{const a=[q],ru=/[a-z]/.test(q)?srSwap(q,SR_TO_RU):null,en=/[а-яё]/i.test(q)?srSwap(q,SR_TO_EN):null;
  for(const x of[ru,en])if(x&&x!==q)a.push(x);return a};
// расстояние Дамерау-Левенштейна до 1 (замена, вставка, выпадение, перестановка соседних)
function srOne(a,b){
  if(a===b)return true;const d=a.length-b.length;if(Math.abs(d)>1)return false;
  let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
  const x=a.slice(i+1),y=b.slice(i+1);
  if(!d)return x===y||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
  return d>0?x===b.slice(i):y===a.slice(i)}
const srField=(s,w)=>{const full=srNorm(s);return{full,words:full?full.split(' '):[],w}};
function searchIndex(items,namesOf,extrasOf){
  return items.map((item,n)=>{const names=namesOf(item).filter(Boolean).map(s=>srField(s,1));
    return{item,n,len:Math.min(...names.map(f=>f.full.length),99),f:[...names,...(extrasOf?extrasOf(item):[]).filter(Boolean).map(s=>srField(s,.5))]}})}
// оценка одного слова запроса по одному слову имени
function srWord(q,w){
  if(w===q)return 60;if(w.startsWith(q))return 50;if(q.length>=3&&w.includes(q))return 30;
  if(q.length>=4&&(srOne(q,w)||w.length>q.length&&srOne(q,w.slice(0,q.length))))return 18;return 0}
function srScore(ix,qs){
  let best=0;
  for(const f of ix.f){
    if(!f.full)continue;
    const full=qs.join(' ');
    let s=f.full===full?200:f.full.startsWith(full)?120:0;
    if(!s){let sum=0;
      for(const q of qs){const m=Math.max(0,...f.words.map(w=>srWord(q,w)));if(!m){sum=0;break}sum+=m}
      s=sum/qs.length}
    s=s*f.w;if(s>best)best=s}
  return best}
// порядок при равной оценке: короче имя, потом как в списке
function searchFind(index,query,limit=Infinity){
  const forms=srForms(String(query??'').toLowerCase().trim()).map(srNorm).filter(Boolean);
  if(!forms.length)return index.slice(0,limit).map(x=>x.item);
  const out=[];
  forms.forEach((q,k)=>{const qs=q.split(' ');
    for(const ix of index){const s=srScore(ix,qs)-k*3;if(s>0)out.push([ix,s])}});
  const seen=new Set(),res=[];
  out.sort((a,b)=>b[1]-a[1]||a[0].len-b[0].len||a[0].n-b[0].n);
  for(const[ix]of out){if(!seen.has(ix)){seen.add(ix);res.push(ix.item)}}
  return res.slice(0,limit)}
