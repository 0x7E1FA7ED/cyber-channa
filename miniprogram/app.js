const config=require('./config.js');
App({
  globalData:{user:null,summary:null,rules:null},
  onLaunch(){
    // A placeholder env falls back to the env selected in DevTools (cloudfunctions folder label).
    const env=config.env&&!/^YOUR_/.test(config.env)?config.env:undefined;
    wx.cloud.init(env?{env,traceUser:true}:{traceUser:true});
  },
});
