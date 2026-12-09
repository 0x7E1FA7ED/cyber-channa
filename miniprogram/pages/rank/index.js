const api=require('../../core/api.js');
const D=require('../../core/data.js');
const name=s=>D.species[s]?D.species[s][0]:'';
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
        this.setData({list:d.list.map((r,i)=>({...r,tierKey:tk(r.s),rank:i+1,fish:name(r.s),value:r.steps+' 步'})),me:{rank:d.me.rank,value:d.me.steps+' 步'}});
      }else if(this.data.tab==='week'){
        const d=await api.call('weeklyRank');
        this.setData({list:d.list.map((r,i)=>({...r,tierKey:tk(r.s),rank:i+1,fish:(r.fishName||name(r.s)),value:(r.distance/1000).toFixed(2)+' km'})),me:{rank:d.me.rank,value:(d.me.distance/1000).toFixed(2)+' km'}});
      }else{
        const d=await api.call('lastWeek');
        this.setData({last:d,list:d.podium.map(r=>({...r,tierKey:tk(r.s),fish:(r.fishName||name(r.s)),value:(r.distance/1000).toFixed(2)+' km'}))});
      }
    }catch(e){api.toastError(e)}
    finally{this.setData({loading:false})}
  },
});
