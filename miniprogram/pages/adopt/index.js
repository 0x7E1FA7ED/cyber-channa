const api=require('../../core/api.js');
const {initCanvas,loop,render}=require('../../core/view.js');
const assets=require('../../core/assets.js');
const D=require('../../core/data.js');

Page({
  data:{step:'name',nickname:'',busy:false,fish:null,speciesName:'',tierKey:'',tierCn:'',stars:''},

  onShow(){
    const u=getApp().globalData.user;
    if(u&&u.nickname)this.setData({nickname:u.nickname,step:u.fish?'done':'adopt'});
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
    try{const d=await api.call('adopt');getApp().globalData.user=d.user;await this.reveal(d.user.fish)}
    catch(e){api.toastError(e)}finally{this.setData({busy:false})}
  },

  async reveal(fish){
    const t=D.tier(fish.s);
    this.setData({step:'done',fish,speciesName:D.species[fish.s][0],latin:D.species[fish.s][1],tierKey:t.key,tierCn:t.cn,stars:D.stars(fish.s)});
    await new Promise(r=>wx.nextTick(r));
    try{
      const view=await initCanvas(this,'#portrait');
      Object.assign(view,await assets.fishImages(view.canvas,fish.s));
      if(this.running)this.running.stop();
      this.running=loop(view,(c,w,h,t)=>render.portrait(c,w,h,fish.s,t));
    }catch(e){console.warn(e)}
  },

  enter(){wx.switchTab({url:'/pages/tank/index'})},
});
