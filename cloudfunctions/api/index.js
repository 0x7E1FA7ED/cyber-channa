const cloud=require('wx-server-sdk');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
const db=cloud.database(),_=db.command;
const {handle,settleWeek,remindWeek,setTextCheck}=require('./handler.js');
const REMIND=require('./remind.config.js');
// WeChat content security check (required for user-written names). Fails open if the API itself errors,
// so a misconfigured permission doesn't lock players out; a 'risky'/'review' verdict rejects.
setTextCheck(async(content,openid)=>{
  try{const r=await cloud.openapi.security.msgSecCheck({content,version:2,scene:1,openid});return !(r&&r.result&&r.result.suggest&&r.result.suggest!=='pass')}
  catch(e){console.warn('[msgSecCheck]',e&&(e.errCode||e.message));if(e&&e.errCode===87014)return false;return true}
});
const R=require('./shared/rules.js');

// Translate the handler's tiny query format ({field:value} or {field:{$gt:n}}) to cloud db.
function where(q){const w={};for(const [k,v] of Object.entries(q||{}))w[k]=v&&typeof v==='object'&&'$gt' in v?_.gt(v.$gt):v;return w}
// Collections are created on first write, so a fresh cloud env works without console setup.
const missingCollection=e=>/-502005|COLLECTION_NOT_EXIST|collection not exist/i.test(String(e&&(e.errCode||'')+' '+(e.errMsg||e.message||'')));
const created=new Set();
async function ensure(c){if(created.has(c))return;try{await db.createCollection(c)}catch(e){/* already exists */}created.add(c)}
const repo={
  async get(c,id){try{const r=await db.collection(c).doc(id).get();const {_id,...d}=r.data;return d}catch(e){return null}},
  async set(c,id,data){const {_id,...d}=data;
    try{await db.collection(c).doc(id).set({data:d})}
    catch(e){if(!missingCollection(e))throw e;await ensure(c);await db.collection(c).doc(id).set({data:d})}},
  async top(c,q,field,limit){try{const r=await db.collection(c).where(where(q)).orderBy(field,'desc').limit(limit).get();return r.data}catch(e){if(missingCollection(e))return [];throw e}},
  async count(c,q){try{const r=await db.collection(c).where(where(q)).count();return r.total}catch(e){if(missingCollection(e))return 0;throw e}},
  async many(c,ids){const out=[];for(let i=0;i<ids.length;i+=100){try{const r=await db.collection(c).where({_id:_.in(ids.slice(i,i+100))}).limit(100).get();out.push(...r.data)}catch(e){if(!missingCollection(e))throw e}}return out},
  async all(c,q){const out=[];for(let skip=0;;skip+=100){const r=await db.collection(c).where(where(q)).skip(skip).limit(100).get();out.push(...r.data);if(r.data.length<100)break}return out},
};

exports.main=async(event)=>{
  const {OPENID}=cloud.getWXContext();
  // Timer trigger (see config.json): settle the week's PK every Sunday 20:00 Beijing time.
  // closedWeek() also covers a late or retried run (e.g. Monday): it settles the week that has closed. settleWeek is idempotent.
  if(event&&event.Type==='Timer'&&!OPENID){
    // Sunday 18:00: PK reminder to players who subscribed this week.
    if(event.TriggerName==='weeklyRemind'){
      if(/^YOUR_/.test(REMIND.tmplId))return {skipped:'no template'};
      return remindWeek(repo,Date.now(),(openid,deadline,reminder)=>cloud.openapi.subscribeMessage.send({touser:openid,templateId:REMIND.tmplId,page:REMIND.page,
        miniprogramState:'formal',data:Object.fromEntries(Object.entries(REMIND.data).map(([k,v])=>[k,{value:String(v).replace('{deadline}',deadline).replace('{reminder}',reminder)}]))}));
    }
    // A timer can fire a moment before 20:00:00; one minute of slack keeps it from settling the previous week instead.
    return settleWeek(repo,R.closedWeek(Date.now()+60000),Date.now());
  }
  try{return {ok:true,data:await handle(repo,OPENID,event)}}
  catch(e){if(e.code)return {ok:false,code:e.code,message:e.message};console.error(e);return {ok:false,code:'SERVER',message:'服务器出错：'+String(e&&(e.errMsg||e.message)||e).slice(0,200)}}
};
