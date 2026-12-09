const api=require('../../core/api.js');
const {initCanvasAll,render}=require('../../core/view.js');
const D=require('../../core/data.js');

const cats=[['gear','设备'],['led','灯光'],['sand','底床'],['wood','沉木'],['rock','岩石'],['plant','水草'],['cave','躲避屋']];
const required=new Set(D.requirements.map(r=>r[2]).concat(['gear-2']));

Page({
  data:{cats:cats.map(([id,name])=>({id,name})),cat:'gear',list:[],bag:[],coins:0},
  async onShow(){
    try{const d=await api.refresh();this.apply(d.user)}catch(e){api.toastError(e)}
  },
  apply(user){
    getApp().globalData.user=user;
    const installed=new Set(user.tank.decor.map(d=>d.id));
    const list=D.items.filter(it=>it.base===this.data.cat).map(it=>({id:it.id,name:it.name,price:it.price,desc:it.desc,
      required:required.has(it.id),installed:installed.has(it.id),afford:user.coins>=it.price}));
    const bag=Object.entries(user.bag||{}).filter(([,n])=>n>0).map(([id,n])=>({id,n,name:(D.items.find(q=>q.id===id)||{}).name||id}));
    this.style=user.tank.style;
    this.setData({list,bag,coins:user.coins},()=>this.drawThumbs());
  },
  async drawThumbs(){
    const views=await initCanvasAll(this,'.thumb');
    for(const v of views){v.ctx.setTransform(v.k,0,0,v.k,0,0);render.pixelItem(v.ctx,v.w,v.h,v.dataset.id,this.style||0)}
  },
  pickCat(e){this.setData({cat:e.currentTarget.dataset.id},()=>this.apply(getApp().globalData.user))},
  async buy(e){
    const id=e.currentTarget.dataset.id,it=D.items.find(q=>q.id===id);
    const m=await wx.showModal({title:'购买 '+it.name,content:`花费 ${it.price} 金币，直接放进鱼缸。灯光、底床和必要设备每缸只能装一件，旧的会收回背包。`});
    if(!m.confirm)return;
    try{const d=await api.call('buy',{id});this.apply(d.user);wx.showToast({title:'已放入鱼缸',icon:'success'})}catch(err){api.toastError(err)}
  },
  async install(e){
    try{const d=await api.call('install',{id:e.currentTarget.dataset.id});this.apply(d.user);wx.showToast({title:'已放入鱼缸',icon:'success'})}catch(err){api.toastError(err)}
  },
});
