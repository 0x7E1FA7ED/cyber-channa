// Thin client for the `api` cloud function. All game state lives on the server.
// Turn platform errors into something a developer can act on.
function platformError(e){
  const m=String((e&&(e.errMsg||e.message))||e);
  let msg='云函数调用失败：'+m;
  if(/-501000|FunctionName|function not found|FUNCTION_NOT_FOUND/i.test(m))msg='云函数 api 还没部署：在开发者工具里右键 cloudfunctions/api →「上传并部署：云端安装依赖」';
  else if(/env|INVALID_ENV|-501001/i.test(m))msg='云开发环境不可用：检查 miniprogram/config.js 的 env，或在开发者工具里选中云环境';
  const err=new Error(msg);err.code='PLATFORM';err.raw=m;return err;
}
function call(action,data={}){
  return wx.cloud.callFunction({name:'api',data:{action,...data}}).catch(e=>{console.error('[api]',action,e);throw platformError(e)}).then(r=>{
    const x=r.result;
    if(!x||!x.ok){const e=new Error((x&&x.message)||'网络异常，请稍后再试');e.code=x&&x.code;throw e}
    return x.data;
  });
}
function toastError(e){if(e&&e.silent)return;wx.showToast({title:(e&&e.message)||'出错了',icon:'none'})}

// Pull the last ~30 days of WeChat steps and let the server count this week's.
async function syncSteps(){
  let res;
  try{res=await new Promise((ok,no)=>wx.getWeRunData({success:ok,fail:no}))}
  catch(e){
    const m=await wx.showModal({title:'需要微信运动授权',content:'雷龙的游动距离来自你的微信步数，请在设置里打开「微信运动步数」。',confirmText:'去设置'});
    if(m.confirm)wx.openSetting();
    const err=new Error('未授权微信运动');err.silent=true;throw err;
  }
  return call('syncSteps',{weRunData:wx.cloud.CloudID(res.cloudID)});
}

// login + cache in globalData
async function refresh(){
  const app=getApp(),d=await call('login');
  app.globalData.user=d.user;app.globalData.summary=d.summary;app.globalData.rules=d.rules;
  return d;
}

module.exports={call,toastError,syncSteps,refresh};
