const test=require('node:test'),assert=require('node:assert');
const memRepo=require('./memrepo.js');
const {handle,settleWeek}=require('../cloudfunctions/api/handler.js');
const R=require('../shared/rules.js');
const D=require('../shared/data.js');

const T=Date.parse('2026-12-09T04:00:00Z'); // Wednesday 12:00 Beijing
const run=(repo,openid,ev,now=T,rand)=>handle(repo,openid,ev,now,rand);
const werun=days=>({data:{stepInfoList:days.map(([ts,step])=>({timestamp:Math.floor(ts/1000),step}))}});
const day=n=>R.dayStart(T)+n*86400000+3600000; // n days from today, 01:00 Beijing

async function readyPlayer(repo,id,{gear=true}={}){
  await run(repo,id,{action:'setProfile',nickname:'玩家'+id});
  await run(repo,id,{action:'adopt'},T-2*86400000,()=>0.5);
  await run(repo,id,{action:'confirmAdopt'},T-2*86400000);
  if(gear)for(const [,,gid] of D.requirements)await run(repo,id,{action:'buy',id:gid});
}

test('odds sum to 10,000 and match species count',()=>{
  assert.equal(D.odds.reduce((a,b)=>a+b),10000);assert.equal(D.odds.length,D.species.length);assert.equal(D.species.length,28);
});

test('week runs Monday 00:00 to Sunday 24:00 Beijing time',()=>{
  assert.equal(R.weekKey(Date.parse('2026-12-13T15:59:59Z')),'20261207'); // Sun 23:59:59
  assert.equal(R.weekKey(Date.parse('2026-12-13T16:00:00Z')),'20261214'); // Mon 00:00
  assert.equal(R.dayKey(Date.parse('2026-12-08T16:30:00Z')),'20261209');
});

test('new player starts with enough coins for the three required devices',async()=>{
  const repo=memRepo();const r=await run(repo,'a',{action:'login'});
  const need=D.requirements.reduce((a,[,,id])=>a+R.priceOf(id),0);
  assert.equal(r.user.coins,R.RULES.startCoins);assert.ok(R.RULES.startCoins>=need);
  assert.equal(r.summary.lifeOK,false);assert.equal(r.summary.missing.length,3);
});

test('only one fish can be adopted, and only after setting a nickname',async()=>{
  const repo=memRepo();
  await assert.rejects(run(repo,'a',{action:'adopt'}),{code:'NO_NAME'});
  await run(repo,'a',{action:'setProfile',nickname:'阿龙'});
  const r=await run(repo,'a',{action:'adopt'},T,()=>0);
  assert.equal(r.user.fish.s,0);assert.equal(r.user.fish.confirmed,false);
  assert.equal((await run(repo,'a',{action:'adopt'},T,()=>0.99)).user.fish.s,0); // adopting again returns the pending roll
  await run(repo,'a',{action:'confirmAdopt'});
  await assert.rejects(run(repo,'a',{action:'adopt'}),{code:'HAS_FISH'});
});

test('re-rolls cost coins and stop once adoption is confirmed',async()=>{
  const repo=memRepo();await run(repo,'a',{action:'setProfile',nickname:'阿龙'});
  await run(repo,'a',{action:'adopt'},T,()=>0);
  await assert.rejects(run(repo,'a',{action:'syncSteps',weRunData:werun([[day(0),5000]])}),{code:'NO_FISH'});
  const r=await run(repo,'a',{action:'reroll'},T,()=>0.9999);
  assert.equal(r.user.fish.s,27);assert.equal(r.user.coins,R.RULES.startCoins-R.RULES.rerollCost);
  await run(repo,'a',{action:'confirmAdopt'});
  await assert.rejects(run(repo,'a',{action:'reroll'}),{code:'HAS_FISH'});
});

