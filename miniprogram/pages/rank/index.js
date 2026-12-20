const api=require('../../core/api.js');
const D=require('../../core/data.js');
const R=require('../../core/rules.js');
const assets=require('../../core/assets.js');
const {initCanvas,initCanvasAll,loop,render}=require('../../core/view.js');

// Tank snapshots are rendered once per distinct tank (style + decor + fish) and saved as PNG files.
// A row whose tank hasn't changed reuses the saved file instead of re-rendering.
const fs=wx.getFileSystemManager();
function hash(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36)}
function snapPath(row){
  if(!row.tank)return '';
  const sig=JSON.stringify([row.tank.style,(row.tank.decor||[]).map(d=>[d.id,+(+d.x).toFixed(3),+(+d.y).toFixed(3),+(+d.size).toFixed(2)]),row.fishS]);
  return `${wx.env.USER_DATA_PATH}/snap-${hash(sig)}.png`;
}
const exists=p=>{try{fs.accessSync(p);return true}catch(e){return false}};
const withSnaps=list=>list.map(r=>{const p=snapPath(r);return {...r,snapFile:p,snap:p&&exists(p)?p:''}});
const name=s=>D.species[s]?D.species[s][0]:'';
const label=r=>r.fishName?r.fishName+' · '+name(r.s):name(r.s);
const withKit=p=>p?{...p,kit:p.kit||[],kitText:(p.kit||[]).join('、')}:null;
const prizeView=d=>d.fishReward?{...d.fishReward,kind:'fish',en:d.fishReward.tier.en,thumb:'/images/dex/'+String(d.fishReward.species).padStart(2,'0')+'.png',kit:[]}:withKit(d.tankReward);
const tk=s=>D.species[s]?D.tier(s).key:'common';
// Rarity name and stars for a row's fish, coloured by tier in the template.
const withTier=r=>D.species[r.s]?{...r,tierCn:D.tier(r.s).cn,stars:D.stars(r.s)}:{...r,tierCn:'',stars:''};

const PRIZE_DECOR=[{id:'gear-8',x:.86,y:.61,size:.8},{id:'gear-10',x:.72,y:.61,size:.8},{id:'gear-3',x:.94,y:.61,size:.8}]; // the three required devices only
const CALENDAR_KEY='dailyStepCalendarV1';

