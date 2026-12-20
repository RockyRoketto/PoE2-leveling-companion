/* Строки интерфейса: tt(ключ,{n:3}). Словари лежат в app/src/i18n/ru.json и en.json.
   Значение-массив: формы множественного числа (ru: 1/2-4/5+, en: 1/другое), число берётся из p.n.
   Нет ключа в текущем языке: берём английский, потом русский, иначе показываем сам ключ */
const I18N={lang:'ru',langs:['ru','en'],d:{ru:{},en:{}}};
const PLURAL={ru:n=>n%10===1&&n%100!==11?0:n%10>1&&n%10<5&&(n%100<12||n%100>14)?1:2,en:n=>n===1?0:1};
function tt(k,p){
  let v=I18N.d[I18N.lang][k]??I18N.d.en[k]??I18N.d.ru[k];
  if(v===undefined)return k;
  if(Array.isArray(v))v=v[PLURAL[I18N.lang](p?.n??0)]??v[v.length-1];
  return p?v.replace(/\{(\w+)\}/g,(m,x)=>p[x]??m):v}
const tHas=k=>I18N.d[I18N.lang][k]!==undefined;
const detectLang=()=>/^ru\b/i.test(globalThis.navigator?.language||'')?'ru':'en';
// словари грузятся синхронно до остальных скриптов: модульные константы страницы берут из них тексты при загрузке.
// Язык меняется перезагрузкой страницы. В тестах (file://) загрузка тихо не удаётся, словари подставляет тест
(function(){
  try{I18N.lang=JSON.parse(localStorage.getItem('poe2_state')||'{}').lang||detectLang()}catch{I18N.lang=detectLang()}
  if(!I18N.langs.includes(I18N.lang))I18N.lang='ru';
  for(const l of I18N.langs){try{const x=new XMLHttpRequest();x.open('GET',`/app/src/i18n/${l}.json`,false);x.send();if(x.status===200)I18N.d[l]=JSON.parse(x.responseText)}catch{}}
  if(globalThis.document)document.documentElement.lang=I18N.lang})();
// статичные тексты страницы: атрибуты data-i, data-i-aria, data-i-ph, data-i-title с ключом словаря
function applyStatic(root=document){
  root.querySelectorAll('[data-i]').forEach(e=>{e.textContent=tt(e.dataset.i)});
  for(const[a,h]of[['aria','aria-label'],['ph','placeholder'],['title','title']])
    root.querySelectorAll(`[data-i-${a}]`).forEach(e=>e.setAttribute(h,tt(e.dataset['i'+a[0].toUpperCase()+a.slice(1)])));
  document.title=tt('app.title')}