test('buying installs; one-per-slot items swap the old one to the bag',async()=>{
  const repo=memRepo();await readyPlayer(repo,'a');
  let r=await run(repo,'a',{action:'login'});assert.equal(r.summary.lifeOK,true);
  const u=await repo.get('users','a');u.coins=800;await repo.set('users','a',u); // fixed budget for this test
  await run(repo,'a',{action:'buy',id:'led-1'});r=await run(repo,'a',{action:'buy',id:'led-2'});
  assert.equal(r.user.tank.decor.filter(d=>d.id.startsWith('led')).length,1);assert.equal(r.user.bag['led-1'],1);
  r=await run(repo,'a',{action:'install',id:'led-1'});assert.equal(r.user.bag['led-2'],1);assert.ok(!r.user.bag['led-1']);
  await assert.rejects(run(repo,'a',{action:'buy',id:'cave-9'}),{code:'NO_COINS'});
});

test('studio checkout applies the whole cart and charges once',async()=>{
  const repo=memRepo();await run(repo,'a',{action:'setProfile',nickname:'阿龙'});await run(repo,'a',{action:'adopt'});await run(repo,'a',{action:'confirmAdopt'});
  {const u=await repo.get('users','a');u.coins=1500;await repo.set('users','a',u)} // fixed budget for this test
  const cart=[{id:'gear-8',source:'buy'},{id:'gear-10',source:'buy'},{id:'gear-3',source:'buy'},{id:'led-1',source:'buy'},{id:'led-2',source:'buy'},{id:'rock-1',source:'buy',x:.3,y:.8,size:2}];
  const cost=R.priceOf('gear-8')+R.priceOf('gear-10')+R.priceOf('gear-3')+R.priceOf('led-2')+R.priceOf('rock-1'); // led-1 replaced in cart, not charged
  let r=await run(repo,'a',{action:'checkout',cart});
  assert.equal(r.spent,cost);assert.equal(r.user.coins,1500-cost);assert.equal(r.summary.lifeOK,true);
  assert.equal(r.user.tank.decor.length,5);const rock=r.user.tank.decor.find(d=>d.id==='rock-1');assert.equal(rock.size,2);assert.equal(rock.x,.3);
  r=await run(repo,'a',{action:'checkout',cart:[{id:'led-4',source:'buy'}]});assert.equal(r.user.bag['led-2'],1);
  r=await run(repo,'a',{action:'checkout',cart:[{id:'led-2',source:'bag'}]});assert.equal(r.spent,0);assert.equal(r.user.bag['led-4'],1);assert.ok(!r.user.bag['led-2']);
  await assert.rejects(run(repo,'a',{action:'checkout',cart:[{id:'led-2',source:'bag'}]}),{code:'NOT_IN_BAG'});
  await assert.rejects(run(repo,'a',{action:'checkout',cart:[{id:'cave-9',source:'buy'},{id:'cave-9',source:'buy'},{id:'cave-9',source:'buy'},{id:'cave-9',source:'buy'},{id:'cave-9',source:'buy'}]}),{code:'NO_COINS'});
});

test('removing a required device turns life support off',async()=>{
  const repo=memRepo();await readyPlayer(repo,'a');
  let r=await run(repo,'a',{action:'login'});const i=r.user.tank.decor.findIndex(d=>d.id==='gear-3');
  r=await run(repo,'a',{action:'remove',index:i});assert.equal(r.summary.lifeOK,false);assert.equal(r.user.bag['gear-3'],1);
});

test('layout only moves items, never adds or swaps them',async()=>{
  const repo=memRepo();await readyPlayer(repo,'a');
  let {user}=await run(repo,'a',{action:'login'});
  const moved=user.tank.decor.map(d=>({...d,x:.2,size:9}));
  const r=await run(repo,'a',{action:'layout',decor:moved});
  assert.ok(r.user.tank.decor.every(d=>d.x===.2&&d.size===3.2));
  await assert.rejects(run(repo,'a',{action:'layout',decor:[...moved,{id:'cave-9'}]}),{code:'LAYOUT_MISMATCH'});
});

test('steps give coins and swim distance; re-syncing the same data is a no-op',async()=>{
  const repo=memRepo();await readyPlayer(repo,'a');
  const before=(await run(repo,'a',{action:'login'})).user.coins;
  let r=await run(repo,'a',{action:'syncSteps',weRunData:werun([[day(0),8050]])});
  assert.deepEqual(r.gain,{coins:80,distance:805});assert.equal(r.user.coins,before+80);
  r=await run(repo,'a',{action:'syncSteps',weRunData:werun([[day(0),8050]])});
  assert.deepEqual(r.gain,{coins:0,distance:0});
  r=await run(repo,'a',{action:'syncSteps',weRunData:werun([[day(0),30000]])});
  assert.deepEqual(r.gain,{coins:120,distance:1195});
  assert.equal(r.summary.todayCounted,R.RULES.dailyStepCap);
});

