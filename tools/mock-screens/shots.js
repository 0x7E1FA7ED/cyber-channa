// Renders mini program pages with mock accounts (seed.js) into PNG screenshots for the README.
// Needs node-canvas and Playwright:  NODE_PATH=<dir with canvas> node tools/mock-screens/shots.js
// Page logic runs for real (page JS + cloud function handler on an in-memory DB); only wx/canvas are stubbed.
const fs=require('fs'),path=require('path'),Module=require('module');
const {createCanvas,loadImage}=require('canvas');
const {chromium}=require('playwright');
const {seed,NOW}=require('./seed.js');
const {handle}=require('../../cloudfunctions/api/handler.js');
const wxml=require('./wxml.js');
const ROOT=path.resolve(__dirname,'../..'),MP=ROOT+'/miniprogram',OUT=ROOT+'/docs/screenshots';
const FISH_PNG=process.env.FISH_PNG||'/tmp/cc/png'; // fish-NN.png / turn-NN.png converted from cloudfunctions/assets/fish/*.webp
const W=390;

const render=require(MP+'/core/render.js');render.setPlatform({makeCanvas:(w,h)=>createCanvas(w,h)});
const fishArt={};
async function art(s){if(!fishArt[s]){fishArt[s]={f:await loadImage(`${FISH_PNG}/fish-${String(s).padStart(2,'0')}.png`),t:await loadImage(`${FISH_PNG}/turn-${String(s).padStart(2,'0')}.png`)}}return fishArt[s]}
async function tankPng(w,h,style,decor,fishS,t=3){
  const cv=createCanvas(w*2,h*2),c=cv.getContext('2d');c.scale(2,2);const f=[],tu=[];
  if(fishS!=null){const a=await art(fishS);f[fishS]=a.f;tu[fishS]=a.t}
  render.setFishImages(f,tu);render.scene(c,w,h,style,t,fishS!=null?[{s:fishS,id:1}]:[],decor||[]);
  return 'data:image/png;base64,'+cv.toBuffer('image/png').toString('base64');
}

let repo,app;
const apiMock={
  async call(action,data={}){return handle(repo,'me',{action,...data},NOW)},
  async refresh(){const d=await handle(repo,'me',{action:'login'},NOW);app.globalData.user=d.user;app.globalData.summary=d.summary;return d},
  toastError(e){console.warn('[toast]',e&&e.message)},async syncSteps(){throw Object.assign(new Error('skip'),{silent:true})},async askRemind(){return false},
};
const fakeCanvas={width:0,height:0,requestAnimationFrame(){},cancelAnimationFrame(){},getContext:()=>new Proxy({},{get:()=>()=>{}}),createImage:()=>({})};
const viewMock={render,initCanvas:async()=>({canvas:fakeCanvas,ctx:fakeCanvas.getContext(),w:W,h:240,k:2,fish:[],turn:[]}),initCanvasAll:async()=>[],loop:()=>({stop(){}})};
const assetsMock={fishImages:async()=>({fish:[],turn:[]}),fishFiles:async()=>{},stillImage:async()=>[]};
const origLoad=Module._load;
Module._load=function(req,parent,...rest){
  if(parent&&parent.filename.startsWith(MP+'/pages/')){
    if(req.endsWith('core/api.js'))return apiMock;if(req.endsWith('core/view.js'))return viewMock;if(req.endsWith('core/assets.js'))return assetsMock;
  }
  return origLoad.call(this,req,parent,...rest);
};
global.wx={getWindowInfo:()=>({windowWidth:W,pixelRatio:2}),getSystemInfoSync:()=>({windowWidth:W,pixelRatio:2}),env:{USER_DATA_PATH:'/tmp'},
  getFileSystemManager:()=>({accessSync(){throw new Error('no')},saveFile(){}}),nextTick:f=>setTimeout(f,0),showToast(){},showLoading(){},hideLoading(){},
  navigateTo(){},switchTab(){},getSetting:o=>o.success({authSetting:{}}),getStorageSync:()=>'',setStorageSync(){},showModal:async()=>({confirm:false}),stopPullDownRefresh(){},canvasToTempFilePath(){},createSelectorQuery:()=>({in(){return this},select(){return this},selectAll(){return this},fields(){return this},exec(){}})};
global.getApp=()=>app;

function setPath(obj,p,v){const keys=p.replace(/\[(\d+)\]/g,'.$1').split('.');let o=obj;keys.slice(0,-1).forEach(k=>{if(o[k]==null)o[k]={};o=o[k]});o[keys[keys.length-1]]=v}
async function openPage(name,setup){
  let cfg;global.Page=c=>{cfg=c};const file=`${MP}/pages/${name}/index.js`;delete require.cache[file];require(file);
  const page=Object.create(cfg);page.data=JSON.parse(JSON.stringify(cfg.data));
  page.setData=(o,cb)=>{for(const [k,v] of Object.entries(o))setPath(page.data,k,v);if(cb)setTimeout(cb,0)};
  if(setup)setup(page);
  if(page.onLoad)await page.onLoad({});if(page.onShow)await page.onShow();
  await new Promise(r=>setTimeout(r,50));return page;
}

