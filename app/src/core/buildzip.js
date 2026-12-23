/* Несколько файлов .build (или zip с ними) -> один. Сайты отдают билд по этапам, уровни только в именах файлов:
   «Lvl 1-23», «Lvl 23-46». Берём эти этапы, остальное (эндгейм, пустые) перечисляем в предупреждении.
   Без страницы и состояния */
const STAGE_RE=/(?:lvl|level)\.?\s*(\d+)\s*[-–]\s*(\d+)/i;
const ZIP_MAX=50,ENTRY_MAX=2e6;
// только то, что нужно: оглавление zip и файлы без сжатия или deflate
async function unzipBuilds(buf){
  const b=new Uint8Array(buf),v=new DataView(b.buffer,b.byteOffset,b.length),out=[];
  let end=b.length-22;while(end>=0&&v.getUint32(end,true)!==0x06054b50)end--;
  if(end<0)throw Error('zip');
  let p=v.getUint32(end+16,true);
  for(let n=v.getUint16(end+10,true);n>0&&out.length<ZIP_MAX;n--){
    const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),full=v.getUint32(p+24,true),len=v.getUint16(p+28,true),at=v.getUint32(p+42,true);
    const name=new TextDecoder().decode(b.subarray(p+46,p+46+len));
    p+=46+len+v.getUint16(p+30,true)+v.getUint16(p+32,true);
    if(!/\.build$/i.test(name)||full>ENTRY_MAX||method&&method!==8)continue;
    const from=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true),data=b.subarray(from,from+size);
    out.push({name:name.split('/').pop(),text:method?await inflate(data,'deflate-raw'):new TextDecoder().decode(data)})}
  return out}

// этапы по порядку: у каждой записи появляется интервал этапа, пропавшие пассивки считаются переученными
function mergeStages(stages){
  const skills=[],slots=[],passives=new Map(),end=i=>i+1<stages.length?stages[i+1].from-1:100;
  stages.forEach(({o,from},i)=>{
    const span=e=>{const[a,b]=gbSpan(e);return[Math.max(from,a),Math.min(end(i),b)]};
    const timed=e=>{const x={...gbObj(e),level_interval:span(gbObj(e))};if(x.support_skills)x.support_skills=x.support_skills.map(timed);return x};
    skills.push(...(o.skills||[]).map(timed));
    slots.push(...(o.inventory_slots||[]).map(timed));
    for(const p of(o.passives||[]).map(gbObj)){const k=p.id+'|'+(p.weapon_set||0),was=passives.get(k); // узел сменил набор оружия: прежняя запись закончилась
      passives.set(k,{...p,level_interval:[was&&was.level_interval[1]>=from-1?was.level_interval[0]:from,end(i)]})}});
  const last=stages.at(-1).o;
  return{name:last.name,ascendancy:last.ascendancy,passives:[...passives.values()],skills,inventory_slots:slots}}

// files [{name, text}] -> текст одного .build
function joinBuilds(files){
  if(files.length===1)return files[0].text;
  const all=files.map(f=>{let o;try{o=JSON.parse(f.text.replace(/^\uFEFF/,''))}catch{}
    const m=f.name.match(STAGE_RE);return{f,o,from:m?+m[1]:0}}).filter(x=>isGameBuild(x.o));
  const full=all.filter(x=>x.o.skills?.length),stages=full.filter(x=>x.from).sort((a,b)=>a.from-b.from);
  const used=stages.length?stages:full.slice(0,1);
  if(!used.length)return files[0]?.text||'';
  const o=stages.length?mergeStages(stages):used[0].o;
  // общее имя без номера этапа
  if(stages.length)o.name=String(o.name||'').replace(STAGE_RE,'').replace(/^[\s\-–:]+/,'');
  const left=files.filter(f=>!used.some(x=>x.f===f)).map(f=>f.name.replace(/\.build$/i,'').replace(/\s*-\s*\[.*$/,''));
  return JSON.stringify({...o,_used:used.length,_skipped:left})}

async function readBuildFiles(files){
  const out=[];
  for(const f of files)if(/\.zip$/i.test(f.name))out.push(...await unzipBuilds(await f.arrayBuffer()));
    else out.push({name:f.name,text:await f.text()});
  return joinBuilds(out)}