test('without all three devices steps still earn coins but the fish does not swim',async()=>{
  const repo=memRepo();await readyPlayer(repo,'a',{gear:false});
  const r=await run(repo,'a',{action:'syncSteps',weRunData:werun([[day(0),10000]])});
  assert.deepEqual(r.gain,{coins:100,distance:0});assert.equal(r.lifeOK,false);
});

test('steps from before adoption, last week, or the future are ignored',async()=>{
  const repo=memRepo();await readyPlayer(repo,'a');
  const r=await run(repo,'a',{action:'syncSteps',weRunData:werun([[day(-3),9000],[day(-7),9000],[day(1),9000],[day(-1),1000]])});
  assert.deepEqual(r.gain,{coins:10,distance:100});
  // A fish adopted today does not get Monday's and Tuesday's steps.
  await run(repo,'n',{action:'setProfile',nickname:'新'});await run(repo,'n',{action:'adopt'},T,()=>0.5);await run(repo,'n',{action:'confirmAdopt'},T);
  for(const [,,gid] of D.requirements)await run(repo,'n',{action:'buy',id:gid});
  const n=await run(repo,'n',{action:'syncSteps',weRunData:werun([[day(-2),3000],[day(-1),2000]])});
  assert.deepEqual(n.gain,{coins:0,distance:0});
});

test('distance stored under an older, larger rate is corrected on the next sync',async()=>{
  const repo=memRepo();await readyPlayer(repo,'o');
  await run(repo,'o',{action:'syncSteps',weRunData:werun([[day(0),1356]])});
  const id='o_'+R.dayKey(T),rec=await repo.get('steps',id);rec.distance=949.2;await repo.set('steps',id,rec);
  const wk=await repo.get('weeks','o_'+R.weekKey(T));wk.distance=949.2;await repo.set('weeks','o_'+R.weekKey(T),wk);
  await run(repo,'o',{action:'syncSteps',weRunData:werun([[day(0),1400]])});
  assert.equal((await repo.get('steps',id)).distance,140);assert.equal((await repo.get('weeks','o_'+R.weekKey(T))).distance,140);
});

test('daily and weekly leaderboards rank players',async()=>{
  const repo=memRepo();
  for(const [id,steps] of [['a',5000],['b',12000],['c',9000]]){await readyPlayer(repo,id);await run(repo,id,{action:'syncSteps',weRunData:werun([[day(0),steps]])})}
  const d=await run(repo,'c',{action:'dailyRank'});assert.deepEqual(d.list.map(x=>x.steps),[12000,9000,5000]);assert.equal(d.me.rank,2);
  assert.equal(d.list[0].tank.decor.length,3);assert.equal(d.list[0].fishS,D.pickSpecies(0.5));
  const w=await run(repo,'a',{action:'weeklyRank'});assert.equal(w.me.rank,3);assert.equal(w.list[0].nickname,'玩家b');
});

test('leaderboards show the player\'s current fish, not the one stored at sync time',async()=>{
  const repo=memRepo();await readyPlayer(repo,'a');
  await run(repo,'a',{action:'syncSteps',weRunData:werun([[day(0),3000]])});
  const u=await repo.get('users','a');u.fish={...u.fish,s:27,name:'极夜'};u.nickname='新名字';await repo.set('users','a',u);
  const d=await run(repo,'a',{action:'dailyRank'}),w=await run(repo,'a',{action:'weeklyRank'});
  for(const row of [d.list[0],w.list[0]]){assert.equal(row.s,27);assert.equal(row.fishS,27);assert.equal(row.fishName,'极夜');assert.equal(row.nickname,'新名字')}
});

