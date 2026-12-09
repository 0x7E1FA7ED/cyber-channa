// Sunday PK reminder (subscription message). Fill in after applying for a template in the mini program console
// (功能 → 订阅消息 → 选用模板). The keys under data must match the template's fields exactly (e.g. thing1, time2).
// The same template id goes into miniprogram/config.js → remindTmplId.
module.exports={
  tmplId:'YOUR_REMIND_TEMPLATE_ID',
  page:'pages/tank/index',
  // {deadline} is replaced with this Sunday's close time, e.g. "2026-12-13 20:00".
  data:{
    thing1:'雷龙周 PK',
    time2:'{deadline}',
    thing3:'还有 2 小时截止，打开小程序同步步数',
  },
};
