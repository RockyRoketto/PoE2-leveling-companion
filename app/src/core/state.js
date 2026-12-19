const DOLL=[['w','Weapon','Оружие'],['h','Helmet','Шлем'],['s','Quiver','Колчан'],['am','Amulet','Амулет'],['b','Body','Доспех'],['l','Ring 1','Кольцо'],['r','Ring 2','Кольцо'],['g','Gloves','Перчатки'],['o','Boots','Сапоги'],['e','Belt','Пояс']];
const OFF=['Quiver','Shield','Focus'],SLOTS=['Weapon','Helmet',...OFF,'Amulet','Body','Ring','Gloves','Boots','Belt'];
const RES=['fire','cold','lightning','chaos'];

let S=Object.assign({lvl:1,arch:'flask',zone:'',area:null,areaId:null,seen:[],deaths:0,cls:'',name:'',gear:{},pr:[0,0,0,0],cap:75,done:{},got:{},ptOff:0,alloc:null,fresh:0,have:null,tab:'gear',fs:null},store.get('state',{}));
if(!S.have)S.have={};
S.gl??={};S.sup??={}; // уровни умений и вставленные камни поддержки
if(!S.fixEsc){if(S.arch==='flask')S.have['Escape Shot']=true;S.fixEsc=1} // подтверждено игроком
if(!S.fixSnipe){delete S.have.Snipe;S.fixSnipe=1} // раньше галочка ставилась сама, по ошибке
if(!S.fixDef){for(const k in S.gear){const g=S.gear[k];if(g&&g.lines&&g.lines.length){try{g.stats=parseItem(g.lines.join('\n')).stats}catch(e){}}}S.fixDef=1} // пересчёт надетого с базовой защитой
const save=()=>store.set('state',S);
let gemV=null,gemSide=null;
let DB={items:{},skills:{},world:{acts:[],zones:{}},tree:null},guide=store.get('custom',null),last=null,veil=false,actSel=null,view=null,gameOn=false,helperOn=false,veilT,drag=null;
if(!guide||guide.startsWith('1: асценданси: Создавай персонажа')||/\d: гем: Snipe \| (Один жирный|Стартовый)/.test(guide))guide=GUIDE_PF;
const im=(f,c='ic')=>f?`<img class="${c}" src="/data/icons/${f}.webp" alt="">`:'';
