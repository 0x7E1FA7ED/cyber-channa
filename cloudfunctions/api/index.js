const cloud=require('wx-server-sdk');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
const db=cloud.database(),_=db.command;
const {handle,settleWeek}=require('./handler.js');
const R=require('./shared/rules.js');

// Translate the handler's tiny query format ({field:value} or {field:{$gt:n}}) to cloud db.
function where(q){const w={};for(const [k,v] of Object.entries(q||{}))w[k]=v&&typeof v==='object'&&'$gt' in v?_.gt(v.$gt):v;return w}
const repo={
  async get(c,id){try{const r=await db.collection(c).doc(id).get();const {_id,...d}=r.data;return d}catch(e){return null}},
  async set(c,id,data){const {_id,...d}=data;await db.collection(c).doc(id).set({data:d})},
  async top(c,q,field,limit){const r=await db.collection(c).where(where(q)).orderBy(field,'desc').limit(limit).get();return r.data},
  async count(c,q){const r=await db.collection(c).where(where(q)).count();return r.total},
  async all(c,q){const out=[];for(let skip=0;;skip+=100){const r=await db.collection(c).where(where(q)).skip(skip).limit(100).get();out.push(...r.data);if(r.data.length<100)break}return out},
};

exports.main=async(event)=>{
  const {OPENID}=cloud.getWXContext();
  // Timer trigger (see config.json): settle last week's PK every Monday 00:05 Beijing time.
  if(event&&event.Type==='Timer'&&!OPENID)return settleWeek(repo,R.prevWeekKey(Date.now()),Date.now());
  try{return {ok:true,data:await handle(repo,OPENID,event)}}
  catch(e){if(e.code)return {ok:false,code:e.code,message:e.message};console.error(e);return {ok:false,code:'SERVER',message:'服务器开小差了'}}
};