Page({
  data:{remindOn:null,calendarOn:false,tab:'week',list:[],me:null,last:null,prize:null,upcomingPrize:false,loading:false,big:null},
  onShow(){this.load();this.refreshRemind()},
  onHide(){this.closeTank()},onUnload(){this.closeTank()},
  noop(){},
  refreshRemind(){
    const id=require('../../config.js').remindTmplId,u=getApp().globalData.user;
    this.setData({remindOn:!id||/^YOUR_/.test(id)?null:!!(u&&u.remindWeek===R.weekKey(Date.now())),calendarOn:!!wx.getStorageSync(CALENDAR_KEY)});
  },
  async remind(){const ok=await api.askRemind();if(ok)wx.showToast({title:'周日 18:00 提醒你',icon:'none'});this.refreshRemind()},
  async addDailyReminder(){
    if(this.data.calendarOn)return;
    if(typeof wx.addPhoneRepeatCalendar!=='function')return wx.showToast({title:'当前微信版本不支持系统日历提醒',icon:'none'});
    const start=new Date();start.setHours(21,0,0,0);if(start.getTime()<=Date.now()+60000)start.setDate(start.getDate()+1);
    try{
      await new Promise((resolve,reject)=>wx.addPhoneRepeatCalendar({
        title:'同步雷龙步数',startTime:Math.floor(start.getTime()/1000),alarm:true,alarmOffset:0,repeatInterval:'day',
        description:'打开赛博雷龙PK同步微信步数。周日PK请在20:00前同步。',success:resolve,fail:reject,
      }));
      wx.setStorageSync(CALENDAR_KEY,{startTime:start.getTime(),createdAt:Date.now()});
      this.setData({calendarOn:true});wx.showToast({title:'已添加每日提醒',icon:'success'});
    }catch(e){if(!/cancel/i.test(String(e&&e.errMsg||e)))wx.showToast({title:'添加失败，请检查日历权限',icon:'none'})}
  },
  onPullDownRefresh(){this.load().then(()=>wx.stopPullDownRefresh())},
  pick(e){this.closeTank();this.setData({tab:e.currentTarget.dataset.tab,list:[],me:null,prize:null},()=>this.load())},
  async load(){
    this.setData({loading:true});
    try{
      if(this.data.tab==='day'){
        const d=await api.call('dailyRank');
        this.setData({list:withSnaps(d.list.map(withTier).map((r,i)=>({...r,tierKey:tk(r.s),rank:i+1,fish:label(r),value:r.steps+' 步'}))),me:{rank:d.me.rank,value:d.me.steps+' 步'}});
      }else if(this.data.tab==='prize'){
        const d=await api.call('weeklyRank');
        this.setData({list:[],me:null,prize:prizeView(d),upcomingPrize:!!d.prizeWeek&&d.prizeWeek!==d.week});
      }else if(this.data.tab==='week'){
        const d=await api.call('weeklyRank');
        this.setData({list:withSnaps(d.list.map(withTier).map((r,i)=>({...r,tierKey:tk(r.s),rank:i+1,fish:label(r),value:R.fmtDistance(r.distance)}))),me:{rank:d.me.rank,value:R.fmtDistance(d.me.distance)}});
      }else{
        const d=await api.call('lastWeek');
        this.setData({last:d,prize:prizeView(d),upcomingPrize:false,list:withSnaps(d.podium.map(withTier).map(r=>({...r,tierKey:tk(r.s),fish:label(r),value:R.fmtDistance(r.distance)})))});
      }
      wx.nextTick(()=>{this.drawSnapshots();this.drawPrize()});
    }catch(e){api.toastError(e)}
    finally{this.setData({loading:false})}
  },

  // The reward tank as it comes: the three required devices plus the decor it ships with.
  async drawPrize(){
    const p=this.data.prize;if(!p||p.kind==='fish')return;
    try{
      const v=await initCanvas(this,'#prize');v.ctx.setTransform(v.k,0,0,v.k,0,0);render.setFishImages([],[]);
      render.scene(v.ctx,v.w,v.h,p.style,2.4,[],[...PRIZE_DECOR,...((D.styles[p.style]||{}).kit||[])]);
    }catch(e){console.warn('[prize]',e)}
  },

  // Large live view of one player's tank, opened by tapping a leaderboard row.
  openTank(e){
    const row=this.data.list[Number(e.currentTarget.dataset.idx)];if(!row||!row.tank)return;
    const st=D.styles[row.tank.style]||{};
    this.setData({big:{...row,tankName:st.name?st.name+' · '+(st.desc||''):''}},async()=>{
      try{
        const v=await initCanvas(this,'#big'),token=this.bigToken=(this.bigToken||0)+1;
        const fishes=row.fishS==null?[]:[{s:row.fishS,id:1}];
        this.bigLoop=loop(v,(c,w,h,t)=>render.scene(c,w,h,row.tank.style,t,v.fish[row.fishS]?fishes:[],row.tank.decor||[]));
        if(row.fishS!=null){const art=await assets.fishImages(v.canvas,row.fishS);if(token===this.bigToken){v.fish=art.fish;v.turn=art.turn}}
      }catch(err){console.warn('[big tank]',err)}
    });
  },
  closeTank(){this.bigToken=(this.bigToken||0)+1;if(this.bigLoop){this.bigLoop.stop();this.bigLoop=null}if(this.data.big)this.setData({big:null})},

  // Static snapshot of each player's tank: draw the tank first, then again once the fish art arrives.
  async drawSnapshots(){
    const token=this.snapToken=(this.snapToken||0)+1,list=this.data.list;
    const views=await initCanvasAll(this,'.snap');
    for(const v of views){
      if(token!==this.snapToken)return;
      const idx=Number(v.dataset.idx),row=list[idx];if(!row||!row.tank||row.snap)continue;
      const fishS=row.fishS,fishes=fishS==null?[]:[{s:fishS,id:1}];
      const draw=(img)=>{v.ctx.setTransform(v.k,0,0,v.k,0,0);render.setFishImages(img||[],[]);render.scene(v.ctx,v.w,v.h,row.tank.style,0,img?fishes:[],row.tank.decor||[])};
      // Save the finished snapshot and swap the canvas for the cached image.
      const save=()=>wx.canvasToTempFilePath({canvas:v.canvas,fileType:'png',success:r=>fs.saveFile({tempFilePath:r.tempFilePath,filePath:row.snapFile,
        success:()=>{if(token===this.snapToken)this.setData({[`list[${idx}].snap`]:row.snapFile})},fail:e=>console.warn('[snapshot save]',e)})});
      draw(null);
      if(fishS==null)save();
      else assets.stillImage(v.canvas,fishS).then(img=>{if(token===this.snapToken){draw(img);save()}},e=>console.warn('[snapshot art]',e));
      await new Promise(r=>setTimeout(r,0)); // keep the page responsive while drawing many tanks
    }
  },
});
