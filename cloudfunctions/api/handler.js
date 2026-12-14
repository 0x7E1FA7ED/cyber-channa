// Game API. Pure logic over a small repository interface so it can be unit-tested without the cloud.
// repo: get(coll,id) set(coll,id,data) top(coll,where,field,limit) count(coll,where) all(coll,where) many(coll,ids)
const D=require('./shared/data.js');
const R=require('./shared/rules.js');

class GameError extends Error{constructor(code,msg){super(msg);this.code=code}}
const fail=(code,msg)=>{throw new GameError(code,msg)};
// Content check for player-written text (nickname, fish name). The cloud entry wires WeChat's msgSecCheck in;
// tests and local runs accept everything.
let textCheck=async()=>true;
function setTextCheck(fn){textCheck=fn}
async function checkText(u,text){if(text&&!(await textCheck(text,u.openid)))fail('BAD_TEXT','名字里有不合适的内容，换一个吧')}
const cleanText=(s,max=18)=>String(s??'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,max);

function newUser(openid,now){
  return {openid,nickname:'',avatar:'',coins:R.RULES.startCoins,fish:null,tank:{style:R.RULES.defaultStyle,decor:[]},ownedStyles:[R.RULES.defaultStyle],bag:{},titles:[],createdAt:now,updatedAt:now};
}
// A fish is pending until the player confirms adoption; until then it can be re-rolled.
const confirmed=f=>!!(f&&f.confirmed);
function publicFish(f){return f?{s:f.s,id:f.id,name:f.name||'',adoptedAt:f.adoptedAt,confirmed:confirmed(f)}:null}
const tankInfo=s=>s==null||!D.styles[s]?null:{style:s,name:D.styles[s].name,en:D.styles[s].en,desc:D.styles[s].desc,
  kit:(D.styles[s].kit||[]).map(k=>{const it=D.items.find(i=>i.id===k.id);return it?it.name:k.id})};
// Coins kept back for the three required devices the player doesn't own yet (installed or in the bag),
// so re-rolling the fish can never leave them unable to keep it alive.
function gearReserve(u){const decor=(u.tank&&u.tank.decor)||[],bag=u.bag||{};
  const cheapest=role=>Math.min(...D.items.filter(i=>D.gearRole(i.id)===role).map(i=>i.price));
  return D.requirements.reduce((a,[role])=>decor.some(d=>D.gearRole(D.decorId(d))===role)||Object.keys(bag).some(k=>bag[k]>0&&D.gearRole(k)===role)?a:a+cheapest(role),0)}
// Purchases may not eat into the money for still-missing required devices (checked on the state after the purchase;
// nothing is saved when it fails).
function keepReserve(u){const r=gearReserve(u);if(u.coins<r)fail('NEED_GEAR_COINS','要先给水泵、滤材、加热棒留 '+r+' 金币，先买齐必要设备吧')}
const rerollsLeft=u=>Math.max(0,Math.floor((u.coins-gearReserve(u))/R.RULES.rerollCost));
function publicUser(u){return {remindWeek:u.remindWeek||null,nickname:u.nickname,avatar:u.avatar,coins:u.coins,reserve:gearReserve(u),rerollsLeft:rerollsLeft(u),fish:publicFish(u.fish),tank:u.tank,ownedStyles:u.ownedStyles,bag:u.bag,titles:u.titles||[]}}
function addBag(u,id,n=1){u.bag[id]=(u.bag[id]||0)+n;if(u.bag[id]<=0)delete u.bag[id]}

// Put an item into the tank, swapping out whatever holds the same one-per-tank slot.
function installInto(u,id){
  const k=R.slotKey(id);
  if(k){const i=u.tank.decor.findIndex(d=>R.slotKey(d.id)===k);if(i>=0){addBag(u,u.tank.decor[i].id);u.tank.decor.splice(i,1)}}
  if(u.tank.decor.length>=R.RULES.maxDecor)fail('TANK_FULL','鱼缸最多 '+R.RULES.maxDecor+' 件装饰，请先收回一些');
  u.tank.decor.push(D.decorObject(id,u.tank.decor.length));
}

async function loadUser(repo,openid,now){
  let u=await repo.get('users',openid);
  if(!u){u=newUser(openid,now);await repo.set('users',openid,u)}
  u.bag=u.bag||{};u.tank=u.tank||{style:R.RULES.defaultStyle,decor:[]};u.titles=u.titles||[];
  // Tank styles used to be freely selectable; players from before that get the square starter tank.
  if(!Array.isArray(u.ownedStyles)){u.ownedStyles=[R.RULES.defaultStyle];u.tank.style=R.RULES.defaultStyle;await saveUser(repo,u,now)}
  return u;
}
async function saveUser(repo,u,now){u.updatedAt=now;await repo.set('users',u.openid,u)}

async function summary(repo,u,now){
  const day=R.dayKey(now),week=R.weekKey(now);
  const today=await repo.get('steps',u.openid+'_'+day);
  const wk=await repo.get('weeks',u.openid+'_'+week);
  const distance=wk?wk.distance:0;
  const rank=distance>0?(await repo.count('weeks',{week,distance:{$gt:distance}}))+1:null;
  return {day,week,todaySteps:today?today.steps:0,todayCounted:today?today.counted:0,weekDistance:distance,weekRank:rank,
    lifeOK:D.lifeOK(u.tank.decor),missing:D.missing(u.tank.decor).map(([role,name,id])=>({role,name,id,price:R.priceOf(id)}))};
}

// Current tank, fish and nickname of each listed player, so leaderboards match what players have now
// (rows only store what was true at their last step sync).
async function withTanks(repo,rows){
  const ids=[...new Set(rows.map(r=>r.openid).filter(Boolean))];
  const users=ids.length?await repo.many('users',ids):[];
  const byId=new Map(users.map(u=>[u.openid,u]));
  return rows.map(r=>{const u=byId.get(r.openid);if(!u)return {...r,tank:null,fishS:null};
    const f=u.fish&&u.fish.confirmed?u.fish:null;
    return {...r,nickname:u.nickname||r.nickname,avatar:u.avatar||r.avatar,s:f?f.s:r.s,fishName:f?(f.name||''):r.fishName,fishId:f?f.id:r.fishId,
      tank:{style:Array.isArray(u.ownedStyles)?u.tank.style:R.RULES.defaultStyle,decor:u.tank.decor},fishS:f?f.s:null}});
}

const actions={
  // Switch between tanks the player owns (the starter tank plus any weekly champion rewards).
  async useTank(repo,u,ev,now){const s=Number(ev.style);if(!u.ownedStyles.includes(s))fail('NOT_OWNED','还没有这个鱼缸，拿下周冠军才能获得');
    u.tank.style=s;await saveUser(repo,u,now);return {user:publicUser(u)}},

  // The player accepted this week's one-time PK reminder (WeChat subscription messages are one send per accept).
  async remindMe(repo,u,ev,now){u.remindWeek=R.weekKey(now);await saveUser(repo,u,now);return {remindWeek:u.remindWeek}},

  async login(repo,u,ev,now){return {user:publicUser(u),summary:await summary(repo,u,now),rules:R.RULES}},

  async setProfile(repo,u,ev,now){
    const nickname=cleanText(ev.nickname);if(!nickname)fail('BAD_NAME','请先填写昵称');await checkText(u,nickname);
    u.nickname=nickname;if(ev.avatar)u.avatar=String(ev.avatar).slice(0,512);
    await saveUser(repo,u,now);return {user:publicUser(u)};
  },

  // V1: one fish per player. The first roll is free, re-rolls cost coins, and confirming locks it in.
  // Species is always rolled on the server.
  async adopt(repo,u,ev,now,rand=Math.random){
    if(confirmed(u.fish))fail('HAS_FISH','第一版每位玩家只能领养一条雷龙');
    if(u.fish)return {user:publicUser(u),tier:D.tier(u.fish.s)};
    if(!u.nickname)fail('NO_NAME','请先填写昵称');
    const s=D.pickSpecies(rand());
    u.fish={s,id:Math.floor(100000+rand()*900000),name:'',adoptedAt:now,confirmed:false};
    await saveUser(repo,u,now);
    return {user:publicUser(u),tier:D.tier(s)};
  },

  async reroll(repo,u,ev,now,rand=Math.random){
    if(!u.fish)fail('NO_FISH','请先领养');
    if(confirmed(u.fish))fail('HAS_FISH','已经确认领养，不能再重抽');
    const cost=R.RULES.rerollCost;if(u.coins-cost<gearReserve(u))fail('NO_COINS','要给水泵、滤材、加热棒留 '+gearReserve(u)+' 金币，不能再重抽了');
    u.coins-=cost;const s=D.pickSpecies(rand());
    u.fish={s,id:Math.floor(100000+rand()*900000),name:'',adoptedAt:now,confirmed:false};
    await saveUser(repo,u,now);
    return {user:publicUser(u),tier:D.tier(s)};
  },

  async confirmAdopt(repo,u,ev,now){
    if(!u.fish)fail('NO_FISH','请先领养');
    if(!confirmed(u.fish)){u.fish.confirmed=true;u.fish.adoptedAt=now;await saveUser(repo,u,now)}
    return {user:publicUser(u)};
  },

  async rename(repo,u,ev,now){if(!u.fish)fail('NO_FISH','还没有领养雷龙');const name=cleanText(ev.name);await checkText(u,name);u.fish.name=name;await saveUser(repo,u,now);return {user:publicUser(u)}},


  // Buying installs the item straight into the tank.
  async buy(repo,u,ev,now){
    const price=R.priceOf(ev.id);if(price==null)fail('BAD_ITEM','商品不存在');
    if(u.coins<price)fail('NO_COINS','金币不足，多走几步再来');
    installInto(u,ev.id);u.coins-=price;keepReserve(u);
    await saveUser(repo,u,now);return {user:publicUser(u),summary:await summary(repo,u,now)};
  },

  // v12 studio checkout: everything tried on is applied at once and paid in one go.
  async checkout(repo,u,ev,now){
    const cart=(Array.isArray(ev.cart)?ev.cart:[]).slice(0,R.RULES.maxDecor).map(d=>({id:String(d&&d.id),source:d&&d.source==='bag'?'bag':'buy',x:d&&d.x,y:d&&d.y,size:d&&d.size}));
    if(!cart.length)fail('EMPTY_CART','试装清单是空的');
    if(cart.some(d=>R.priceOf(d.id)==null))fail('BAD_ITEM','商品不存在');
    const {decor,replaced,kept}=R.applyCart(u.tank.decor,cart);
    if(decor.length>R.RULES.maxDecor)fail('TANK_FULL','鱼缸最多 '+R.RULES.maxDecor+' 件装饰，请先收回一些');
    const fromBag={};kept.filter(d=>d.source==='bag').forEach(d=>{fromBag[d.id]=(fromBag[d.id]||0)+1});
    for(const [id,n] of Object.entries(fromBag))if((u.bag[id]||0)<n)fail('NOT_IN_BAG','背包物品不足');
    const cost=R.cartCost(kept);
    if(u.coins<cost)fail('NO_COINS','金币不足，试装仍然保留');
    u.coins-=cost;
    for(const [id,n] of Object.entries(fromBag))addBag(u,id,-n);
    replaced.forEach(id=>addBag(u,id));
    u.tank.decor=decor;keepReserve(u);
    await saveUser(repo,u,now);
    return {user:publicUser(u),summary:await summary(repo,u,now),spent:cost};
  },

  async install(repo,u,ev,now){
    if(!(u.bag[ev.id]>0))fail('NOT_IN_BAG','背包里没有这件物品');
    addBag(u,ev.id,-1);installInto(u,ev.id);
    await saveUser(repo,u,now);return {user:publicUser(u),summary:await summary(repo,u,now)};
  },

  async remove(repo,u,ev,now){
    const i=Number(ev.index),d=u.tank.decor[i];if(!d)fail('BAD_INDEX','这件装饰不存在');
    u.tank.decor.splice(i,1);addBag(u,d.id);
    await saveUser(repo,u,now);return {user:publicUser(u),summary:await summary(repo,u,now)};
  },

  // Only positions and sizes can change here; the set of items must match what is installed.
  async layout(repo,u,ev,now){
    const next=Array.isArray(ev.decor)?ev.decor:[];
    if(next.length!==u.tank.decor.length||next.some((d,i)=>!d||d.id!==u.tank.decor[i].id))fail('LAYOUT_MISMATCH','装饰已变化，请刷新后再调整');
    u.tank.decor=next.map((d,i)=>D.decorObject(d,i));
    await saveUser(repo,u,now);return {user:publicUser(u)};
  },

  // stepInfoList comes from wx.getWeRunData via CloudID, decrypted by the platform before it reaches us.
  async syncSteps(repo,u,ev,now){
    if(!confirmed(u.fish))fail('NO_FISH','确认领养雷龙后才能记录步数');
    const list=ev.weRunData&&ev.weRunData.data&&ev.weRunData.data.stepInfoList;
    if(!Array.isArray(list))fail('NO_WERUN','没有拿到微信运动数据');
    const week=R.weekKey(now),today=R.dayKey(now),firstDay=R.dayKey(u.fish.adoptedAt),ok=D.lifeOK(u.tank.decor);
    let coins=0,distance=0,flagged=false;
    for(const e of list){
      const ts=Number(e.timestamp)*1000,day=R.dayKey(ts);
      if(R.weekKey(ts)!==week||day<firstDay||day>today)continue; // counted from the adoption day on
      const id=u.openid+'_'+day,old=await repo.get('steps',id);
      // After the Sunday 20:00 close, steps still earn coins but no longer add PK distance.
      const rec=R.applySteps(old,e.step,ok&&now<R.weekCutoff(week));
      flagged=flagged||rec.flagged;
      if(old&&rec.steps===old.steps&&!rec.gain.coins&&!rec.gain.distance)continue;
      coins+=rec.gain.coins;distance+=rec.gain.distance;
      const {gain,...keep}=rec;
      await repo.set('steps',id,{...keep,openid:u.openid,day,week,nickname:u.nickname,avatar:u.avatar,s:u.fish.s,updatedAt:now});
    }
    const wid=u.openid+'_'+week,wk=await repo.get('weeks',wid);
    await repo.set('weeks',wid,{openid:u.openid,week,distance:R.round1((wk?wk.distance:0)+distance),flagged:!!(wk&&wk.flagged)||flagged,
      nickname:u.nickname,avatar:u.avatar,s:u.fish.s,fishName:u.fish.name||'',fishId:u.fish.id,updatedAt:now});
    u.coins+=coins;await saveUser(repo,u,now);
    return {gain:{coins,distance:R.round1(distance)},lifeOK:ok,user:publicUser(u),summary:await summary(repo,u,now)};
  },

  // Steps records for one week: daily steps and what each day gave the fish, plus last week's average.
  async records(repo,u,ev,now){
    const current=R.weekKey(now);let week=/^\d{8}$/.test(ev.week||'')&&R.weekDays(ev.week)[0]===ev.week?ev.week:current;
    // History starts at the week the player began (adoption, else account creation): nothing to page back to before it.
    const first=R.weekKey((u.fish&&u.fish.adoptedAt)||u.createdAt||now);
    if(week>current)week=current;if(week<first)week=first;
    const days=R.weekDays(week),prevDays=R.weekDays(week,-1),today=R.dayKey(now);
    const docs=await repo.many('steps',[...days,...prevDays].map(d=>u.openid+'_'+d));
    const byDay=new Map(docs.map(d=>[d.day,d]));
    const dow=['一','二','三','四','五','六','日'];
    const list=days.map((day,i)=>{const r=byDay.get(day)||{};return {day,dow:dow[i],label:+day.slice(4,6)+'/'+(+day.slice(6,8)),
      steps:r.steps||0,counted:r.counted||0,distance:r.distance||0,coins:r.coins||0,flagged:!!r.flagged,today:day===today,future:day>today}});
    const elapsed=list.filter(d=>!d.future).length||1;
    const sum=(arr,k)=>arr.reduce((a,d)=>a+(d[k]||0),0);
    const prev=prevDays.map(d=>byDay.get(d)||{});
    const total={steps:sum(list,'steps'),counted:sum(list,'counted'),distance:R.round1(sum(list,'distance')),coins:sum(list,'coins')};
    const wk=await repo.get('weeks',u.openid+'_'+week);
    const rank=week===current&&wk&&wk.distance>0?(await repo.count('weeks',{week,distance:{$gt:wk.distance}}))+1:null;
    const reward=week<current?await repo.get('rewards',u.openid+'_'+week):null;
    const targetM=R.RULES.weeklyTargetKm*1000;
    return {week,current:week===current,prevWeek:week>first?R.weekDays(week,-1)[0]:null,nextWeek:week<current?R.weekDays(week,1)[0]:null,
      range:list[0].label+' – '+list[6].label,days:list,total,avg:Math.round(total.steps/elapsed),prevAvg:Math.round(sum(prev,'steps')/7),
      goal:R.RULES.dailyGoal,target:{meters:targetM,pct:Math.min(100,Math.round(total.distance/targetM*100))},rank,
      reward:reward?{rank:reward.rank,coins:reward.coins,title:reward.title}:null,lifeOK:D.lifeOK(u.tank.decor)};
  },

  async dailyRank(repo,u,ev,now){
    const day=/^\d{8}$/.test(ev.day||'')?ev.day:R.dayKey(now);
    const top=await withTanks(repo,await repo.top('steps',{day},'counted',50));
    const mine=await repo.get('steps',u.openid+'_'+day);
    const myRank=mine&&mine.counted>0?(await repo.count('steps',{day,counted:{$gt:mine.counted}}))+1:null;
    return {day,list:top.map(r=>({nickname:r.nickname,avatar:r.avatar,s:r.s,fishName:r.fishName||'',steps:r.counted,tank:r.tank,fishS:r.fishS,me:r.openid===u.openid})),me:{steps:mine?mine.counted:0,rank:myRank}};
  },

  async weeklyRank(repo,u,ev,now){
    const week=/^\d{8}$/.test(ev.week||'')?ev.week:R.weekKey(now);
    const top=await withTanks(repo,await repo.top('weeks',{week},'distance',50));
    const mine=await repo.get('weeks',u.openid+'_'+week);
    const myRank=mine&&mine.distance>0?(await repo.count('weeks',{week,distance:{$gt:mine.distance}}))+1:null;
    return {week,list:top.map(r=>({nickname:r.nickname,avatar:r.avatar,s:r.s,fishName:r.fishName,fishId:r.fishId,distance:r.distance,tank:r.tank,fishS:r.fishS,me:r.openid===u.openid})),
      me:{distance:mine?mine.distance:0,rank:myRank},tankReward:tankInfo(R.scheduledTank(await repo.count('settlements',{players:{$gt:0}})))};
  },

  // Latest settled PK: this week's from Sunday 20:00, otherwise last week's.
  async lastWeek(repo,u,ev,now){
    const week=R.closedWeek(now);
    const s=await repo.get('settlements',week),mine=await repo.get('rewards',u.openid+'_'+week);
    return {week,settled:!!s,podium:s?(await withTanks(repo,s.podium)).map(({openid,...p})=>p):[],mine:mine?{rank:mine.rank,coins:mine.coins,title:mine.title,distance:mine.distance,tank:tankInfo(mine.tankReward)}:null,
      tankReward:s?tankInfo(s.tankReward):null};
  },
};

// Weekly PK settlement. Idempotent: a week is settled once.
async function settleWeek(repo,week,now){
  if(await repo.get('settlements',week))return {week,skipped:true};
  const entries=await repo.all('weeks',{week});
  const users=new Map();
  for(const e of entries){const u=await repo.get('users',e.openid);if(u)users.set(e.openid,u)}
  const results=R.weeklyRewards(entries);
  // The week's champion also wins a tank style, which is equipped straight away.
  const nth=await repo.count('settlements',{players:{$gt:0}});let tankReward=null;
  for(const r of results){
    const u=users.get(r.openid);if(!u)continue;
    u.coins+=r.coins;if(r.coins)await ledger(repo,u.openid,r.coins,u.coins,'settle','第'+r.rank+'名 '+week,now);
    if(r.title)u.titles=[...(u.titles||[]),{week,title:r.title,s:u.fish&&u.fish.s,fishId:u.fish&&u.fish.id}];
    let won=null;
    if(r.title){u.ownedStyles=Array.isArray(u.ownedStyles)?u.ownedStyles:[R.RULES.defaultStyle];won=R.tankRewardFor(nth,u.ownedStyles);
      if(won!=null){u.ownedStyles=[...u.ownedStyles,won];u.tank=u.tank||{decor:[]};u.tank.style=won;tankReward=won;
        u.bag=u.bag||{};for(const k of D.styles[won].kit||[])addBag(u,k.id)}}  // the tank's starter decor goes to the bag
    await saveUser(repo,u,now);
    await repo.set('rewards',r.openid+'_'+week,{openid:r.openid,week,rank:r.rank,distance:r.distance,coins:r.coins,title:r.title,tankReward:won,createdAt:now});
  }
  const byId=new Map(entries.map(e=>[e.openid,e]));
  const podium=results.slice(0,10).map(r=>{const e=byId.get(r.openid);return {openid:r.openid,rank:r.rank,distance:r.distance,coins:r.coins,title:r.title,nickname:e.nickname,s:e.s,fishName:e.fishName,fishId:e.fishId}});
  await repo.set('settlements',week,{week,players:results.length,podium,tankReward,settledAt:now});
  return {week,players:results.length};
}

// Sunday reminder: everyone who asked for it this week, before the PK closes. send(openid,deadlineText) does the WeChat call.
async function remindWeek(repo,now,send){
  const week=R.weekKey(now),cut=R.weekCutoff(week);if(now>=cut)return {week,sent:0,skipped:'closed'};
  const p=n=>String(n).padStart(2,'0');
  const format=ts=>{const x=new Date(ts+R.RULES.tzOffsetMinutes*60000);return `${x.getUTCFullYear()}-${p(x.getUTCMonth()+1)}-${p(x.getUTCDate())} ${p(x.getUTCHours())}:${p(x.getUTCMinutes())}`};
  const deadline=format(cut),reminder=format(cut-2*60*60*1000);
  const users=await repo.all('users',{remindWeek:week});let sent=0;
  for(const u of users){if(u.remindSent===week)continue;
    try{await send(u.openid,deadline,reminder);sent++;u.remindSent=week;await repo.set('users',u.openid,u)}
    catch(e){console.warn('[remind]',u.openid,e&&(e.errCode||e.message))}}
  return {week,sent};
}

// Coin ledger: one row per balance change, for tuning the economy (collection `ledger`).
const REASONS={reroll:'重抽',buy:'购买',checkout:'装饰结算',syncSteps:'步数',settle:'周PK奖励'};
function ledgerDetail(ev,out){
  if(ev.action==='buy')return String(ev.id);
  if(ev.action==='checkout')return (ev.cart||[]).filter(d=>d&&d.source!=='bag').map(d=>String(d.id)).join(',').slice(0,300);
  if(ev.action==='syncSteps'&&out&&out.gain)return out.gain.distance+'m';
  return '';
}
async function ledger(repo,openid,delta,balance,action,detail,now){
  try{await repo.set('ledger',openid+'_'+now+'_'+Math.random().toString(36).slice(2,6),
    {openid,delta,balance,action,reason:REASONS[action]||action,detail:detail||'',day:R.dayKey(now),week:R.weekKey(now),at:now})}
  catch(e){console.warn('[ledger]',e&&e.message)} // never block the game on bookkeeping
}

async function handle(repo,openid,ev,now=Date.now(),rand=Math.random){
  const fn=actions[ev&&ev.action];if(!fn)fail('BAD_ACTION','未知操作');
  if(!openid)fail('NO_USER','未登录');
  const u=await loadUser(repo,openid,now);
  const before=u.coins,out=await fn(repo,u,ev,now,rand);
  if(u.coins!==before)await ledger(repo,u.openid,u.coins-before,u.coins,ev.action,ledgerDetail(ev,out),now);
  return out;
}

module.exports={handle,settleWeek,remindWeek,actions,GameError,setTextCheck};
