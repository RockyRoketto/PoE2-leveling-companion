/* Endgame: area kinds, campaign hints off, passive count, quest chain. Area lines and ids of the state are made up */
const inCampaign=over=>Object.assign(S,{lvl:5,areaId:'G1_1',area:1,zone:'',seen:['G1_1'],got:{},alloc:[],mapIds:[]},over);
test('endgame: kinds of areas',()=>eq(['G1_2','G1_town','G_Endgame_Town','HideoutFelled','MapSteamingSprings','MapUberBoss_Monolith','Sanctum_1','G2_13','G3_10'].map(i=>areaKind(i,DB.world.zones)),
  ['campaign','town','town','hideout','map','boss','trial','trial','trial']));
test('endgame: the campaign works as before',()=>{inCampaign();eq([inEnd(),zoneId(),curAct(),nextZone()],[false,'G1_1',1,'G1_2'])});
test('endgame: a map never leads back to the campaign',()=>{inCampaign({lvl:66,areaId:'MapSteamingSprings',zone:'Clearfell',area:2,seen:['G1_1','G_Endgame_Town']});
  eq([inEnd(),zoneId(),curAct(),nextZone()],[true,null,6,undefined])});
test('endgame: the hideout and a trial stay endgame',()=>{for(const areaId of['HideoutFelled','G2_13']){inCampaign({areaId,seen:['G1_1','G_Endgame_Town']});eq([inEnd(),zoneId(),nextZone()],[true,null,undefined])}});
test('endgame: unknown passives do not count',()=>{inCampaign({lvl:66,alloc:['a1','b2','AscendancyX','atlas_1','atlas_2']});eq(spent(),2)});
test('endgame: level of drops',()=>{const maps=[{id:'MapForge',level:72}];
  eq([findLevel('MapForge',72,maps,66),findLevel('HideoutFelled',60,maps,66),findLevel('G_Endgame_Town',65,maps,66),findLevel('G2_13',22,maps,66),findLevel('HideoutFelled',60,[],66)],[72,72,72,66,66])});
test('endgame: map tier',()=>eq([mapTier('MapForge',70),mapTier('MapForge',81),mapTier('MapUberBoss_Monolith',74),mapTier('MapForge',64)],[6,16,0,0]));
test('endgame: quest chain',()=>{const chain=[{k:'first',stage:1},{k:'tower',stage:2,ids:['MapUniqueInitialTower']},
    {k:'west',stage:3,ids:['MapUniqueReactor_01']},{k:'east',stage:3,ids:['MapUniqueReactor_03']},{k:'lost',stage:4,ids:[]},{k:'origin',stage:5,ids:['MapUberBoss_Divinity']}];
  const flags=(entered,marked)=>chainState(chain,entered,marked).map(s=>(s.done?'d':'')+(s.here?'h':'')||'-');
  eq(flags([]),['-','-','-','-','-','-']);
  eq(flags(['MapForge']),['h','-','-','-','-','-']);
  eq(flags(['MapForge','MapUniqueReactor_03']),['dh','d','-','h','-','-']);
  eq(flags(['MapUniqueReactor_01'],{lost:true}),['dh','d','h','-','d','-'])});
