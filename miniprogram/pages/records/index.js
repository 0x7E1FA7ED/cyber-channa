// Steps records: one week at a time, daily step bars and what each day gave the fish.
const api=require('../../core/api.js');
const R=require('../../core/rules.js');
const fmt=n=>String(Math.round(n||0)).replace(/\B(?=(\d{3})+(?!\d))/g,',');

Page({
  data:{r:null,bars:[],loading:true,syncing:false,diffText:'',diffUp:true,sel:-1,detail:null},
  week:null,
  onShow(){this.load(this.week)},
  onPullDownRefresh(){this.load(this.week).then(()=>wx.stopPullDownRefresh())},

  async load(week){
    this.setData({loading:true});
    try{
      const r=await api.call('records',week?{week}:{});
      this.week=r.current?null:r.week;
      // Bars scale to the larger of the best day and the daily goal, so the goal line always fits.
      const top=Math.max(r.goal,...r.days.map(d=>d.steps))*1.1;
      const bars=r.days.map((d,i)=>({...d,i,h:Math.round(d.steps/top*100),label:d.steps?fmt(d.steps):'',hit:d.steps>=r.goal,
        distText:R.fmtDistance(d.distance),stepsText:fmt(d.steps),coinsText:fmt(d.coins)}));
      const diff=r.avg-r.prevAvg;
      const sel=r.current?bars.findIndex(b=>b.today):bars.reduce((best,b)=>b.steps>(bars[best]||{steps:-1}).steps?b.i:best,0);
      this.setData({r:{...r,avgText:fmt(r.avg),totalSteps:fmt(r.total.steps),totalDist:R.fmtDistance(r.total.distance),totalCoins:fmt(r.total.coins),
          targetText:R.fmtDistance(r.target.meters),goalText:fmt(r.goal)},
        bars,goalPct:Math.round(r.goal/top*100),diffUp:diff>=0,diffText:(diff>=0?'+':'−')+fmt(Math.abs(diff)),sel,detail:bars[sel]||null});
    }catch(e){api.toastError(e)}
    finally{this.setData({loading:false})}
  },
  // Week paging: show a loader so the tap is visibly acknowledged while the cloud call runs.
  async go(week){
    if(this.paging||!week)return;this.paging=true;wx.showLoading({title:'加载中'});
    try{await this.load(week)}finally{this.paging=false;wx.hideLoading()}
  },
  prev(){if(this.data.r&&this.data.r.prevWeek)this.go(this.data.r.prevWeek)},
  next(){if(this.data.r&&this.data.r.nextWeek)this.go(this.data.r.nextWeek)},
  pick(e){const i=Number(e.currentTarget.dataset.i);this.setData({sel:i,detail:this.data.bars[i]})},
  async sync(){
    if(this.data.syncing)return;this.setData({syncing:true});
    try{const d=await api.syncSteps();getApp().globalData.user=d.user;getApp().globalData.summary=d.summary;await this.load(null)}
    catch(e){api.toastError(e)}finally{this.setData({syncing:false})}
  },
});
