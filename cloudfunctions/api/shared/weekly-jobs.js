const D = require('./data');
const R = require('./rules');

// The unique reward document and the player's assets are committed together.
// A failed or concurrent invocation can safely resume the exact same week.
async function settleWeek(repo, week, now) {
  if (now < R.weekCutoff(week)) return {week, skipped:'not closed'};
  if (await repo.get('settlements', week)) return {week, skipped:true};

  let plan = await repo.get('settlementPlans', week);
  if (!plan) {
    const entries = await repo.all('weeks', {week});
    const results = R.weeklyRewards(entries);
    const nth = (await repo.count('settlements', {players:{$gt:0}})) - (await repo.count('settlements', {players:{$gt:0},prizeKind:'fish'}));
    const prize = R.championPrize(week,nth);
    const byId = new Map(entries.map(e => [e.openid, e]));
    const podium = results.slice(0, 10).map(r => {
      const e = byId.get(r.openid);
      return {openid:r.openid, rank:r.rank, distance:r.distance, coins:r.coins, title:r.title, nickname:e.nickname || '', s:e.s ?? null, fishName:e.fishName || '', fishId:e.fishId ?? null};
    });
    plan = await repo.transaction(async tx => {
      const previous = await tx.get('settlementPlans', week);
      if (previous) return previous;
      const next = {week, results, nth, podium, prize, createdAt:now};
      await tx.set('settlementPlans', week, next);
      return next;
    }, ['settlementPlans']);
  }
  const {results,nth,podium} = plan;
  const prize = plan.prize || {kind:'tank',style:R.scheduledTank(nth)};
  const existingRewards = await repo.all('rewards', {week});
  const paid = new Map(existingRewards.map(r => [r.openid, r]));

  const pending = results.filter(r => !paid.has(r.openid));
  for (let i=0; i<pending.length; i+=4) {
    const batch = await Promise.all(pending.slice(i,i+4).map(async r => {
    const reward = await repo.transaction(async tx => {
      const id = r.openid + '_' + week;
      const existing = await tx.get('rewards', id);
      if (existing) return existing;
      const u = await tx.get('users', r.openid);
      if (!u) throw new Error('Missing player for weekly settlement: ' + r.openid);

      u.coins += r.coins;
      let won = null, fishReward = null;
      if (r.title) {
        u.titles = [...(u.titles || []), {week, title:r.title, s:u.fish?.s ?? null, fishId:u.fish?.id ?? null}];
        if (prize.kind === 'fish') {
          u.reserveFish = u.reserveFish || [];
          u.firstFishAdoptedAt = u.firstFishAdoptedAt || u.fish?.adoptedAt || now;
          const used = new Set([u.fish,...u.reserveFish].filter(Boolean).map(f=>f.id));
          let id = Number(week.slice(2));
          while(used.has(id)) id = id===999999?100000:id+1;
          u.reserveFish.push({s:prize.species,id,name:'',adoptedAt:now,confirmed:true});
          fishReward = prize.species;
        } else {
          u.ownedStyles = Array.isArray(u.ownedStyles) ? u.ownedStyles : [R.RULES.defaultStyle];
          won = R.tankRewardFor(nth, u.ownedStyles);
          if (won != null) {
            u.ownedStyles.push(won);
            u.tank = {...u.tank, style:won};
            u.bag = u.bag || {};
            for (const k of D.styles[won].kit || []) u.bag[k.id] = (u.bag[k.id] || 0) + 1;
          }
        }
      }
      u.updatedAt = now;
      const record = {openid:r.openid, week, rank:r.rank, distance:r.distance, coins:r.coins, title:r.title, tankReward:won, fishReward, createdAt:now};
      await tx.set('users', r.openid, u);
      await tx.set('rewards', id, record);
      if (r.coins) {
        await tx.set('ledger', 'settle_' + id, {openid:r.openid, delta:r.coins, balance:u.coins, action:'settle', reason:'周PK奖励', detail:'第'+r.rank+'名 '+week, day:R.dayKey(now), week, at:now});
      }
      return record;
    }, ['users','rewards','ledger']);
      return reward;
    }));
    for (const reward of batch) paid.set(reward.openid, reward);
  }

  const champion = results.find(r => r.title);
  const tankReward = champion ? paid.get(champion.openid).tankReward : null;
  const fishReward = champion ? paid.get(champion.openid).fishReward ?? null : null;
  return repo.transaction(async tx => {
    if (await tx.get('settlements', week)) return {week, skipped:true};
    await tx.set('settlements', week, {week, players:results.length, podium, tankReward, fishReward, prizeKind:prize.kind, settledAt:now});
    return {week, players:results.length};
  }, ['settlements']);
}

async function remindWeek(repo, now, send) {
  const week = R.weekKey(now), cut = R.weekCutoff(week);
  if (now >= cut) return {week, sent:0, skipped:'closed'};
  const p = n => String(n).padStart(2, '0');
  const format = ts => {
    const d = new Date(ts + R.RULES.tzOffsetMinutes * 60000);
    return `${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
  };
  const deadline = format(cut), reminder = format(cut - 2*60*60*1000);
  const users = await repo.all('users', {remindWeek:week});
  let sent = 0;
  for (const u of users) {
    if (u.remindSent === week) continue;
    try {
      await send(u.openid, deadline, reminder);
      await repo.update('users', u.openid, {remindSent:week});
      sent++;
    } catch (e) {
      console.warn('[remind]', u.openid, e && (e.errCode || e.message));
    }
  }
  return {week, sent};
}

module.exports = {settleWeek, remindWeek};