test('records list the week day by day with what each day gave the fish',async()=>{
  const repo=memRepo();await readyPlayer(repo,'a'); // adopted Monday
  await run(repo,'a',{action:'syncSteps',weRunData:werun([[day(-2),4000],[day(-1),12000],[day(0),25000]])});
  const r=await run(repo,'a',{action:'records'});
  assert.equal(r.week,'20261207');assert.equal(r.days.length,7);assert.equal(r.days[2].today,true);assert.equal(r.days[3].future,true);
  assert.deepEqual(r.days.slice(0,3).map(d=>[d.steps,d.distance,d.coins]),[[4000,400,40],[12000,1200,120],[25000,2000,200]]);
  assert.equal(r.total.distance,3600);assert.equal(r.avg,Math.round(41000/3));assert.equal(r.target.pct,100);assert.equal(r.rank,1);
  assert.equal(r.nextWeek,null);assert.equal(r.prevWeek,null);
  // A player who started earlier can page back to an older week.
  const u=await repo.get('users','a');u.fish.adoptedAt=Date.parse('2026-11-25T04:00:00Z');await repo.set('users','a',u);
  assert.equal((await run(repo,'a',{action:'records'})).prevWeek,'20261130');
  const p=await run(repo,'a',{action:'records',week:'20261130'});assert.equal(p.total.steps,0);assert.equal(p.nextWeek,'20261207');
  assert.equal((await run(repo,'a',{action:'records',week:'20991228'})).week,'20261207');
});

test('Sunday settlement pays rewards once and crowns the winner',async()=>{
  const repo=memRepo();
  for(const [id,steps] of [['a',20000],['b',15000],['c',3000],['d',1000]]){await readyPlayer(repo,id);await run(repo,id,{action:'syncSteps',weRunData:werun([[day(0),steps]])})}
  const coins=async id=>(await run(repo,id,{action:'login'})).user.coins;
  const before={a:await coins('a'),b:await coins('b'),c:await coins('c'),d:await coins('d')};
  const monday=Date.parse('2026-12-13T16:05:00Z');
  const s=await settleWeek(repo,R.prevWeekKey(monday),monday);assert.equal(s.players,4);
  assert.equal(await coins('a')-before.a,0);assert.equal(await coins('b')-before.b,800);assert.equal(await coins('c')-before.c,500);assert.equal(await coins('d')-before.d,0);
  assert.deepEqual((await settleWeek(repo,R.prevWeekKey(monday),monday)).skipped,true);
  assert.equal(await coins('a')-before.a,0);
  const lw=await run(repo,'a',{action:'lastWeek'},monday);assert.equal(lw.mine.title,'周冠军');assert.equal(lw.podium[0].nickname,'玩家a');
});

test('flagged step counts cannot take the champion title',()=>{
  const r=R.weeklyRewards([{openid:'x',distance:30000,flagged:true},{openid:'y',distance:20000}]);
  assert.equal(r[0].title,null);assert.equal(r[1].title,'周冠军');assert.equal(r[0].coins,0); // first place; no target bonus on the podium
});

test('everyone starts in the square tank and tank styles cannot be picked',async()=>{
  const repo=memRepo();const d=await run(repo,'n',{action:'login'});
  assert.equal(d.user.tank.style,2);assert.deepEqual(d.user.ownedStyles,[2]);
  await assert.rejects(run(repo,'n',{action:'setStyle',style:1}),e=>e.code==='BAD_ACTION');
  // Players saved before this change are moved to the square tank.
  await repo.set('users','old',{openid:'old',coins:5,fish:null,tank:{style:3,decor:[]},bag:{},titles:[]});
  assert.equal((await run(repo,'old',{action:'login'})).user.tank.style,2);
  assert.equal((await repo.get('users','old')).tank.style,2); // saved, so leaderboards see it too
});

