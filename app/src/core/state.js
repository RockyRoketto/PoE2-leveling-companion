const DOLL=[['w','Weapon'],['h','Helmet'],['s','Quiver'],['am','Amulet'],['b','Body'],['l','Ring 1'],['r','Ring 2'],['g','Gloves'],['o','Boots'],['e','Belt']];
const OFF=['Quiver','Shield','Focus'],SLOTS=['Weapon','Helmet',...OFF,'Amulet','Body','Ring','Gloves','Boots','Belt'];
const RES=['fire','cold','lightning','chaos'];

let S=Object.assign({lvl:1,zone:'',area:null,areaId:null,seen:[],deaths:0,cls:'',name:'',gear:{},pr:[0,0,0,0],cap:75,done:{},got:{},ptOff:0,alloc:null,maps:[],mapIds:[],mapCount:0,fresh:0,have:null,tab:'gear',fs:null},store.get('state',{}));
if(!S.have)S.have={};
S.gl??={};S.sup??={}; // уровни умений и вставленные камни поддержки
S.build??=S.arch==='spell'?'lich-contagion':'pathfinder-explosive-concoction';delete S.arch; // раньше билдов было два и они жили в коде
if(!S.fixSnipe){delete S.have.Snipe;S.fixSnipe=1} // раньше галочка ставилась сама, по ошибке
if(!S.fixDef||!S.fixAcc||!S.fixSpell){for(const k in S.gear){const g=S.gear[k];if(g&&g.lines&&g.lines.length){try{g.stats=parseItem(g.lines.join('\n')).stats}catch(e){}}}S.fixDef=S.fixAcc=S.fixSpell=1} // пересчёт надетого: базовая защита, меткость, «больше урона от чар»
const save=()=>store.set('state',S);
let gemV=null,gemSide=null;
let DB={items:{},skills:{},world:{acts:[],zones:{}},tree:null,end:null},last=null,veil=false,actSel=null,view=null,gameOn=false,helperOn=false,chars=[],isNew=false,veilT,drag=null;
const im=(f,c='ic')=>f?`<img class="${c}" src="/data/icons/${f}.webp" alt="">`:'';
