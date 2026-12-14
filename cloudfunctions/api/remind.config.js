// Sunday PK reminder (subscription message). Fill in after applying for a template in the mini program console
// (功能 → 订阅消息 → 选用模板). The keys under data must match the template's fields exactly (e.g. thing1, time2).
// The same template id goes into miniprogram/config.js → remindTmplId.
module.exports={
  tmplId:'-TvRlCBPuGMSSez2zHD8QsyyNzimFCji1X1xwP8--Dw',
  page:'pages/tank/index',
  // Placeholders are replaced with this Sunday's reminder and close times.
  data:{
    thing1:'雷龙步数同步',
    time13:'{reminder}',
    time9:'{deadline}',
    thing8:'打开小程序同步微信步数',
    phrase10:'待同步',
  },
};
