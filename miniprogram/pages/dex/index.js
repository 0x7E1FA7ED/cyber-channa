const D=require('../../core/data.js');
const assets=require('../../core/assets.js');
const order={legend:0,epic:1,rare:2,common:3};

Page({
  data:{art:{},artFailed:false,cards:[],tiers:D.tierOdds(),filter:'all',owned:0,total:D.species.length},
  onShow(){
    const u=getApp().globalData.user,mine=u&&u.fish&&u.fish.confirmed?u.fish.s:-1;
    this.all=D.species.map((a,i)=>{const t=D.tier(i);return {i,name:a[0],latin:a[1],size:a[2],cm:a[3],c1:a[4],c2:a[5],c3:a[6],
      tierKey:t.key,tierCn:t.cn,tierEn:t.en,stars:D.stars(i),odds:D.oddsPct(i),mine:i===mine}})
      .sort((x,y)=>order[x.tierKey]-order[y.tierKey]||D.odds[x.i]-D.odds[y.i]);
    this.setData({owned:mine>=0?1:0});this.apply();
    if(!this.loading){
      this.loading=true;
      assets.fishFiles(D.species.map((_,i)=>i),(s,p)=>this.setData({['art.'+s]:p}))
        .catch(e=>{console.error('[dex art]',e);this.setData({artFailed:true})})
        .then(()=>{this.loading=false});
    }
  },
  pick(e){this.setData({filter:e.currentTarget.dataset.k},()=>this.apply())},
  apply(){const f=this.data.filter;this.setData({cards:this.all.filter(c=>f==='all'||c.tierKey===f)})},
});
