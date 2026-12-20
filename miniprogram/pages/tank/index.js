const api=require('../../core/api.js');
const {initCanvas,loop,render}=require('../../core/view.js');
const assets=require('../../core/assets.js');
const D=require('../../core/data.js');
const R=require('../../core/rules.js');

const tierOf=s=>D.tier(s);
const itemName=id=>(D.items.find(q=>q.id===id)||{}).name||id;
const canDrag=id=>D.groundDecor(id)&&!D.mounted(id);

Page({
  data:{loading:true,error:'',user:null,summary:null,fishTitle:'',tierKey:'',tierCn:'',
    decorList:[],bagList:[],editing:-1,editSize:1,editMax:3.2,editDepth:.88,editDraggable:false,dirty:false,syncing:false,
    myTanks:[],myFish:[],fishSwitching:false,canvasH:230,weekKm:'0 m'},

  onLoad(){const w=(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).windowWidth;this.setData({canvasH:Math.round(w*.62)})},

  async onShow(){
    try{
      const d=await api.refresh();
      this.setData({error:''});
      if(!d.user.nickname||!d.user.fish||!d.user.fish.confirmed){wx.navigateTo({url:'/pages/adopt/index'});return}
      this.apply(d.user,d.summary);
      await this.startView();
      this.autoSyncTask=this.autoSync();this.checkReward();
    }catch(e){console.error(e);this.setData({error:e.message||String(e)})}
    finally{this.setData({loading:false})}
  },
  onHide(){this.stopView()},
  onUnload(){this.stopView()},

  apply(user,summary){
    const app=getApp();app.globalData.user=user;if(summary)app.globalData.summary=summary;
    summary=summary||app.globalData.summary;
    this.tank={...user.tank,decor:user.tank.decor.map(d=>({...d})),editing:this.data.editing};
    const t=tierOf(user.fish.s),sp=D.species[user.fish.s];
    const myFish=(user.ownedFish||[user.fish]).filter(f=>f&&D.species[f.s]).map(f=>({id:f.id,name:f.name||D.species[f.s][0],species:D.species[f.s][0],tier:D.tier(f.s),stars:D.stars(f.s),thumb:'/images/dex/'+String(f.s).padStart(2,'0')+'.png',active:f.id===user.fish.id}));
    this.setData({user,myFish,myTanks:(user.ownedStyles||[user.tank.style]).filter(s=>D.styles[s]).map(s=>({style:s,name:D.styles[s].name})),fishTitle:user.fish.name||('CH-'+user.fish.id),speciesName:sp[0],speciesSize:sp[2],tierKey:t.key,tierCn:t.cn,stars:D.stars(user.fish.s),odds:D.oddsPct(user.fish.s),
      weekKm:R.fmtDistance(summary.weekDistance),
      decorList:this.tank.decor.map((d,i)=>({i,id:d.id,name:itemName(d.id),fixed:!canDrag(d.id),req:!!D.gearRole(d.id)})),
      bagList:Object.entries(user.bag||{}).filter(([,n])=>n>0).map(([id,n])=>({id,n,name:itemName(id),req:!!D.gearRole(id)})).sort((a,b)=>b.req-a.req),
      summary:{...summary,missing:(summary.missing||[]).map(m=>({...m,inBag:(user.bag||{})[m.id]>0}))},dirty:false});
  },

  async startView(){
    if(!this.view){this.view=await initCanvas(this,'#tank')}
    const s=this.data.user.fish.s;
    if(this.view.s!==s){try{Object.assign(this.view,await assets.fishImages(this.view.canvas,s),{s})}catch(e){console.warn('fish art not loaded',e)}}
    this.stopView();
    this.running=loop(this.view,(c,w,h,t)=>render.scene(c,w,h,this.tank.style,t,[this.data.user.fish],this.tank.decor,false,this.tank));
  },
  stopView(){if(this.running){this.running.stop();this.running=null}},

  // Life support: like v12, missing devices go through the studio preview (from the bag if owned).
  buyGear(e){
    const id=e.currentTarget.dataset.id,bag=(this.data.user.bag||{})[id]>0;
    getApp().globalData.pendingCart=[{id,source:bag?'bag':'buy'}];
    wx.switchTab({url:'/pages/shop/index'});
  },
  gearAll(){
    const bag=this.data.user.bag||{};
    getApp().globalData.pendingCart=this.data.summary.missing.map(m=>({id:m.id,source:bag[m.id]>0?'bag':'buy'}));
    wx.switchTab({url:'/pages/shop/index'});
  },

  // Background step sync when the tank opens (at most every 10 minutes), so nobody misses the Sunday 20:00 close.
  async autoSync(){
    const app=getApp(),now=Date.now();if(now-(app.globalData.lastAutoSync||0)<600000)return;
    app.globalData.lastAutoSync=now;
    try{const d=await api.syncSteps({silent:true});this.apply(d.user,d.summary);
      const g=d.gain;if(g.coins||g.distance)wx.showToast({icon:'none',title:`已同步步数：+${g.coins} 金币 · 游了 ${R.fmtDistance(g.distance)}`})}
    catch(e){if(!e.silent)console.warn('[auto sync]',e)}
  },
  // Once per settled week: tell the player how they placed and what they won.
  async checkReward(){
    const week=R.closedWeek(Date.now());if(wx.getStorageSync('rewardSeen')===week)return;
    try{
      const d=await api.call('lastWeek');if(!d.settled)return;
      wx.setStorageSync('rewardSeen',week);if(!d.mine)return;
      const m=d.mine,parts=[`第 ${m.rank} 名，游了 ${R.fmtDistance(m.distance)}`];
      if(m.coins)parts.push(`获得 ${m.coins} 金币`);if(m.title)parts.push(`拿下「${m.title}」`);if(m.tank)parts.push(`赢得限定鱼缸「${m.tank.name}」，已经换上，附送的装饰在背包里`);
      if(m.fish)parts.push(`赢得${m.fish.tier.cn}「${m.fish.name}」，已加入鱼库，可在鱼缸页切换展示`);
      await wx.showModal({title:m.title?'周冠军！':'本周 PK 结果',content:parts.join('，')+'。',showCancel:false,confirmText:'好的'});
      if(m.tank||m.fish){const r=await api.refresh();this.apply(r.user,r.summary)}
    }catch(e){console.warn('[reward]',e)}
  },
  async sync(){
    if(this.data.syncing||this.data.fishSwitching)return;api.askRemind();this.setData({syncing:true});
    try{
      const d=await api.syncSteps();this.apply(d.user,d.summary);
      const g=d.gain;
      wx.showToast({icon:'none',title:g.coins||g.distance?`+${g.coins} 金币 · 游了 ${R.fmtDistance(g.distance)}`:(d.lifeOK?'步数已是最新':'设备不齐，雷龙没有游动')});
    }catch(e){api.toastError(e)}
    finally{this.setData({syncing:false})}
  },

  // ---- decor editing (positions are local until saved) ----
  pickDecor(e){
    const i=Number(e.currentTarget.dataset.i),d=this.tank.decor[i];if(!d)return;
    const editing=this.data.editing===i?-1:i;this.tank.editing=editing;
    const m=render.maxSize(d,this.tank.style);if(d.size>m)d.size=m;
    this.setData({editing,editSize:d.size,editMax:m,editDepth:d.y,editDraggable:canDrag(d.id)});
  },
  touchTank(e){
    const i=this.data.editing,d=this.tank.decor[i];if(i<0||!d||!canDrag(d.id))return;
    const p=e.touches[0],w=this.view.w,h=this.view.h,square=this.tank.style===2;
    d.x=D.clamp((p.x/w-(square?.1398:.045))/(square?.6004:.79),.09,.91);
    d.y=D.clamp(((p.y/h-.22)/.65-.76)*2+.58,.58,.94);
    if(!this.data.dirty||Math.abs(this.data.editDepth-d.y)>.01)this.setData({dirty:true,editDepth:d.y});
  },
  sizeChange(e){const d=this.tank.decor[this.data.editing];if(d){d.size=Math.min(e.detail.value,render.maxSize(d,this.tank.style));this.setData({dirty:true,editSize:d.size})}},
  depthChange(e){const d=this.tank.decor[this.data.editing];if(d){d.y=e.detail.value;const m=render.maxSize(d,this.tank.style);if(d.size>m)d.size=m;this.setData({dirty:true,editDepth:d.y,editSize:d.size,editMax:m})}},
  async saveLayout(){
    try{const d=await api.call('layout',{decor:this.tank.decor});this.tank.editing=-1;this.setData({editing:-1});this.apply(d.user);wx.showToast({title:'布局已保存',icon:'success'})}
    catch(e){api.toastError(e)}
  },
  // Backpack: install from the bag / take out of the tank with one tap.
  async installItem(e){
    const id=e.currentTarget.dataset.id;
    try{const d=await api.call('install',{id});this.apply(d.user,d.summary)}catch(err){api.toastError(err)}
  },
  async uninstall(e){
    const i=Number(e.currentTarget.dataset.i);
    try{const d=await api.call('remove',{index:i});this.tank.editing=-1;this.setData({editing:-1});this.apply(d.user,d.summary)}catch(err){api.toastError(err)}
  },
  async removeDecor(){
    const i=this.data.editing;if(i<0)return;
    try{const d=await api.call('remove',{index:i});this.tank.editing=-1;this.setData({editing:-1});this.apply(d.user,d.summary)}catch(e){api.toastError(e)}
  },
  async useTank(e){
    const style=Number(e.currentTarget.dataset.s);if(style===this.tank.style)return;
    try{const d=await api.call('useTank',{style});this.apply(d.user)}catch(err){api.toastError(err)}
  },
  async useFish(e){
    const id=Number(e.currentTarget.dataset.id);
    if(this.data.fishSwitching||this.data.syncing||id===this.data.user.fish.id)return;
    if(this.data.dirty)return wx.showToast({title:'请先保存鱼缸布局',icon:'none'});
    this.setData({fishSwitching:true});
    try{
      await this.autoSyncTask;
      const d=await api.call('useFish',{id});
      this.apply(d.user,d.summary);
      await this.startView();
      wx.showToast({title:'已切换雷龙',icon:'success'});
    }catch(err){api.toastError(err)}finally{this.setData({fishSwitching:false})}
  },
  async rename(){
    const m=await wx.showModal({title:'给雷龙取名',editable:true,placeholderText:'最多 18 个字'});
    if(!m.confirm)return;
    try{const d=await api.call('rename',{name:m.content||''});this.apply(d.user)}catch(e){api.toastError(e)}
  },
  retry(){this.setData({loading:true});this.onShow()},
  goShop(){wx.switchTab({url:'/pages/shop/index'})},
});