test('the weekly champion wins a tank: week one is the 溪流缸 (rectangular), then the rotation continues',async()=>{
  const repo=memRepo();
  for(const [id,steps] of [['a',20000],['b',15000]]){await readyPlayer(repo,id);await run(repo,id,{action:'syncSteps',weRunData:werun([[day(0),steps]])})}
  assert.equal(D.styles[3].name,'溪流缸');
  assert.equal((await run(repo,'a',{action:'weeklyRank'})).tankReward.name,'溪流缸');
  const monday=Date.parse('2026-12-13T16:05:00Z');
  await settleWeek(repo,R.prevWeekKey(monday),monday);
  const a=(await run(repo,'a',{action:'login'},monday)).user,b=(await run(repo,'b',{action:'login'},monday)).user;
  assert.equal(a.tank.style,3);assert.deepEqual(a.ownedStyles,[2,3]);
  assert.equal(a.bag['wood-8'],1);assert.equal(a.bag['rock-2'],1);assert.equal(a.bag['plant-7'],1);assert.equal(a.bag['sand-6'],1);assert.equal(b.tank.style,2);
  const lw=await run(repo,'a',{action:'lastWeek'},monday);assert.equal(lw.mine.tank.name,'溪流缸');assert.equal(lw.tankReward.style,3);
  assert.equal((await run(repo,'a',{action:'weeklyRank'},monday)).tankReward.style,0);
  assert.equal(R.tankRewardFor(0,[2,3]),0);assert.equal(R.tankRewardFor(0,[2,1,0,3]),null);
});

test('players can switch between tanks they own, and only those',async()=>{
  const repo=memRepo();await run(repo,'w',{action:'login'});
  await assert.rejects(run(repo,'w',{action:'useTank',style:1}),e=>e.code==='NOT_OWNED');
  const u=await repo.get('users','w');u.ownedStyles=[2,1];u.tank.style=1;await repo.set('users','w',u);
  assert.equal((await run(repo,'w',{action:'useTank',style:2})).user.tank.style,2);
  assert.equal((await run(repo,'w',{action:'useTank',style:1})).user.tank.style,1);
});

test('records start at the week the player began: no paging back before it',async()=>{
  const repo=memRepo();await readyPlayer(repo,'p');
  const r=await run(repo,'p',{action:'records'});assert.equal(r.prevWeek,null);assert.equal(r.week,R.weekKey(T));
  assert.equal((await run(repo,'p',{action:'records',week:R.prevWeekKey(T)})).week,R.weekKey(T));
});

test('ranks 4+ get 200 coins only if they swam the 3 km weekly target',()=>{
  const r=R.weeklyRewards([{openid:'a',distance:9000},{openid:'b',distance:8000},{openid:'c',distance:7000},{openid:'d',distance:3000},{openid:'e',distance:2999}]);
  assert.deepEqual(r.map(x=>x.coins),[0,800,500,200,0]);
});

test('the PK closes Sunday 20:00: later steps earn coins but no distance, and that week settles then',async()=>{
  assert.equal(R.weekCutoff('20261207'),Date.parse('2026-12-13T12:00:00Z'));
  assert.equal(R.closedWeek(Date.parse('2026-12-13T11:59:00Z')),'20261130');
  assert.equal(R.closedWeek(Date.parse('2026-12-13T12:00:00Z')),'20261207');
  assert.equal(R.closedWeek(Date.parse('2026-12-14T03:00:00Z')),'20261207'); // a late Monday run settles the same week
  const repo=memRepo();await readyPlayer(repo,'s');
  const sunday=Date.parse('2026-12-13T13:00:00Z'),sunTs=Date.parse('2026-12-13T02:00:00Z');
  const r=await run(repo,'s',{action:'syncSteps',weRunData:werun([[sunTs,5000]])},sunday);
  assert.deepEqual(r.gain,{coins:50,distance:0});
  await run(repo,'s',{action:'syncSteps',weRunData:werun([[day(0),5000]])});
  await settleWeek(repo,R.closedWeek(sunday),sunday);
  assert.equal((await run(repo,'s',{action:'lastWeek'},sunday)).week,'20261207');
});

test('re-rolls always leave enough coins for the three required devices',async()=>{
  const repo=memRepo();await run(repo,'g',{action:'setProfile',nickname:'g'});
  let d=await run(repo,'g',{action:'adopt'},T,()=>0.5);
  const reserve=D.requirements.reduce((a,[role])=>a+Math.min(...D.items.filter(i=>D.gearRole(i.id)===role).map(i=>i.price)),0);
  assert.equal(d.user.reserve,reserve);assert.equal(reserve,640);
  let n=0;while(true){try{d=await run(repo,'g',{action:'reroll'},T,()=>0.5);n++}catch(e){assert.equal(e.code,'NO_COINS');break}}
  assert.equal(n,Math.floor((R.RULES.startCoins-reserve)/R.RULES.rerollCost));
  assert.ok(d.user.coins>=reserve);assert.equal(d.user.rerollsLeft,0);
});

