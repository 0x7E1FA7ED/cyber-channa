const cloud=require('wx-server-sdk');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
const {createRepo}=require('./shared/cloud-repo');
const repo=createRepo(cloud.database({throwOnNotFound:false}));
const {handle,setTextCheck}=require('./handler.js');
// WeChat content security check (required for user-written names). Fails open if the API itself errors,
// so a misconfigured permission doesn't lock players out; a 'risky'/'review' verdict rejects.
setTextCheck(async(content,openid)=>{
  try{const r=await cloud.openapi.security.msgSecCheck({content,version:2,scene:1,openid});return !(r&&r.result&&r.result.suggest&&r.result.suggest!=='pass')}
  catch(e){console.warn('[msgSecCheck]',e&&(e.errCode||e.message));if(e&&e.errCode===87014)return false;return true}
});
const reads=new Set(['login','records','dailyRank','weeklyRank','lastWeek']);
let nextCatchupAt=0;

exports.main=async(event)=>{
  const {OPENID}=cloud.getWXContext();
  // Legacy timers must never run the old payout path during migration.
  if(event&&event.Type==='Timer'&&!OPENID)return {skipped:'moved to dedicated functions'};
  try{
    const run=db=>handle(db,OPENID,event);
    let data=reads.has(event&&event.action)?await run(repo):await repo.transaction(run,['users','steps','weeks','ledger']);
    // If the scheduler is unavailable, opening the results can recover the
    // most recently closed week. The settlement function computes the week
    // itself and atomically skips every completed award.
    if(event.action==='lastWeek' && !data.settled && Date.now()>=nextCatchupAt){
      nextCatchupAt=Date.now()+60000;
      try{
        await cloud.callFunction({name:'settlement',data:{source:'lastWeek'}});
        data=await run(repo);
      }catch(e){console.warn('[settlement catch-up]',e && (e.errMsg || e.message))}
    }
    return {ok:true,data};
  }
  catch(e){if(e.code)return {ok:false,code:e.code,message:e.message};console.error(e);return {ok:false,code:'SERVER',message:'服务器出错：'+String(e&&(e.errMsg||e.message)||e).slice(0,200)}}
};
