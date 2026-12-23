/* ---------- последние ошибки страницы для отчёта. Первый скрипт: ловит и ошибки загрузки остальных ---------- */
const PAGE_ERRORS=[],MAX_ERRORS=10;
function noteError(msg,src,line){
  if(!msg)return;
  const at=src?` @ ${String(src).replace(/^https?:\/\/[^/]+\//,'')}:${line||0}`:'';
  PAGE_ERRORS.push(String(msg).slice(0,300)+at);
  if(PAGE_ERRORS.length>MAX_ERRORS)PAGE_ERRORS.shift();
}
if(globalThis.addEventListener){
  addEventListener('error',e=>noteError(e.message,e.filename,e.lineno));
  addEventListener('unhandledrejection',e=>noteError('unhandled: '+(e.reason?.stack?.split('\n').slice(0,2).join(' ')||e.reason)));
}
