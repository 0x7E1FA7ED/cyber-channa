const cloud = require('wx-server-sdk');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
const {createRepo} = require('./shared/cloud-repo');
const {settleWeek} = require('./shared/weekly-jobs');
const R = require('./shared/rules');
const repo = createRepo(cloud.database({throwOnNotFound:false}));

exports.main = async () => {
  const now = Date.now();
  const week = R.closedWeek(now);
  const result = await settleWeek(repo,week,now);
  console.log('[weeklySettle]', result);
  return result;
};
