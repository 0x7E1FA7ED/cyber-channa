// Renders two tank scenes to a PNG with node-canvas. Usage: node tests/render-smoke.js . out.png <dir with fish-XX.png/turn-XX.png>
const path=require('path'),fs=require('fs');
const {createCanvas,loadImage}=require('canvas');
const mp=process.argv[2];
const render=require(path.join(mp,'miniprogram/core/render.js'));
render.setPlatform({makeCanvas:(w,h)=>createCanvas(w,h)});
(async()=>{
  const fish=[],turn=[];
  for(const s of [10,27]){fish[s]=await loadImage(path.join(process.argv[4]||path.join(mp,'cloudfunctions/assets/fish'),`fish-${String(s).padStart(2,'0')}.png`));turn[s]=await loadImage(path.join(process.argv[4]||path.join(mp,'cloudfunctions/assets/fish'),`turn-${String(s).padStart(2,'0')}.png`))}
  render.setFishImages(fish,turn);
  const W=750,H=465,cv=createCanvas(W,H*2),c=cv.getContext('2d');
  const decor=[{id:'gear-8',x:.86,y:.61,size:.8},{id:'gear-10',x:.72,y:.61,size:.8},{id:'gear-3',x:.94,y:.61,size:.8},{id:'led-3',x:.5,y:.88,size:1},{id:'sand-2',x:.5,y:.88,size:1},{id:'wood-4',x:.25,y:.82,size:1.6},{id:'rock-4',x:.72,y:.86,size:1.2},{id:'plant-4',x:.38,y:.9,size:.9},{id:'cave-2',x:.6,y:.92,size:1}];
  let t0=Date.now();
  for(let f=0;f<60;f++){c.setTransform(1,0,0,1,0,0);render.scene(c,W,H,1,f/30,[{s:27,id:7}],decor,false,null)}
  const ms=(Date.now()-t0)/60;
  c.setTransform(1,0,0,1,0,H);render.scene(c,W,H,3,1.3,[{s:10,id:3}],decor.slice(0,3),false,{decor:decor.slice(0,3)});
  fs.writeFileSync(process.argv[3],cv.toBuffer('image/png'));
  console.log('avg ms/frame',ms.toFixed(1));
})().catch(e=>{console.error(e);process.exit(1)});
