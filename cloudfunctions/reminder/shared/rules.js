// V1 rules: adopt one fish -> install required gear -> decorate -> daily steps -> Sunday PK.
// No idle income, no fish food, no item draws. Coins only come from steps and weekly PK rewards.
// Numbers marked (est.) are first-pass guesses to tune in playtests.
const D=require('./data.js');

const RULES={
  defaultStyle:2,          // everyone starts with the square tank
  tankRewards:[3,0,1],     // weekly champion tank by settled week number: 溪流缸, 南美缸, 潮流缸, then repeats
  fishRewardsByWeek:{'20261221':20}, // 12/21–12/27: EPIC 霜雪雷龙

  startCoins:1200,          // the 3 required devices (640 cheapest) plus room for a few decor items
  rerollCost:50,            // re-roll the species before confirming adoption
  stepsPerCoin:100,         // 10,000 steps = 100 coins (est.)
  dailyStepCap:20000,       // steps above this don't count for coins, distance or ranking (est.)
  reviewStepThreshold:40000,// raw daily steps above this are flagged and can't win the weekly title
  metersPerStep:0.1,        // 1 step = 0.1 m of swimming, easy to read: 10,000 steps = 1 km
  maxDecor:30,
  tzOffsetMinutes:480,
  settleHour:20,           // weekly PK closes and settles Sunday 20:00 Beijing time
      // Beijing time, UTC+8
  weeklyTargetKm:3,         // = 50,000 counted steps per week
  dailyGoal:10000,          // shown on the records chart: 10,000 steps = 1 km of swimming
  rewards:{first:0,second:800,third:500,target:200}, // first wins only the weekly limited tank (no coins); target bonus only for ranks 4+
};

const pad=n=>String(n).padStart(2,'0');
function local(ts){return new Date(ts+RULES.tzOffsetMinutes*60000)}
// YYYYMMDD in Beijing time
function dayKey(ts){const d=local(ts);return d.getUTCFullYear()+pad(d.getUTCMonth()+1)+pad(d.getUTCDate())}
// Week id = Beijing date of that week's Monday, YYYYMMDD. Weeks run Mon 00:00 -> Sun 24:00.
function weekKey(ts){const d=local(ts);const dow=(d.getUTCDay()+6)%7;const m=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-dow));return m.getUTCFullYear()+pad(m.getUTCMonth()+1)+pad(m.getUTCDate())}
function prevWeekKey(ts){return weekKey(ts-7*86400000)}
// The 7 day keys (YYYYMMDD) of a week id, Monday first; shift moves by whole weeks.
function weekDays(week,shift=0){const y=+week.slice(0,4),m=+week.slice(4,6)-1,d=+week.slice(6,8);return Array.from({length:7},(_,i)=>{const t=new Date(Date.UTC(y,m,d+i+shift*7));return t.getUTCFullYear()+pad(t.getUTCMonth()+1)+pad(t.getUTCDate())})}
// When a week's PK closes: Sunday settleHour:00 Beijing time, as a UTC timestamp.
function weekCutoff(week){const y=+week.slice(0,4),m=+week.slice(4,6)-1,d=+week.slice(6,8);return Date.UTC(y,m,d+6,RULES.settleHour)-RULES.tzOffsetMinutes*60000}
// The most recent week whose PK has closed at time ts (this week from Sunday 20:00 on, otherwise last week).
function closedWeek(ts){const w=weekKey(ts);return ts>=weekCutoff(w)?w:prevWeekKey(ts)}
// Start of the Beijing day containing ts, as a UTC timestamp.
function dayStart(ts){const d=local(ts);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-RULES.tzOffsetMinutes*60000}

const round1=x=>Math.round(x*10)/10;
// 856 m / 1.24 km
function fmtDistance(m){m=Number(m)||0;return m<1000?Math.round(m)+' m':(m/1000).toFixed(2)+' km'}
const counted=steps=>Math.max(0,Math.min(Math.floor(steps)||0,RULES.dailyStepCap));
const coinsFor=steps=>Math.floor(counted(steps)/RULES.stepsPerCoin);

