const cloud = require('wx-server-sdk');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
const {createRepo} = require('./shared/cloud-repo');
const {remindWeek} = require('./shared/weekly-jobs');
const R = require('./shared/rules');
const config = require('./remind.config');
const repo = createRepo(cloud.database({throwOnNotFound:false}));

exports.main = async event => {
  const {OPENID} = cloud.getWXContext();
  if(OPENID || !event || event.Type !== 'Timer') return {skipped:'timer only'};
  const now = Date.now();
  const cut = R.weekCutoff(R.weekKey(now));
  if(now < cut - 2*60*60*1000 || now >= cut) return {skipped:'outside reminder window'};
  const result = await remindWeek(repo, now, (openid,deadline,reminder) => cloud.openapi.subscribeMessage.send({
    touser:openid,templateId:config.tmplId,page:config.page,miniprogramState:'formal',
    data:Object.fromEntries(Object.entries(config.data).map(([k,v])=>[k,{value:String(v).replace('{deadline}',deadline).replace('{reminder}',reminder)}]))
  }));
  console.log('[weeklyRemind]',result);
  return result;
};
