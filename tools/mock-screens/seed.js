// Mock accounts for README screenshots: runs the real game logic (cloudfunctions/api/handler.js) on an
// in-memory database. Nothing here touches the live cloud database.
const memRepo=require('../../tests/memrepo.js');
const {handle,settleWeek}=require('../../cloudfunctions/api/handler.js');
const R=require('../../shared/rules.js');

const bj=s=>Date.parse(s+'+08:00');
const NOW=bj('2026-12-10T21:00:00');               // Thursday evening
const LAST_MON=bj('2026-11-30T09:00:00'),LAST_SYNC=bj('2026-12-06T19:00:00'),SETTLE=bj('2026-12-06T20:00:00');
const GEAR=[{id:'gear-8',x:.86,y:.61,size:.8},{id:'gear-10',x:.72,y:.61,size:.8},{id:'gear-3',x:.94,y:.61,size:.8}];

// nickname, species, fish name, decor, last week's 7 days, this week's Mon–Thu
const PLAYERS=[
  ['me','阿龙',15,'紫电',[{id:'led-3'},{id:'sand-5'},{id:'plant-7',x:.12,y:.78,size:1.3},{id:'wood-1',x:.5,y:.84,size:1},{id:'rock-1',x:.75,y:.9,size:1.1},{id:'plant-2',x:.32,y:.92,size:.9}],
    [8200,11000,9600,7400,12800,15200,6100],[10400,9300,12600,8800]],
  ['p1','夜跑的小王',21,'小白',[{id:'led-9'},{id:'sand-2'},{id:'rock-9',x:.3,y:.84,size:1.4},{id:'rock-4',x:.45,y:.92,size:.8},{id:'plant-9',x:.8,y:.78,size:1.3}],
    [14200,16800,12100,15500,18900,19800,17600],[16200,15800,18400,14900]],
  ['p2','雷龙爸爸',4,'',[{id:'led-2'},{id:'sand-1'},{id:'wood-3',x:.45,y:.84,size:1},{id:'cave-4',x:.75,y:.92,size:.9},{id:'plant-3',x:.15,y:.82,size:1.2}],
    [9800,10200,11500,9900,10800,13400,12200],[12800,13600,11900,13200]],
  ['p3','Mia',17,'草莓',[{id:'led-7'},{id:'sand-7'},{id:'plant-5',x:.2,y:.84,size:1.2},{id:'plant-2',x:.7,y:.8,size:1.3},{id:'rock-6',x:.5,y:.92,size:.9}],
    [12000,8800,10100,14500,9900,16600,11200],[9200,14100,10300,12900]],
  ['p4','一万步不罢休',25,'金条',[{id:'led-1'},{id:'sand-4'},{id:'wood-6',x:.35,y:.8,size:1.1},{id:'rock-3',x:.6,y:.92,size:1},{id:'plant-4',x:.2,y:.93,size:1}],
    [10000,10200,10050,10100,10300,10000,10400],[10100,10200,10050,10300]],
  ['p5','老周',9,'',[{id:'led'},{id:'sand-6'},{id:'rock-7',x:.7,y:.9,size:1.2},{id:'plant-1',x:.3,y:.92,size:1}],
    [6200,7400,5800,8100,9200,11800,7600],[7800,6900,8800,9400]],
  ['p6','鱼缸设计师',14,'琥珀',[{id:'led-4'},{id:'sand-5'},{id:'plant-7',x:.08,y:.76,size:1.4},{id:'plant-9',x:.22,y:.78,size:1.2},{id:'wood-8',x:.55,y:.78,size:1.1},{id:'rock-2',x:.78,y:.9,size:1.3},{id:'plant-6',x:.45,y:.93,size:.9}],
    [7100,6800,8800,7700,9100,12500,9800],[8100,7600,9900,8400]],
  ['p7','摸鱼选手',2,'摸摸',[{id:'led-6'},{id:'sand'},{id:'cave-9',x:.6,y:.9,size:1},{id:'plant-8',x:.3,y:.92,size:1}],
    [3200,4100,2800,5600,3900,8800,6100],[4200,3600,5100,4800]],
  ['p8','早起遛狗',11,'',[{id:'led-5'},{id:'sand-8'},{id:'rock-1',x:.25,y:.88,size:1.3},{id:'wood-2',x:.6,y:.86,size:1}],
    [8800,9100,8600,9400,8900,10200,9700],[9100,8700,9600,9300]],
  ['p9','雷龙收藏家',6,'',[{id:'led-8'},{id:'sand-3'},{id:'rock-5',x:.4,y:.9,size:1.2},{id:'plant-2',x:.75,y:.82,size:1.1}],
    [5100,6200,7300,4800,6900,9800,8200],[6600,7100,5900,7400]],
];

const werun=(start,steps)=>({data:{stepInfoList:steps.map((n,i)=>({timestamp:Math.floor((start+i*86400000)/1000),step:n}))}});
async function run(repo,id,ev,now){return handle(repo,id,ev,now)}

async function seed(){
  const repo=memRepo();
  for(const [id,nick,s,fishName,decor,last] of PLAYERS){
    await run(repo,id,{action:'setProfile',nickname:nick},LAST_MON);
    await run(repo,id,{action:'adopt'},LAST_MON);
    await run(repo,id,{action:'confirmAdopt'},LAST_MON);
    const u=await repo.get('users',id);u.fish.s=s;u.coins=5000;await repo.set('users',id,u);
    if(fishName)await run(repo,id,{action:'rename',name:fishName},LAST_MON);
    const cart=[...GEAR,...decor.map(d=>({x:.5,y:.88,size:1,...d}))].map(d=>({...d,source:'buy'}));
    await run(repo,id,{action:'checkout',cart},LAST_MON);
    await run(repo,id,{action:'syncSteps',weRunData:werun(R.dayStart(LAST_MON)+3600000,last)},LAST_SYNC);
  }
  await settleWeek(repo,R.weekKey(LAST_MON),SETTLE);
  for(const [id,,,,,,cur] of PLAYERS)await run(repo,id,{action:'syncSteps',weRunData:werun(R.dayStart(bj('2026-12-07T09:00:00'))+3600000,cur)},NOW);
  {const u=await repo.get('users','me');u.coins=386;await repo.set('users','me',u)} // a realistic balance for the screenshots
  return repo;
}
module.exports={seed,NOW,run};
if(require.main===module)seed().then(async repo=>{const d=await run(repo,'me',{action:'weeklyRank'},NOW);console.log(d.list.map(r=>r.nickname+' '+r.distance).join('\n'))});
