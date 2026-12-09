// v12-style aquascape studio: try items on in a live preview, adjust them, then check out once.
// The cart is local until checkout; nothing is charged or saved before that.
const api=require('../../core/api.js');
const {initCanvas,initCanvasAll,loop,render}=require('../../core/view.js');
const assets=require('../../core/assets.js');
const D=require('../../core/data.js');
const R=require('../../core/rules.js');

const cats=[['gear','设备'],['led','灯光'],['sand','底床'],['wood','沉木'],['rock','岩石'],['plant','水草'],['cave','躲避屋'],['bag','背包']];
const required=new Set(D.requirements.map(r=>r[2]).concat(['gear-2']));
const itemOf=id=>D.items.find(q=>q.id===id)||{name:id,price:0};
const canDrag=id=>D.groundDecor(id)&&!D.mounted(id);

Page({
  data:{cats:cats.map(([id,name])=>({id,name})),cat:'gear',list:[],coins:0,canvasH:230,
    cartView:[],sel:-1,selName:'',selDrag:false,selSize:1,selMax:3.2,selDepth:.88,total:0,afterCoins:0,busy:false},
  cart:[],

  onLoad(){this.cart=[];const w=(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).windowWidth;this.setData({canvasH:Math.round(w*.5)})},
  async onShow(){
    try{
      const d=await api.refresh();this.user=d.user;
      const g=getApp().globalData;
      if(g.pendingCart){(g.pendingCart||[]).forEach(p=>this.add(p.id,p.source,true));g.pendingCart=null;this.setData({cat:'gear'})}
      this.refreshList();this.refreshCart();
      await this.startView();
    }catch(e){api.toastError(e)}
  },
  onHide(){this.stopView()},
  onUnload(){this.stopView()},

  // ---- preview ----
  async startView(){
    if(!this.view)this.view=await initCanvas(this,'#studio');
    const f=this.user.fish;
    if(f&&this.view.s!==f.s){try{Object.assign(this.view,await assets.fishImages(this.view.canvas,f.s),{s:f.s})}catch(e){console.warn(e)}}
    this.stopView();
    this.running=loop(this.view,(c,w,h,t)=>{
      const p=this.previewState();
      render.scene(c,w,h,this.user.tank.style,t,f&&f.confirmed?[f]:[],p.decor,false,p);
    });
  },
  stopView(){if(this.running){this.running.stop();this.running=null}},
  previewState(){
    if(!this.preview){
      const r=R.applyCart(this.user.tank.decor,this.cart),sel=this.cart[this.data.sel];
      const k=sel?r.kept.indexOf(sel):-1;
      this.preview={decor:r.decor,editing:k<0?-1:r.decor.length-r.kept.length+k,replaced:r.replaced,kept:r.kept};
    }
    return this.preview;
  },
  touchStudio(e){
    const d=this.cart[this.data.sel];if(!d||!canDrag(d.id))return;
    const p=e.touches[0],w=this.view.w,h=this.view.h,square=this.user.tank.style===2;
    d.x=D.clamp((p.x/w-(square?.1398:.045))/(square?.6004:.79),.09,.91);
    d.y=D.clamp(((p.y/h-.22)/.65-.76)*2+.58,.58,.94);
    this.preview=null;
    if(Math.abs(this.data.selDepth-d.y)>.01)this.setData({selDepth:d.y});
  },

  // ---- cart ----
  add(id,source='buy',quiet=false){
    if(!D.items.some(q=>q.id===id))return;
    const k=R.slotKey(id),old=k?this.cart.findIndex(d=>R.slotKey(d.id)===k):-1;
    if(source==='bag'){
      const used=this.cart.filter((d,i)=>d.id===id&&d.source==='bag'&&i!==old).length;
      if(used>=((this.user.bag||{})[id]||0)){if(!quiet)wx.showToast({title:'背包数量不足',icon:'none'});return}
    }
    const base=this.user.tank.decor.length+this.cart.length;
    const d={...D.decorObject(id,base),source};
    let sel;
    if(old>=0){this.cart[old]=d;sel=old}else{this.cart.push(d);sel=this.cart.length-1}
    this.setData({sel});this.preview=null;
    if(!quiet){this.refreshCart();this.refreshList()}
  },
  tryOn(e){this.add(e.currentTarget.dataset.id,e.currentTarget.dataset.source||'buy')},
  select(e){const i=Number(e.currentTarget.dataset.i);this.setData({sel:this.data.sel===i?-1:i});this.preview=null;this.refreshCart()},
  removeSel(){
    const i=this.data.sel;if(i<0)return;
    this.cart.splice(i,1);this.setData({sel:Math.min(i,this.cart.length-1)});this.preview=null;this.refreshCart();this.refreshList();
  },
  clearCart(){this.cart=[];this.setData({sel:-1});this.preview=null;this.refreshCart();this.refreshList()},
  sizeChange(e){const d=this.cart[this.data.sel];if(d){const m=render.maxSize(d,this.user.tank.style);d.size=Math.min(e.detail.value,m);this.preview=null;if(e.detail.value>m)this.setData({selSize:d.size})}},
  depthChange(e){const d=this.cart[this.data.sel];if(d){d.y=e.detail.value;const m=render.maxSize(d,this.user.tank.style);if(d.size>m)d.size=m;this.preview=null;this.setData({selDepth:d.y,selSize:d.size,selMax:m})}},

  refreshCart(){
    const p=this.previewState(),total=R.cartCost(p.kept),sel=this.cart[this.data.sel];
    const kept=new Set(p.kept);
    this.setData({
      cartView:this.cart.map((d,i)=>({i,id:d.id,name:itemOf(d.id).name,price:d.source==='bag'?0:itemOf(d.id).price,bag:d.source==='bag',dropped:!kept.has(d)})),
      total,afterCoins:this.user.coins-total,coins:this.user.coins,
      selName:sel?itemOf(sel.id).name:'',selDrag:!!sel&&canDrag(sel.id),selSize:sel?sel.size:1,selMax:sel?render.maxSize(sel,this.user.tank.style):3.2,selDepth:sel?sel.y:.88,
      lifeAfter:D.lifeOK(p.decor),count:p.decor.length,
    });
  },

  // ---- catalogue ----
  pickCat(e){this.setData({cat:e.currentTarget.dataset.id},()=>this.refreshList())},
  refreshList(){
    const u=this.user;if(!u)return;
    const installed=new Set(u.tank.decor.map(d=>d.id)),inCart=new Set(this.cart.map(d=>d.id));
    let list;
    if(this.data.cat==='bag'){
      list=Object.entries(u.bag||{}).filter(([,n])=>n>0).map(([id,n])=>{const it=itemOf(id);return {id,name:it.name,desc:'背包 × '+n,price:0,source:'bag',required:required.has(id),installed:installed.has(id),inCart:inCart.has(id)}});
    }else{
      list=D.items.filter(it=>it.base===this.data.cat).map(it=>({id:it.id,name:it.name,price:it.price,desc:it.desc,source:'buy',
        required:required.has(it.id),installed:installed.has(it.id),inCart:inCart.has(it.id)}));
    }
    this.setData({list,coins:u.coins},()=>this.drawThumbs());
  },
  async drawThumbs(){
    const views=await initCanvasAll(this,'.thumb');
    for(const v of views){v.ctx.setTransform(v.k,0,0,v.k,0,0);render.pixelItem(v.ctx,v.w,v.h,v.dataset.id,this.user.tank.style||0)}
  },

  async checkout(){
    if(!this.cart.length||this.data.busy)return;
    if(this.data.afterCoins<0)return wx.showToast({title:'金币不足，试装仍然保留',icon:'none'});
    this.setData({busy:true});
    try{
      const d=await api.call('checkout',{cart:this.cart.map(({id,source,x,y,size})=>({id,source,x,y,size}))});
      this.user=d.user;getApp().globalData.user=d.user;getApp().globalData.summary=d.summary;
      this.cart=[];this.setData({sel:-1});this.preview=null;this.refreshCart();this.refreshList();
      wx.showToast({title:d.spent?`已结算 -${d.spent} 金币`:'已放入鱼缸',icon:'none'});
    }catch(e){api.toastError(e)}
    finally{this.setData({busy:false})}
  },
});