// Apply a new raw step reading for one day to that day's record.
// Only newly counted steps earn distance, and only while all three devices are installed.
function applySteps(rec,rawSteps,lifeOK){
  rec=Object.assign({steps:0,counted:0,distance:0,coins:0,flagged:false},rec||{});
  const raw=Math.max(rec.steps,Math.floor(rawSteps)||0);
  const now=counted(raw),delta=now-rec.counted;
  const out={...rec,steps:raw,flagged:rec.flagged||raw>RULES.reviewStepThreshold,gain:{coins:0,distance:0}};
  if(delta>0){
    const coinGain=coinsFor(now)-coinsFor(rec.counted);
    const distGain=lifeOK?round1(delta*RULES.metersPerStep):0;
    out.counted=now;out.coins=rec.coins+coinGain;out.distance=round1(rec.distance+distGain);
    out.gain={coins:coinGain,distance:distGain};
  }
  // Distance can never exceed counted steps × metersPerStep (fixes records synced under an older, larger rate).
  const cap=round1(out.counted*RULES.metersPerStep);
  if(out.distance>cap){out.gain.distance=round1(out.gain.distance-(out.distance-cap));out.distance=cap}
  return out;
}

// entries: [{openid, distance, flagged}] for one week.
// Returns [{openid, rank, coins, title}] — ranks over everyone with distance > 0.
function weeklyRewards(entries){
  const R=RULES.rewards;
  const list=entries.filter(e=>e.distance>0).sort((a,b)=>b.distance-a.distance||String(a.openid).localeCompare(String(b.openid)));
  let champion=list.find(e=>!e.flagged); // flagged (unreviewed) step counts can't take the title
  return list.map((e,i)=>{
    const rank=i+1;let coins=0;
    if(rank===1)coins=R.first;else if(rank===2)coins=R.second;else if(rank===3)coins=R.third;
    else if(e.distance>=RULES.weeklyTargetKm*1000)coins=R.target; // everyone else: bonus for reaching the weekly target
    return {openid:e.openid,rank,distance:e.distance,coins,title:champion&&champion.openid===e.openid?'周冠军':null};
  });
}

function priceOf(id){const it=D.items.find(q=>q.id===id);return it?it.price:null}
// LED, substrate and each required-device role hold one item; buying a new one swaps the old one back to the bag.
function slotKey(id){return D.gearRole(id)||(['led','sand'].includes(D.baseId(id))?D.baseId(id):null)}

// v12 studio: apply a try-on cart to the installed decor. One-per-tank slots (LED, substrate, each
// required device) keep only the cart's last pick and replace what is installed; replaced items go back to the bag.
function applyCart(decor,cart){
  const last=new Map();cart.forEach((d,i)=>{const k=slotKey(d.id);if(k)last.set(k,i)});
  const kept=cart.filter((d,i)=>{const k=slotKey(d.id);return !k||last.get(k)===i});
  let ds=(decor||[]).map(d=>({...d}));const replaced=[];
  for(const d of kept){
    const k=slotKey(d.id);
    if(k)ds=ds.filter(q=>{if(slotKey(q.id)===k){replaced.push(q.id);return false}return true});
    ds.push(D.decorObject(d,ds.length));
  }
  return {decor:ds,replaced,kept};
}
const cartCost=kept=>kept.reduce((a,d)=>a+(d.source==='bag'?0:(priceOf(d.id)||0)),0);

// Tank style the champion of the n-th settled week (0-based) wins: the scheduled one, or the next one in
// the rotation they don't own yet. null when they already own every reward tank.
function scheduledTank(n){const L=RULES.tankRewards;return L[((n%L.length)+L.length)%L.length]}
function tankRewardFor(n,owned){const L=RULES.tankRewards,have=new Set(owned||[]);
  for(let i=0;i<L.length;i++){const s=scheduledTank(n+i);if(!have.has(s))return s}return null}
function championPrize(week,n){
  const species=RULES.fishRewardsByWeek[week];
  return species==null?{kind:'tank',style:scheduledTank(n)}:{kind:'fish',species};
}
module.exports={weekCutoff,closedWeek,scheduledTank,tankRewardFor,championPrize,RULES,weekDays,applyCart,cartCost,round1,fmtDistance,dayKey,weekKey,prevWeekKey,dayStart,counted,coinsFor,applySteps,weeklyRewards,priceOf,slotKey};
