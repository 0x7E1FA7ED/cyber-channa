const api=require('../../core/api.js');
const D=require('../../core/data.js');
const R=require('../../core/rules.js');
const assets=require('../../core/assets.js');
const {initCanvas,initCanvasAll,render}=require('../../core/view.js');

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
const tk=s=>D.species[s]?D.tier(s).key:'common';

const PRIZE_DECOR=[{id:'gear-8',x:.86,y:.61,size:.8},{id:'gear-10',x:.72,y:.61,size:.8},{id:'gear-3',x:.94,y:.61,size:.8},{id:'led-3',x:.5,y:.88,size:1},{id:'sand-0',x:.5,y:.88,size:1},
  {id:'wood-4',x:.26,y:.82,size:1.5},{id:'rock-4',x:.7,y:.86,size:1.2},{id:'plant-4',x:.4,y:.9,size:.9},{id:'plant-2',x:.58,y:.9,size:.8}];

Page({
  data:{tab:'day',list:[],me:null,last:null,prize:null,loading:false},
  onShow(){this.load()},
  onPullDownRefresh(){this.load().then(()=>wx.stopPullDownRefresh())},
  pick(e){this.setData({tab:e.currentTarget.dataset.tab,list:[],me:null,prize:null},()=>this.load())},
  async load(){
    this.setData({loading:true});
    try{
      if(this.data.tab==='day'){
        const d=await api.call('dailyRank');
        this.setData({list:withSnaps(d.list.map((r,i)=>({...r,tierKey:tk(r.s),rank:i+1,fish:label(r),value:r.steps+' 步'}))),me:{rank:d.me.rank,value:d.me.steps+' 步'}});
      }else if(this.data.tab==='week'){
        const d=await api.call('weeklyRank');
        this.setData({list:withSnaps(d.list.map((r,i)=>({...r,tierKey:tk(r.s),rank:i+1,fish:label(r),value:R.fmtDistance(r.distance)}))),me:{rank:d.me.rank,value:R.fmtDistance(d.me.distance)},prize:d.tankReward||null});
      }else{
        const d=await api.call('lastWeek');
        this.setData({last:d,prize:d.tankReward||null,list:withSnaps(d.podium.map(r=>({...r,tierKey:tk(r.s),fish:label(r),value:R.fmtDistance(r.distance)})))});
      }
      wx.nextTick(()=>{this.drawSnapshots();this.drawPrize()});
    }catch(e){api.toastError(e)}
    finally{this.setData({loading:false})}
  },

  // The reward tank, lit and dressed with a sample layout so its look comes across.
  async drawPrize(){
    const p=this.data.prize;if(!p)return;
    try{
      const v=await initCanvas(this,'#prize');v.ctx.setTransform(v.k,0,0,v.k,0,0);render.setFishImages([],[]);
      render.scene(v.ctx,v.w,v.h,p.style,2.4,[],PRIZE_DECOR);
    }catch(e){console.warn('[prize]',e)}
  },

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