const rpx=t=>t.replace(/(-?[\d.]+)rpx/g,(_,n)=>`${(n*W/750).toFixed(2)}px`).replace(/\bpage\{/g,'body{');
const TABS=[['tank','鱼缸'],['shop','装饰'],['records','记录'],['dex','图鉴'],['rank','每周PK']];
function pageHtml(name,body){
  const title=JSON.parse(fs.readFileSync(`${MP}/pages/${name}/index.json`,'utf8')).navigationBarTitleText;
  const tabs=TABS.map(([k,t])=>`<div class="tb ${k===name?'on':''}"><img src="file://${MP}/images/tab/${k}${k===name?'-on':''}.png"><span>${t}</span></div>`).join('');
  return `<!doctype html><html><head><meta charset="utf8"><style>*{box-sizing:border-box}
${rpx(fs.readFileSync(MP+'/app.wxss','utf8'))}
${rpx(fs.readFileSync(`${MP}/pages/${name}/index.wxss`,'utf8'))}
body{margin:0;width:${W}px;padding:0 0 84px}button{font:inherit;color:inherit}.hscroll{white-space:nowrap;overflow:hidden}
.nav{height:88px;padding-top:44px;text-align:center;line-height:44px;font-weight:600;font-size:17px;background:#2d3052;color:#fff;position:relative}
.nav .cap{position:absolute;right:10px;top:50px;width:87px;height:32px;border-radius:16px;border:1px solid #ffffff40;background:#00000020}
.tabbar{position:fixed;left:0;right:0;bottom:0;height:84px;background:#1f2140;border-top:1px solid #000;display:flex;padding-bottom:30px}
.tb{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:10px;color:#a9a7d6}.tb img{width:24px;height:24px;image-rendering:pixelated}.tb.on{color:#7dffb4}
</style></head><body><div class="nav">${title}<div class="cap"></div></div>${body}<div class="tabbar">${tabs}</div></body></html>`;
}

async function main(){
  repo=await seed();app={globalData:{}};await apiMock.refresh();
  const browser=await chromium.launch();
  async function shot(name,file,page,canvas,{full=true,maxH=1700}={}){
    const html=pageHtml(name,wxml.render(fs.readFileSync(`${MP}/pages/${name}/index.wxml`,'utf8'),page.data,{canvas,src:s=>s.startsWith('/')?'file://'+MP+s:s}));
    fs.writeFileSync(`/tmp/mock-${file}.html`,html);
    const p=await browser.newPage({viewport:{width:W,height:844},deviceScaleFactor:2});await p.goto(`file:///tmp/mock-${file}.html`);await p.waitForTimeout(300);
    const h=full?Math.min(maxH,await p.evaluate(()=>document.body.scrollHeight)):844;await p.setViewportSize({width:W,height:Math.max(844,h)});
    await p.screenshot({path:`${OUT}/${file}.jpg`,type:'jpeg',quality:85});await p.close();console.log('wrote',file);
  }
  // Tank
  let pg=await openPage('tank');const me=pg.data.user;
  const tankImg=await tankPng(W,pg.data.canvasH,me.tank.style,me.tank.decor,me.fish.s);
  await shot('tank','mock-tank',pg,id=>id==='tank'?tankImg:null);
  // Weekly PK tabs: ranking, reward, today, last week, and the big tank view
  const snapCache=new Map();
  async function rankCanvas(page){
    const imgs=await Promise.all(page.data.list.map(r=>r.tank?tankPng(100,62,r.tank.style,r.tank.decor,r.fishS):null));
    const prize=page.data.prize?await tankPng(W-40,190,page.data.prize.style,[{id:'gear-8',x:.86,y:.61,size:.8},{id:'gear-10',x:.72,y:.61,size:.8},{id:'gear-3',x:.94,y:.61,size:.8},...(require(MP+'/core/data.js').styles[page.data.prize.style].kit||[])],null,2.4):null;
    const big=page.data.big?await tankPng(W-40,220,page.data.big.tank.style,page.data.big.tank.decor,page.data.big.fishS):null;
    let n=0;return (id,cls)=>id==='prize'?prize:id==='big'?big:/snap/.test(cls)?imgs[n++]:null;
  }
  for(const [tab,file] of [['week','mock-pk-week'],['prize','mock-pk-prize'],['day','mock-pk-today'],['last','mock-pk-last']]){
    pg=await openPage('rank',p=>{p.data.tab=tab});
    await shot('rank',file,pg,await rankCanvas(pg));
    if(tab==='week'){const row=pg.data.list[0];pg.data.big={...row,tankName:'溪流缸 · 清亮冷白 · 长方缸 · 更宽敞舒适'};await shot('rank','mock-pk-bigtank',pg,await rankCanvas(pg),{full:false})}
  }
  pg=await openPage('records');await shot('records','mock-records',pg,()=>null);
  pg=await openPage('dex');await shot('dex','mock-dex',pg,()=>null,{maxH:1500});
  await browser.close();
}
main().catch(e=>{console.error(e);process.exit(1)});