test('decor purchases cannot spend the money needed for missing required devices',async()=>{
  const repo=memRepo();await readyPlayer(repo,'q',{gear:false});
  const reserve=640;
  const u=await repo.get('users','q');u.coins=reserve+50;await repo.set('users','q',u);
  const pricey=D.items.find(i=>!D.gearRole(i.id)&&i.price>50);
  await assert.rejects(run(repo,'q',{action:'buy',id:pricey.id}),e=>e.code==='NEED_GEAR_COINS');
  // Buying the devices themselves is always allowed.
  for(const [,,gid] of D.requirements)await run(repo,'q',{action:'buy',id:gid});
  assert.equal((await run(repo,'q',{action:'login'})).summary.lifeOK,true);
});

test('names that fail the content check are rejected',async()=>{
  const {setTextCheck}=require('../cloudfunctions/api/handler.js');
  setTextCheck(async t=>!t.includes('坏'));
  try{
    const repo=memRepo();
    await assert.rejects(run(repo,'t',{action:'setProfile',nickname:'坏名字'}),e=>e.code==='BAD_TEXT');
    assert.equal((await run(repo,'t',{action:'setProfile',nickname:'好名字'})).user.nickname,'好名字');
  }finally{setTextCheck(async()=>true)}
});

test('Sunday reminder goes once to players who subscribed this week, and not after the close',async()=>{
  const {remindWeek}=require('../cloudfunctions/api/handler.js');
  const repo=memRepo();await run(repo,'a',{action:'login'});await run(repo,'b',{action:'login'});
  await run(repo,'a',{action:'remindMe'});
  const sunday18=Date.parse('2026-12-13T10:00:00Z'),sent=[];
  const r=await remindWeek(repo,sunday18,async(o,d)=>sent.push([o,d]));
  assert.equal(r.sent,1);assert.deepEqual(sent,[['a','2026-12-13 20:00']]);
  assert.equal((await remindWeek(repo,sunday18,async()=>{throw new Error('dup')})).sent,0);
  assert.equal((await remindWeek(repo,Date.parse('2026-12-13T12:30:00Z'),async()=>{})).skipped,'closed');
});

test('a failed Sunday reminder is retried instead of being marked as sent',async()=>{
  const {remindWeek}=require('../cloudfunctions/api/handler.js');
  const repo=memRepo();await run(repo,'a',{action:'login'});await run(repo,'a',{action:'remindMe'});
  const sunday18=Date.parse('2026-12-13T10:00:00Z');
  assert.equal((await remindWeek(repo,sunday18,async()=>{throw new Error('temporary')})).sent,0);
  const sent=[];await remindWeek(repo,sunday18,async(o,d,r)=>sent.push([o,d,r]));
  assert.deepEqual(sent,[['a','2026-12-13 20:00','2026-12-13 18:00']]);
});

test('every coin change is written to the ledger',async()=>{
  const repo=memRepo();await readyPlayer(repo,'l');
  await run(repo,'l',{action:'syncSteps',weRunData:werun([[day(0),3000]])});
  const rows=(await repo.all('ledger',{openid:'l'})).sort((a,b)=>a.at-b.at||0);
  const u=await repo.get('users','l');
  assert.deepEqual(rows.map(r=>r.action).filter(a=>a!=='buy').slice(-1),['syncSteps']);
  assert.equal(rows.filter(r=>r.action==='buy').length,3);
  assert.equal(R.RULES.startCoins+rows.reduce((a,r)=>a+r.delta,0),u.coins);
});

test('an empty settlement does not use up a limited tank',async()=>{
  const repo=memRepo();
  await settleWeek(repo,'20261130',Date.parse('2026-12-06T12:00:00Z')); // nobody played
  await readyPlayer(repo,'a');await run(repo,'a',{action:'syncSteps',weRunData:werun([[day(0),12000]])});
  const r=await run(repo,'a',{action:'weeklyRank'});assert.equal(r.tankReward.style,R.RULES.tankRewards[0]);
  await settleWeek(repo,R.weekKey(T),Date.parse('2026-12-13T12:00:00Z'));
  const u=await repo.get('users','a');assert.equal(u.tank.style,R.RULES.tankRewards[0]);
});

