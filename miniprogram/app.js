const config=require('./config.js');
App({
  globalData:{user:null,summary:null,rules:null},
  onLaunch(){wx.cloud.init({env:config.env,traceUser:true})},
});
