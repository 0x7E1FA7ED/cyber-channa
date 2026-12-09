const api=require('../../core/api.js');
const {initCanvas,loop,render}=require('../../core/view.js');
const assets=require('../../core/assets.js');
const D=require('../../core/data.js');

Page({
  data:{reserve:0,rerollsLeft:0,tierOdds:D.tierOdds(),revealKey:0,tierEn:'',odds:'',sizeCls:'',bodyCm:0,step:'name',nickname:'',busy:false,fish:null,speciesName:'',tierKey:'',tierCn:'',stars:'',coins:0,cost:50,artError:''},

  onShow(){
    const g=getApp().globalData,u=g.user;
    if(g.rules)this.setData({cost:g.rules.rerollCost});
    if(u)this.setData({coins:u.coins,reserve:u.reserve||0,rerollsLeft:u.rerollsLeft||0});
    if(u&&u.nickname)this.setData({nickname:u.nickname,step:'adopt'});
    if(u&&u.fish)this.reveal(u.fish);
  },
  onUnload(){if(this.running)this.running.stop()},

  onName(e){this.setData({nickname:e.detail.value})},
  async saveName(){
    const nickname=(this.data.nickname||'').trim();if(!nickname)return wx.showToast({title:'请先填写昵称',icon:'none'});
    this.setData({busy:true});
    try{const d=await api.call('setProfile',{nickname});getApp().globalData.user=d.user;this.setData({step:'adopt'})}
    catch(e){api.toastError(e)}finally{this.setData({busy:false})}
  },

  async adopt(){
    this.setData({busy:true});
    try{const d=await api.call('adopt');this.keep(d.user);await this.reveal(d.user.fish)}
    catch(e){api.toastError(e)}finally{this.setData({busy:false})}
  },
  keep(user){getApp().globalData.user=user;this.setData({coins:user.coins,reserve:user.reserve||0,rerollsLeft:user.rerollsLeft||0})},

  async reroll(){
    const m=await wx.showModal({title:'重抽雷龙',content:`花费 ${this.data.cost} 金币重新抽一条，当前这条会放生。`});
    if(!m.confirm)return;
    this.setData({busy:true});
    try{const d=await api.call('reroll');this.keep(d.user);await this.reveal(d.user.fish)}
    catch(e){api.toastError(e)}finally{this.setData({busy:false})}
  },
  async confirm(){
    this.setData({busy:true});
    try{const d=await api.call('confirmAdopt');this.keep(d.user);this.enter()}
    catch(e){api.toastError(e)}finally{this.setData({busy:false})}
  },

  async reveal(fish){
    const t=D.tier(fish.s);
    this.setData({step:fish.confirmed?'done':'pending',artError:'',fish,tierEn:t.en,odds:D.oddsPct(fish.s),sizeCls:D.species[fish.s][2],bodyCm:D.species[fish.s][3],revealKey:this.data.revealKey+1,speciesName:D.species[fish.s][0],latin:D.species[fish.s][1],tierKey:t.key,tierCn:t.cn,stars:D.stars(fish.s)});
    await new Promise(r=>wx.nextTick(r));
    try{
      if(!this.view)this.view=await initCanvas(this,'#portrait');
      const view=this.view;
      if(view.s!==fish.s){view.fish=[];view.turn=[];Object.assign(view,await assets.fishImages(view.canvas,fish.s),{s:fish.s})}
      if(this.running)this.running.stop();
      this.running=loop(view,(c,w,h,t)=>render.portrait(c,w,h,fish.s,t));
    }catch(e){console.error('[fish art]',e);this.setData({artError:'鱼的图片加载失败：'+((e&&(e.errMsg||e.message))||e)})}
  },

  enter(){wx.switchTab({url:'/pages/tank/index'})},
});