test('interrupted and concurrent settlement only grant each reward once',async()=>{
  const repo=memRepo();
  for(const [id,steps] of [['a',18000],['b',15000],['c',10000]]){
    await readyPlayer(repo,id);
    await run(repo,id,{action:'syncSteps',weRunData:werun([[day(0),steps]])});
  }
  const week=R.weekKey(T),now=R.weekCutoff(week);
  const before=(await repo.get('users','b')).coins;
  // Interrupt only the final write, leaving the player transactions committed.
  const transaction=repo.transaction;
  repo.transaction=work=>transaction(async tx=>{
    const original=tx.set;
    const proxy={...tx,set:async(c,id,data)=>{if(c==='settlements')throw new Error('interrupted');return original(c,id,data)}};
    return work(proxy);
  });
  await assert.rejects(settleWeek(repo,week,now),/interrupted/);
  repo.transaction=transaction;
  assert.equal((await repo.get('users','b')).coins,before+800);
  const winner=await repo.get('users','a');
  await Promise.all([settleWeek(repo,week,now+1000),settleWeek(repo,week,now+2000)]);
  assert.deepEqual(await repo.get('users','a'),winner);
  assert.equal((await repo.get('users','b')).coins,before+800);
  assert.equal((await repo.all('rewards',{week})).length,3);
  assert.equal((await repo.all('ledger',{week,action:'settle'})).length,2);
  assert.equal((await repo.get('settlements',week)).players,3);
});

test('the 12/21 champion gets Frost Snow in the library, can switch, and keeps historical steps',async()=>{
  const repo=memRepo();await readyPlayer(repo,'a');await readyPlayer(repo,'b');
  await run(repo,'a',{action:'rename',name:'原鱼'});
  const original=(await repo.get('users','a')).fish;
  const week='20261221',now=Date.parse('2026-12-23T04:00:00Z');
  await run(repo,'a',{action:'syncSteps',weRunData:werun([[now,18000]])},now);
  await run(repo,'b',{action:'syncSteps',weRunData:werun([[now,10000]])},now);
  const rank=await run(repo,'a',{action:'weeklyRank'},now);
  assert.equal(rank.tankReward,null);assert.equal(rank.fishReward.name,'霜雪雷龙');assert.equal(rank.fishReward.tier.key,'epic');
  assert.equal((await run(repo,'a',{action:'weeklyRank'},Date.parse('2026-12-20T13:00:00Z'))).fishReward.species,20);
  const cut=R.weekCutoff(week);
  await Promise.all([settleWeek(repo,week,cut),settleWeek(repo,week,cut+1000)]);
  const winner=(await run(repo,'a',{action:'login'},cut+1000)).user;
  assert.deepEqual(winner.fish,original);assert.equal(winner.ownedFish.length,2);
  assert.deepEqual(winner.ownedStyles,[R.RULES.defaultStyle]);
  const prize=winner.ownedFish.find(f=>f.s===20);
  assert.ok(prize);assert.equal((await repo.get('users','b')).reserveFish,undefined);
  const last=await run(repo,'a',{action:'lastWeek'},cut+1000);
  assert.equal(last.mine.fish.species,20);assert.equal(last.fishReward.name,'霜雪雷龙');
  await assert.rejects(run(repo,'b',{action:'useFish',id:prize.id},cut+1000),{code:'NOT_OWNED'});
  const switched=await run(repo,'a',{action:'useFish',id:prize.id},cut+1000);
  assert.equal(switched.user.fish.s,20);assert.equal(switched.user.ownedFish.length,2);
  const records=await run(repo,'a',{action:'records',week:'20261207'},cut+1000);
  assert.equal(records.week,'20261207');
  const back=await run(repo,'a',{action:'useFish',id:original.id},cut+2000);
  assert.deepEqual(back.user.fish,original);
  const after=await run(repo,'a',{action:'weeklyRank'},Date.parse('2026-12-28T02:00:00Z'));
  assert.equal(after.tankReward.style,R.RULES.tankRewards[0]);
});
