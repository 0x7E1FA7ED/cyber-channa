// Canvas 2D helpers for mini program pages: node lookup, DPR, offscreen canvases, a 30fps loop.
const render=require('./render.js');
let ready=false;
function ensurePlatform(){
  if(ready)return;ready=true;
  render.setPlatform({makeCanvas:(w,h)=>wx.createOffscreenCanvas({type:'2d',width:Math.max(1,w|0),height:Math.max(1,h|0)})});
}
function dpr(){const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();return Math.min(2,info.pixelRatio||1)}

function initCanvas(page,selector){
  ensurePlatform();
  return new Promise((ok,no)=>wx.createSelectorQuery().in(page).select(selector).fields({node:true,size:true}).exec(res=>{
    const r=res&&res[0];if(!r||!r.node)return no(new Error('canvas not found: '+selector));
    const k=dpr(),canvas=r.node;canvas.width=Math.round(r.width*k);canvas.height=Math.round(r.height*k);
    ok({canvas,ctx:canvas.getContext('2d'),w:r.width,h:r.height,k,fish:[],turn:[]});
  }));
}
function initCanvasAll(page,selector){
  ensurePlatform();
  return new Promise(ok=>wx.createSelectorQuery().in(page).selectAll(selector).fields({node:true,size:true,dataset:true}).exec(res=>{
    const k=dpr();
    ok((res&&res[0]||[]).filter(r=>r.node).map(r=>{const canvas=r.node;canvas.width=Math.round(r.width*k);canvas.height=Math.round(r.height*k);return {canvas,ctx:canvas.getContext('2d'),w:r.width,h:r.height,k,dataset:r.dataset}}));
  }));
}

// draw(ctx,w,h,t) is called at most every 33 ms while running.
function loop(view,draw){
  let running=true,last=0,id=0;
  const tick=ms=>{
    if(!running)return;
    if(ms-last>=33){last=ms;view.ctx.setTransform(view.k,0,0,view.k,0,0);render.setFishImages(view.fish,view.turn);draw(view.ctx,view.w,view.h,ms/1000)}
    id=view.canvas.requestAnimationFrame(tick);
  };
  id=view.canvas.requestAnimationFrame(tick);
  return {stop(){running=false;view.canvas.cancelAnimationFrame(id)}};
}
module.exports={initCanvas,initCanvasAll,loop,render};
