const api=require('../../core/api.js');
const D=require('../../core/data.js');
const R=require('../../core/rules.js');
const assets=require('../../core/assets.js');
const {initCanvasAll,render}=require('../../core/view.js');
const name=s=>D.species[s]?D.species[s][0]:'';
const label=r=>r.fishName?r.fishName+' · '+name(r.s):name(r.s);
const tk=s=>D.species[s]?D.tier(s).key:'common';

Page({
  data:{tab:'day',list:[],me:null,last:null,loading:false},
  onShow(){this.load()},
  onPullDownRefresh(){this.load().then(()=>wx.stopPullDownRefresh())},
  pick(e){this.setData({tab:e.currentTarget.dataset.tab,list:[],me:null},()=>this.load())},
  async load(){
    this.setData({loading:true});
    try{
      if(this.data.tab==='day'){
        const d=await api.call('dailyRank');
        this.setData({list:d.list.map((r,i)=>({...r,tierKey:tk(r.s),rank:i+1,fish:label(r),value:r.steps+' 步'})),me:{rank:d.me.rank,value:d.me.steps+' 步'}});
      }else if(this.data.tab==='week'){
        const d=await api.call('weeklyRank');
        this.setData({list:d.list.map((r,i)=>({...r,tierKey:tk(r.s),rank:i+1,fish:label(r),value:R.fmtDistance(r.distance)})),me:{rank:d.me.rank,value:R.fmtDistance(d.me.distance)}});
      }else{
        const d=await api.call('lastWeek');
        this.setData({last:d,list:d.podium.map(r=>({...r,tierKey:tk(r.s),fish:label(r),value:R.fmtDistance(r.distance)}))});
      }
      wx.nextTick(()=>this.drawSnapshots());
    }catch(e){api.toastError(e)}
    finally{this.setData({loading:false})}
  },

  // Static snapshot of each player's tank: draw the tank first, then again once the fish art arrives.
  async drawSnapshots(){
    const token=this.snapToken=(this.snapToken||0)+1,list=this.data.list;
    const views=await initCanvasAll(this,'.snap');
    for(const v of views){
      if(token!==this.snapToken)return;
      const row=list[Number(v.dataset.idx)];if(!row||!row.tank)continue;
      const fishS=row.fishS,fishes=fishS==null?[]:[{s:fishS,id:row.rank||1}];
      const draw=(img)=>{v.ctx.setTransform(v.k,0,0,v.k,0,0);render.setFishImages(img||[],[]);render.scene(v.ctx,v.w,v.h,row.tank.style,0,img?fishes:[],row.tank.decor||[])};
      draw(null);
      if(fishS!=null)assets.stillImage(v.canvas,fishS).then(img=>{if(token===this.snapToken)draw(img)},e=>console.warn('[snapshot art]',e));
      await new Promise(r=>setTimeout(r,0)); // keep the page responsive while drawing many tanks
    }
  },
});
