// AUTO-PORTED from cyber-channa v12 single-file build. Canvas 2D renderer, platform-neutral.
// Inject a canvas factory and fish images before use: setPlatform({makeCanvas}), setFishImages(fish, turn).
const {species,styles,lightColors,sandColors,baseId,variant,clamp,seed,decorId,decorHas,groundDecor,decorObject,mounted}=require('./data.js');
let makeCanvas=(w,h)=>{throw new Error('render: call setPlatform first')};
function newCanvas(w,h){const c=makeCanvas(w||1,h||1);if(w)c.width=w;if(h)c.height=h;return c}

const decorKeyCache=new WeakMap();
function decorKey(decor){if(!decor||!decor.length)return '-';let k=decorKeyCache.get(decor);if(k)return k;k=decor.map(d=>typeof d==='string'?d:[d.id,(+d.x).toFixed(3),(+d.y).toFixed(3),(+d.size).toFixed(2)].join(',')).join(';');decorKeyCache.set(decor,k);return k}
function lruTouch(m,k,v){m.delete(k);m.set(k,v)}
function lruSet(m,k,v,max){m.set(k,v);while(m.size>max)m.delete(m.keys().next().value)}
function pxSprite(){} // legacy v0.5 sprite path, superseded by decorArt
let fishArt=[],turnArt=[];
const imgReady=im=>!!im&&(im.complete!==false)&&(im.naturalWidth||im.width)>0;
function path(c,fn){c.beginPath();fn(c);c.closePath()}
function grad(c,x,y,x2,y2,stops){let g=c.createLinearGradient(x,y,x2,y2);stops.forEach(([p,v])=>g.addColorStop(p,v));return g}
// V0.2: 12-frame hand-illustrated sprite atlas, individual species colorways.
const atlasW=362, atlasH=186;
const fishShape=[[0.93, 0.88], [0.92, 0.94], [0.99, 0.97], [0.97, 0.94], [1, 1], [1.03, 0.9], [1.04, 0.95], [1.05, 0.91], [1.07, 0.98], [1.02, 1.03], [1.1, 0.9], [1.06, 0.96], [0.99, 1.02], [1.08, 0.98], [0.97, 0.87], [1.01, 0.88], [1.08, 0.78], [0.93, 0.97], [1.03, 0.91], [1.06, 0.89], [0.99, 0.84], [1.04, 0.98], [1.1, 0.88], [1.13, 0.89], [1.09, 0.93], [1.16, 0.87], [1.12, 0.98], [1.19, 0.88]];
const calmFrames=[0,1,7,8,9,10,9,8,7,1];
// Dedicated perspective art for a real side -> front -> opposite side turn.
function fish(c,x,y,size,s,flip,t=0,pose=0,turn=null){const im=fishArt[s];if(!imgReady(im))return;let phase=t+pose*.53+s*.071;let cyc=((phase%9)+9)%9;let speaking=cyc>6.9&&cyc<8.6;let frame=t===0?0:(speaking?Math.min(11,Math.floor((cyc-6.9)/1.7*12)):calmFrames[Math.floor(phase*7)%calmFrames.length]);let sx=(frame%4)*atlasW,sy=Math.floor(frame/4)*atlasH;let [shapeX,shapeY]=fishShape[s];c.save();c.translate(x,y);c.scale(size*shapeX,size*shapeY);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';let dw=310,dh=dw*atlasH/atlasW;
 if(turn&&imgReady(turnArt[s])){let i=Math.min(7,Math.floor(turn.p*8));c.scale(turn.from,1);c.rotate(Math.sin(turn.p*Math.PI)*.035*turn.arc);c.drawImage(turnArt[s],(i%4)*320,Math.floor(i/4)*240,320,240,-160,-120,320,240)}else{c.scale(-flip,1);c.rotate(Math.sin(phase*1.3)*.026);let strips=30;for(let i=0;i<strips;i++){let a=i/strips,b=(i+1)/strips,amp=Math.pow(1-a,2.3)*4.5;let dy=Math.sin(phase*5.5-a*8)*amp;let dx=-dw/2+a*dw;let sourceW=(b-a)*atlasW;let overlap=i===strips-1?0:.8;c.drawImage(im,sx+a*atlasW,sy,sourceW+overlap,atlasH,dx,-dh/2+dy,(b-a)*dw+overlap*dw/atlasW,dh)}}c.restore()}
// Cruising sections joined by a timed curved U-turn, with no global width squash.
function swimPose(t,f,i,w,h,multiple){let phase=t*.24+i*2.3+(f.id||1)*.65;let half=Math.floor((phase+Math.PI/2)/Math.PI),q=(phase+Math.PI/2)-half*Math.PI;let from=half%2===0?1:-1;let xx=w*(.5+Math.sin(phase)*.30),yy=h*(.43+Math.sin(phase*.8+i)*.17);if(multiple)yy=h*(.20+(i%4)*.16+Math.sin(phase)*.045);let window=.16;let turn=null;let direction=Math.cos(phase)>0?1:-1;if(q<window||q>Math.PI-window){let boundary=q<window?half:half+1;let delta=q<window?q:q-Math.PI;let p=clamp((delta+window)/(2*window),0,1);let before=boundary%2===0?-1:1;turn={p,from:before,arc:boundary%2===0?-1:1};yy+=Math.sin(p*Math.PI)*h*.05*turn.arc;direction=before}return {xx,yy,direction,turn}}
// V0.5: handcrafted pixel aquascapes. Environment and fish are composited independently.
const pxPal=[
 {water:['#07090a','#121411','#3a2d16','#8a6224'],bed:['#181f24','#343b35','#565445','#837559','#ad9470','#d8b68b'],leaf:['#102b2b','#1e453a','#326449','#578557','#8fa36d'],wood:['#1a120c','#3a2818','#6a4a2c','#9a7246','#c9a06a','#ecd2a0'],stone:['#172326','#28383a','#45504a','#626b5c','#8a8d73']},
 {water:['#111d3e','#1f4560','#385275','#8e527e'],bed:['#131b31','#25283d','#424052','#61516b','#886d8b','#b59bb4'],leaf:['#102f3b','#17525a','#27867d','#51b6a3','#8ad4c1'],wood:['#181b2d','#332837','#58414c','#835966','#a17a85','#c498a2'],stone:['#141b2f','#29334c','#415773','#647b97','#96a9c3']},
 {water:['#122b30','#214b44','#48705a','#85a075'],bed:['#152a24','#283d30','#42543a','#6d7250','#99976b','#bcb68b'],leaf:['#0b2b25','#154437','#2b6b45','#529a58','#a5cd78'],wood:['#152620','#30372b','#514936','#756046','#a08458','#bdab72'],stone:['#142c2b','#2d4640','#4c6153','#788572','#a1ac90']},
 {water:['#3a8696','#64acb6','#a4d6d2','#e2f4ec'],bed:['#23363e','#39515a','#5a7376','#7c9090','#a6b1a7','#d5d6c0'],leaf:['#173a40','#285b54','#458571','#77ac85','#a7c49a'],wood:['#1c3036','#394745','#626554','#878571','#b3ab89','#dbcb9e'],stone:['#233841','#3e5962','#65828b','#93a9ad','#c0d0cb']}
];
const pxBayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const pxCache=new Map();
const pxHex=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
const pxRect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)))};
function pxPoly(c,pts,col){c.fillStyle=col;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(Math.round(p[0]),Math.round(p[1])):c.moveTo(Math.round(p[0]),Math.round(p[1])));c.closePath();c.fill()}
function pxLine(c,x0,y0,x1,y1,color,width=1){let dx=x1-x0,dy=y1-y0,n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));for(let i=0;i<=n;i++)pxRect(c,x0+dx*i/n,y0+dy*i/n,width,width,color)}
function tintPalette(pal,id){let n=variant(id),base=baseId(id);if(!n)return pal;let presets=base==='rock'?['#7c9299','#ad936e','#75453d','#e0d9c4','#3c3854','#c3a04e','#687a89','#9c765a','#557374']:base==='plant'?['#518e57','#779b42','#488975','#45834b','#b95a60','#9c405d','#70a95e','#8fb86f','#5c9e86']:base==='wood'?['#8a6551','#a88b62','#4e484c','#9e6953','#6c4e38','#988464','#b47850','#705951','#a19078']:['#a36e52','#738b91','#c2a471','#75543b','#9d9b86','#5b6969','#4c4058','#a15a46','#756c52'];let target=pxHex(presets[n-1]||'#8a7e72');let key=base==='rock'?'stone':base==='plant'?'leaf':'wood';let q={...pal};q[key]=pal[key].map((v,i)=>{let old=pxHex(v),f=.30+i*.11;return '#'+old.map((a,k)=>Math.round(a*.38+target[k]*f*.62).toString(16).padStart(2,'0')).join('')});return q}
// Max share of the tank's width/height: driftwood 80%, rocks, caves and plants 50%.
const SIZE_CAP={wood:.8,rock:.5,plant:.5,cave:.5};const HALF_CAP=Object.keys(SIZE_CAP);
// Largest size value for which a decor item still fits the half-tank cap (so the size slider stops there).
function maxSize(d,style){let o=decorObject(d,0);if(!HALF_CAP.includes(baseId(o.id)))return 3.2;let r=(styles[style]||styles[0]).ratio||1.75;let [dw,dh]=dimensions({...o,size:1},1e6*r,1e6,true),f=SIZE_CAP[baseId(o.id)],k=Math.min(f*1e6*r/dw,f*1e6/dh);return Math.max(.5,Math.min(3.2,Math.floor(k*20)/20))}
function dimensions(d,w,h,raw=false){let b=baseId(d.id),n=variant(d.id),z=d.size*(.75+(d.y-.58)*.65),shape=[ [1,1],[.83,1.22],[1.14,.82],[.76,1.28],[1.10,1.05],[1.2,.68],[.95,1.11],[.65,1.35],[1.25,.90],[.80,1.43] ][n%10];let dim={wood:[h*.95,h*.53],rock:[w*.23,h*.26],plant:[h*.40,h*.29],cave:[h*.37,h*.28],gear:[h*.20,h*.36]}[b]||[h*.3,h*.3];let dw=dim[0]*z*shape[0],dh=dim[1]*z*shape[1];if(!raw&&HALF_CAP.includes(b)){let f=SIZE_CAP[b],k=Math.min(1,w*f/dw,h*f/dh);dw*=k;dh*=k}let cap=h*(.76+(d.y-.58)*.5+.31);if(dh>cap){dw*=cap/dh;dh=cap}return [dw,dh]}
function contact(c,x,y,w,h,alpha=.22){c.save();let g=c.createRadialGradient(x,y,0,x,y,1);c.translate(x,y);c.scale(Math.max(2,w*.58),Math.max(1,h));g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,`rgba(3,9,17,${alpha})`);g.addColorStop(1,'rgba(3,9,17,0)');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()}
function asset(c,x,y,w,h,id,pal,shadow=true){let b=baseId(id),n=variant(id);if(shadow)contact(c,x,y,w,Math.max(2,h*.075),.36);if(b==='gear'){let xx=x-w/2,yy=y-h,cols=['#213645','#496f7e','#97c4c8','#152331'];c.save();c.translate(xx,yy);if([1,7].includes(n)){pxRect(c,w*.1,h*.58,w*.8,h*.42,cols[0]);for(let j=0;j<6;j++)pxRect(c,w*.18+j*w*.11,h*.62,w*.06,h*.30,cols[1]);pxRect(c,w*.43,h*.12,w*.14,h*.5,cols[2]);for(let j=0;j<4;j++)pxRect(c,w*.55+(j%2)*3,h*.08+j*h*.09,2,2,'#c1f3e2')}else if([3,4,5,6,9].includes(n)){pxRect(c,w*.39,h*.03,w*.22,h*.93,cols[0]);pxRect(c,w*.45,h*.08,w*.08,h*.81,cols[2]);pxRect(c,w*.29,h*.02,w*.44,h*.12,cols[1]);if(n===6)pxRect(c,w*.48,h*.51,w*.06,h*.37,'#e36a5a')}else{pxRect(c,w*.1,h*.26,w*.8,h*.67,cols[3]);pxRect(c,w*.15,h*.29,w*.7,h*.57,cols[1]);pxRect(c,w*.24,h*.36,w*.52,h*.10,cols[2]);for(let j=0;j<4;j++)pxRect(c,w*.24,h*.51+j*h*.07,w*.52,1,cols[0]);pxRect(c,w*.42,h*.05,w*.16,h*.22,cols[0])}c.restore();return}let pp=tintPalette(pal,id);c.save();if(n%2){c.translate(x,0);c.scale(-1,1);c.translate(-x,0)}pxSprite(c,x,y,w,h,b,n*31+4,pp);c.restore()}
function placedDecor(c,w,h,style,decor,front,overflow=false){let pal=pxPal[style]||pxPal[0];decor.map(decorObject).filter(d=>groundDecor(d.id)&&!mounted(d.id)&&(overflow?['wood','rock','plant'].includes(baseId(d.id)):(d.y>=.78)===front)).sort((a,b)=>a.y-b.y).forEach(d=>{let [dw,dh]=dimensions(d,w,h),x=w*d.x,y=h*(.76+(d.y-.58)*.5);asset(c,x,y,dw,dh,d.id,pal,!overflow)})}

// Back-panel LED: a glowing backdrop behind the decor (brightest just above the substrate), plus the strip itself.
// A big palm frond hanging into the back of the tank (pixel art, drawn on the low-res environment layer).
function palmFrond(c,W,H,f){const q=(t,a,b,m)=>(1-t)*(1-t)*a+2*(1-t)*t*m+t*t*b;
 const P=t=>[q(t,W*f.x0,W*f.x1,W*f.cx),q(t,H*f.y0,H*f.y1,H*f.cy)];c.save();c.lineCap='round';
 const greens=['#1d4f25','#2b6b2f','#3d8a38','#56a845'];
 for(let k=0;k<2;k++)for(let i=3;i<=97;i+=1.6){const t=i/100,[x,y]=P(t),[x2,y2]=P(Math.min(1,t+.01)),ang=Math.atan2(y2-y,x2-x),side=k?1:-1;
  const len=H*f.len*Math.pow(Math.sin(Math.PI*Math.min(1,t*1.08)),.7)*(0.88+0.12*Math.sin(i*2.3)),a=ang+side*1.05;
  const ex=x+Math.cos(a)*len*.75+Math.cos(ang)*len*.35,ey=y+Math.sin(a)*len*.75+Math.sin(ang)*len*.35+len*.45;
  const mx=x+Math.cos(a)*len*.45,my=y+Math.sin(a)*len*.45;
  c.strokeStyle=greens[(i*7|0)%4];c.lineWidth=Math.max(1.2,H*.02);c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mx,my,ex,ey);c.stroke();
  c.strokeStyle='#b8e08a66';c.lineWidth=Math.max(.6,H*.006);c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mx,my,ex,ey);c.stroke()}
 c.strokeStyle='#f0d49a';c.lineWidth=Math.max(1.5,H*.02);c.beginPath();for(let i=0;i<=40;i++){const [x,y]=P(i/40);i?c.lineTo(x,y):c.moveTo(x,y)}c.stroke();
 c.restore()}
function backLight(c,W,H,cols,sy){let [lo,hi]=cols;c.save();
 let d=c.createLinearGradient(0,0,0,sy);d.addColorStop(0,'rgba(4,6,14,.55)');d.addColorStop(.5,'rgba(4,6,14,.25)');d.addColorStop(1,'rgba(4,6,14,0)');c.fillStyle=d;c.fillRect(0,0,W,sy);
 c.globalCompositeOperation='screen';
 let g=c.createLinearGradient(0,sy,0,sy*.25);g.addColorStop(0,lo);g.addColorStop(.35,hi+'bb');g.addColorStop(.75,hi+'33');g.addColorStop(1,hi+'00');c.fillStyle=g;c.fillRect(0,0,W,sy+2);
 let r=c.createRadialGradient(W*.5,sy,0,W*.5,sy,W*.45);r.addColorStop(0,'#ffffffaa');r.addColorStop(.3,lo+'88');r.addColorStop(1,lo+'00');c.fillStyle=r;c.fillRect(0,0,W,sy+2);
 c.globalCompositeOperation='source-over';c.fillStyle=lo;c.fillRect(0,sy-3,W,2);c.fillStyle='#ffffffcc';c.fillRect(0,sy-2,W,1);c.restore()}
const envCache=new Map();
function pxEnvironment(W,H,style,decor){let key=[W,H,style,decorKey(decor)].join(':');if(envCache.has(key)){let hit=envCache.get(key);lruTouch(envCache,key,hit);return hit}let im=newCanvas(W,H);let c=im.getContext('2d'),pal=pxPal[style]||pxPal[0],st=styles[style]||styles[0],sy=Math.round(H*.76),led=decorHas(decor,'led'),sand=decorHas(decor,'sand');
 // Dithered 32-bit era water, visible stepped light bands, open space for the fish.
 let lc=led?pxHex(lightColors[variant(decorId(decor.find(d=>baseId(decorId(d))==='led')))]):[200,200,200];let colors=pal.water.map(pxHex),id=c.createImageData(W,H),data=id.data;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let u=x/W,v=y/H;let halo=Math.max(0,1-Math.abs(u-.53)*1.8)*Math.max(0,1-Math.abs(v-.65)*1.35);let f=clamp(v*2.95+.32*halo,0,2.98);let band=Math.floor(f),frac=f-band;frac=Math.floor(frac*9+pxBayer[(y%4)*4+x%4]/16)/9;let a=colors[band],b=colors[Math.min(3,band+1)],light=8*halo;let vign=(Math.abs(u-.5)*.09+Math.max(0,v-.92)*.45);let i=(y*W+x)*4;for(let k=0;k<3;k++){let ray=(Math.sin(u*36+v*5)>0.85?4:0)*Math.max(0,1-v*1.25);data[i+k]=Math.round((a[k]*(1-frac)+b[k]*frac+light+ray)*(1-vign)/4)*4;}data[i+3]=255;}c.putImageData(id,0,0);
 // Sparse underwater pixel dust and layered substrate.
 for(let i=0;i<Math.floor(W*H/800);i++){let x=seed(i*8+17)*W,y=seed(i*8+18)*sy;pxRect(c,x,y,i%11===0?2:1,1,i%4===0?'#d4f8d63b':'#dcf0d21a')}
 if(st.back)backLight(c,W,H,st.back,sy);
 if(st.frond)palmFrond(c,W,H,st.frond);
 const sd=decor.find(d=>baseId(decorId(d))==='sand'),bc=sand?pxHex(sandColors[variant(decorId(sd))]):[40,60,66];const bed=[.45,.65,.82,1,1.13,1.26].map(f=>'#'+bc.map(x=>Math.min(255,Math.round(x*f)).toString(16).padStart(2,'0')).join(''));
 let horizon=[];for(let x=0;x<W;x++){let n=Math.round((sand?sy:H*.94)+(Math.sin(x*.065)*.012+Math.sin(x*.027+2)*.016)*H);horizon[x]=n;pxRect(c,x,n,1,H-n,bed[2]);pxRect(c,x,n,1,2,bed[4]);pxRect(c,x,n+Math.round((H-n)*.63),1,H,bed[1])}
 for(let i=0;i<(sand?Math.round(W*H/48):0);i++){let x=Math.floor(seed(i*5+70)*W),y=horizon[x]+1+Math.floor(seed(i*5+71)*(H-horizon[x]-1)),len=1+Math.floor(seed(i*5+72)*4),col=bed[[1,2,2,3,3,4,2,0,3,5][Math.floor(seed(i*5+73)*10)]];pxRect(c,x,y,len,i%9===0?2:1,col)}
 drawMounted(c,W,H,decor,pal);
 placedDecor(c,W,H,style,decor,false);
 if(led){let l=decor.find(d=>baseId(decorId(d))==='led');pxRect(c,W*.025,1,W*.95,4,'#253644');pxRect(c,W*.035,3,W*.93,2,lightColors[variant(decorId(l))]);}
 // Waterline and stepped glass edge.
 pxRect(c,0,0,W,1,'#c0e5db');pxRect(c,0,H-2,W,2,'#1a282e');pxRect(c,0,1,1,H-2,'#b4dbd966');pxRect(c,W-1,1,1,H-2,'#b4dbd966');
 lruSet(envCache,key,im,48);return im;
}
function flatScene(c,w,h,style,t=0,fishes=[],decor=[],labels=false){
 // ~2 CSS px per art pixel at desktop size; small previews keep a readable pixel grid.
 let W=Math.max(96,Math.round(w/Math.max(1.4,w/480))),H=Math.max(55,Math.round(h*W/w));let im=pxEnvironment(W,H,style,decor.filter(d=>!groundDecor(decorId(d))||mounted(decorId(d))||decorObject(d,0).y<.78));c.save();c.imageSmoothingEnabled=false;c.drawImage(im,0,0,w,h);
 // Animated pixel ripples and rising particles are snapped to the same grid.
 let sx=w/W,sy=h/H;for(let i=0;i<4;i++){for(let x=0;x<W;x+=3){let y=3+i*3+Math.round(Math.sin(x*.05+t*.85+i*1.4)*1.6);c.fillStyle=i%2?'#e3fff53a':'#c3fff21c';c.fillRect(Math.round(x*sx),Math.round(y*sy),Math.ceil(3*sx),Math.max(1,Math.round(sy)))}}
 for(let i=0;i<42;i++){let x=Math.floor((seed(i*3)*W+t*(.55+seed(i)*.65))%W),y=Math.floor((seed(i*3+2)*H-t*(.65+seed(i+3)))%H);if(y<0)y+=H;c.fillStyle=i%8===0?'#ddf7eb60':'#ddf7eb2b';c.fillRect(Math.round(x*sx),Math.round(y*sy),Math.ceil(sx),Math.ceil(sy))}
 c.restore();
 // Retain the approved detailed fish sprites, movement, sizing and labels.
 fishes.forEach((f,i)=>{let a=species[f.s],scale=Math.min(w/650,h/300)*(a[2]==='中型'?1.02:.76)*.70;if(fishes.length>1)scale*=Math.max(.49,.87-fishes.length*.045);let {xx,yy,direction,turn}=swimPose(t,f,i,w,h,fishes.length>1);contact(c,xx+scale*9,h*.88,scale*220,Math.max(2,scale*12),.19);fish(c,xx,yy,scale,f.s,-direction,t,i,turn);if(labels){let label=(f.owner||'')+' · '+(f.name||('#'+String(f.id).padStart(4,'0')));c.font=`${Math.max(9,w/100)}px sans-serif`;let tw=c.measureText(label).width;c.fillStyle='#081819e8';c.fillRect(xx-tw/2-6,yy-scale*84-17,tw+12,19);c.fillStyle='#e0f9e8';c.textAlign='center';c.fillText(label,xx,yy-scale*84-4);c.textAlign='left'}});
}

function polygon(c,pts,fill,stroke,width=1){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
const frontCache=new Map();function frontDecor(c,w,h,style,decor){let W=Math.max(80,Math.round(w/1.8)),H=Math.max(50,Math.round(h/1.8));let key=[W,H,style,decorKey(decor)].join(':');let im=frontCache.get(key);if(!im){im=newCanvas(W,H);let g=im.getContext('2d');placedDecor(g,W,H,style,decor,true);lruSet(frontCache,key,im,24)}else lruTouch(frontCache,key,im);c.save();c.imageSmoothingEnabled=false;c.drawImage(im,0,0,w,h);c.restore()}
// Lamp lighting: one shared colour pass over the front, side and top of the aquarium.
function tankLamp(decor){let l=decor.find(d=>baseId(decorId(d))==='led');return l?pxHex(lightColors[variant(decorId(l))]):null}
function lightGrade(c,rgb,x,y,w,h){
 let sat=(Math.max(...rgb)-Math.min(...rgb))/255;
 const rgba=(a,k=1)=>`rgba(${rgb.map(v=>Math.round(v*k)).join(',')},${a})`;
 c.save();
 // Recolour ambient reflected light while keeping luminance and sprite details.
 c.globalCompositeOperation='color';c.fillStyle=rgba(.17+sat*.57);c.fillRect(x,y,w,h);
 // Coloured illumination attenuates incompatible wavelengths, stronger near the lamp.
 c.globalCompositeOperation='multiply';let m=c.createLinearGradient(0,y,0,y+h);
 let tint=k=>'rgb('+rgb.map(v=>Math.round(255*(1-k)+v*k)).join(',')+')';
 m.addColorStop(0,tint(.54));m.addColorStop(1,tint(.34));c.fillStyle=m;c.fillRect(x,y,w,h);
 // Emitted light adds colour and brightness; gradient falls off toward the substrate.
 c.globalCompositeOperation='screen';let g=c.createLinearGradient(0,y,0,y+h);
 g.addColorStop(0,rgba(.39));g.addColorStop(.38,rgba(.25));g.addColorStop(1,rgba(.12));c.fillStyle=g;c.fillRect(x,y,w,h);
 c.restore();
}
// Lamp light in water: no flat colour filter. Light enters at the surface under the lamp, scatters into
// soft shafts that sway with the surface, is absorbed with depth (red first), and leaves moving
// caustics on the lower water and substrate.
const causticCache=new Map();
function causticTex(rgb){
  const key=rgb.join(',');if(causticCache.has(key))return causticCache.get(key);
  const S=128,im=newCanvas(S,S),g=im.getContext('2d');
  const hi=`rgba(${rgb.map(v=>Math.round(v*.45+255*.55)).join(',')},`;
  // Tileable cell network: ring outlines of varied size, drawn wrapped on all sides.
  for(let i=0;i<34;i++){
    const cx=seed(i*3+1)*S,cy=seed(i*3+2)*S,r=7+seed(i*3+3)*15,w=.8+seed(i+40)*1.6;
    g.strokeStyle=hi+(.45+seed(i+80)*.5)+')';g.lineWidth=w*1.8;
    for(const ox of [-S,0,S])for(const oy of [-S,0,S]){g.beginPath();g.ellipse(cx+ox,cy+oy,r,r*.78,seed(i)*3,0,Math.PI*2);g.stroke()}
  }
  // Downsample so the network reads as soft, wavy light rather than crisp rings once scaled back up.
  const s=newCanvas(40,40),sg=s.getContext('2d');sg.drawImage(im,0,0,40,40);
  causticCache.set(key,s);return s;
}
// Dark-room spotlight: the tank sits in shadow and a single lamp throws a cone of warm light onto the bed.
function spotLight(c,x,y,fw,fh,sp){
 let W=Math.max(1,Math.round(fw)),H=Math.max(1,Math.round(fh)),m=newCanvas(W,H),g=m.getContext('2d'),lx=W*sp.x,bx=lx+W*sp.lean,w1=W*sp.w,col=sp.color;
 // Shadow layer with the lamp's cone and floor pool cut out of it (soft edges), so lit areas keep their true colours.
 g.fillStyle='rgba(2,3,6,.58)';g.fillRect(0,0,W,H);g.globalCompositeOperation='destination-out';
 g.filter=`blur(${Math.max(3,W*.045)}px)`;g.fillStyle='rgba(0,0,0,.85)';g.beginPath();g.moveTo(lx-W*.05,-4);g.lineTo(lx+W*.05,-4);g.lineTo(bx+w1*.5,H);g.lineTo(bx-w1*.5,H);g.closePath();g.fill();g.filter='none';
 let r=g.createRadialGradient(bx,H*.88,0,bx,H*.88,w1*.9);r.addColorStop(0,'rgba(0,0,0,1)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,W,H);
 c.save();c.beginPath();c.rect(x,y,fw,fh);c.clip();c.drawImage(m,x,y,fw,fh);
 // Faint haze in the beam and a warm hot spot where it lands.
 c.globalCompositeOperation='screen';c.filter=`blur(${Math.max(3,fw*.03)}px)`;
 let hz=c.createLinearGradient(0,y,0,y+fh);hz.addColorStop(0,col+'40');hz.addColorStop(1,col+'10');c.fillStyle=hz;
 c.beginPath();c.moveTo(x+lx-fw*.03,y);c.lineTo(x+lx+fw*.03,y);c.lineTo(x+bx+w1*.35,y+fh);c.lineTo(x+bx-w1*.35,y+fh);c.closePath();c.fill();c.filter='none';
 let p=c.createRadialGradient(x+bx,y+fh*.9,0,x+bx,y+fh*.9,w1*.55);p.addColorStop(0,col+'70');p.addColorStop(1,col+'00');c.fillStyle=p;c.fillRect(x,y,fw,fh);
 c.restore()}
function waterLight(c,x,y,fw,fh,dx,dy,R,B,decor,t){
  const rgb=tankLamp(decor);if(!rgb)return;
  const lit=rgb.map(v=>Math.round(v*.75+255*.25)),L=a=>`rgba(${lit.join(',')},${a})`;
  // Water absorbs warm wavelengths first: deeper water keeps less of the lamp's red.
  const deep=[Math.round(rgb[0]*.35),Math.round(rgb[1]*.6+20),Math.round(rgb[2]*.75+35)];
  c.save();c.beginPath();c.rect(x,y,fw,fh);c.clip();
  // 1. depth falloff (multiply): almost neutral under the surface, cooler and dimmer near the bed.
  c.globalCompositeOperation='multiply';
  let g=c.createLinearGradient(0,y,0,y+fh);
  g.addColorStop(0,`rgb(${rgb.map(v=>Math.round(255*.78+v*.22)).join(',')})`);
  g.addColorStop(.55,`rgb(${rgb.map((v,k)=>Math.round(255*.55+v*.2+deep[k]*.25)).join(',')})`);
  g.addColorStop(1,`rgb(${deep.map(v=>Math.round(255*.4+v*.6)).join(',')})`);
  c.fillStyle=g;c.fillRect(x,y,fw,fh);
  // Light layers use overlay: they brighten and tint the water without washing out the fish and wood.
  c.globalCompositeOperation='overlay';
  // 2. bright scattering zone right under the lamp, fading out radially.
  const cx=x+fw*.5,sx=fw*.62,sy=fh*.42;
  c.save();c.translate(cx,y);c.scale(1,sy/sx);
  g=c.createRadialGradient(0,0,0,0,0,sx);g.addColorStop(0,L(.7));g.addColorStop(.45,L(.3));g.addColorStop(1,L(0));
  c.fillStyle=g;c.fillRect(-sx,-sx,sx*2,sx*2);c.restore();
  // 3. light shafts: widen with depth, sway with the surface, flicker gently, fade to nothing.
  const N=8;
  for(let i=0;i<N;i++){
    const u=(i+.5)/N,k=.55+.45*Math.sin(t*.9+i*1.9)*Math.sin(t*.37+i);
    const x0=x+fw*(.08+.84*u)+Math.sin(t*.45+i*2.1)*fw*.012,w0=fw*(.025+.03*seed(i+7));
    const slant=(u-.5)*fw*.22+Math.sin(t*.3+i)*fw*.03,len=fh*(.75+.25*seed(i+11)),w1=w0*3.6;
    g=c.createLinearGradient(0,y,0,y+len);g.addColorStop(0,L(.5*k));g.addColorStop(.5,L(.22*k));g.addColorStop(1,L(0));
    c.fillStyle=g;c.beginPath();c.moveTo(x0-w0/2,y);c.lineTo(x0+w0/2,y);c.lineTo(x0+slant+w1/2,y+len);c.lineTo(x0+slant-w1/2,y+len);c.closePath();c.fill();
  }
  // 4. caustics: two drifting layers on the lower water, fading in smoothly toward the bed.
  c.globalCompositeOperation='screen';
  const tex=causticTex(rgb),sc=Math.max(.6,fw/420);
  const bands=Array.from({length:10},(_,i)=>[.55+i*.045,.015+i*.016]);
  for(const [top,a] of bands){
    c.save();c.beginPath();c.rect(x,y+fh*top,fw,fh*.045+1);c.clip();c.globalAlpha=a;
    for(const [spd,s2,ph] of [[6,1,0],[-4,1.35,40]]){
      const S=128*sc*s2,ox=((t*spd*sc+ph)%S+S)%S,oy=((t*spd*.6*sc)%S+S)%S;
      for(let xx=x-S+ox;xx<x+fw;xx+=S)for(let yy=y+fh*.5-S+oy;yy<y+fh;yy+=S)c.drawImage(tex,xx,yy,S,S);
    }
    c.restore();
  }
  // 4b. a soft pool of light where the beams land on the bed.
  c.save();c.translate(cx,y+fh*.9);c.scale(1,.18);
  g=c.createRadialGradient(0,0,0,0,0,fw*.42);g.addColorStop(0,L(.3));g.addColorStop(1,L(0));
  c.fillStyle=g;c.fillRect(-fw*.42,-fw*.42,fw*.84,fw*.84);c.restore();
  c.restore();
  // 5. light reaching the side glass and the surface plane.
  c.save();c.globalCompositeOperation='screen';
  c.beginPath();c.moveTo(R,y);c.lineTo(R+dx,y+dy);c.lineTo(R+dx,B+dy);c.lineTo(R,B);c.closePath();
  g=c.createLinearGradient(0,y,0,B);g.addColorStop(0,L(.28));g.addColorStop(1,L(0));c.fillStyle=g;c.fill();
  c.beginPath();c.moveTo(x,y);c.lineTo(R,y);c.lineTo(R+dx,y+dy);c.lineTo(x+dx,y+dy);c.closePath();
  g=c.createLinearGradient(0,y+dy,0,y);g.addColorStop(0,L(.12));g.addColorStop(1,L(.4));c.fillStyle=g;c.fill();
  c.restore();
}

function aquariumLighting(c,x,y,fw,fh,dx,dy,decor){let rgb=tankLamp(decor);if(!rgb)return;c.save();c.beginPath();[[x,y],[x+dx,y+dy],[x+fw+dx,y+dy],[x+fw+dx,y+fh+dy],[x+fw,y+fh],[x,y+fh]].forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.clip();lightGrade(c,rgb,x,y+dy,fw+dx,fh-dy);c.restore()}
function scene(c,w,h,style,t=0,fishes=[],decor=[],labels=false,tank=null){
 c.clearRect(0,0,w,h);let x=w*.045,y=h*.22,fw=w*.79,fh=h*.65,dx=w*.125,dy=-h*.155;let R=x+fw,B=y+fh;
 // Square tanks have a narrower front face, but use the same depth and height.
 if(style===2){let old=fw;fw*=.76;x+=(old-fw)*.5;R=x+fw}
 let st=styles[style]||styles[0],pal=pxPal[style]||pxPal[0],edge='#bce5e8b0';
 // Physical contact shadow and base; all glass faces meet along the same vertices.
 polygon(c,[[x-6,B+6],[R+9,B+6],[R+dx+9,B+dy+8],[x+dx-4,B+dy+8]],'#050d1c9e');
 polygon(c,[[x-2,B-1],[R+2,B-1],[R+dx+2,B+dy-1],[R+dx+2,B+dy+8],[R+2,B+8],[x-2,B+8]],'#142b3c','#72a2ab99',1.5);
 // Side and top use the front aquarium's own color palette.
 let side=c.createLinearGradient(R,y,R+dx,B+dy);side.addColorStop(0,st.bg[0]);side.addColorStop(.55,st.bg[1]);side.addColorStop(1,st.bg[2]);
 polygon(c,[[R,y],[R+dx,y+dy],[R+dx,B+dy],[R,B]],side,edge,1.4);
 let bedDepth=decorHas(decor,'sand')?.24:.06;let bedItem=decor.find(d=>baseId(decorId(d))==='sand');let sideBed=bedItem?sandColors[variant(decorId(bedItem))]:'#26363e';polygon(c,[[R,B-fh*bedDepth],[R+dx,B+dy-fh*bedDepth],[R+dx,B+dy],[R,B]],sideBed);
 polygon(c,[[R,B-fh*.07],[R+dx,B+dy-fh*.07],[R+dx,B+dy],[R,B]],pal.bed[1]);
 // pixel texture on side substrate
 for(let i=0;i<95;i++){let a=seed(i+5),b=seed(i+199);let xx=R+a*dx,yy=B+a*dy-b*fh*bedDepth;c.fillStyle=i%4===0?'#ffffff24':i%3===0?'#00000030':sideBed;c.fillRect(Math.round(xx),Math.round(yy),Math.max(1,w/390),Math.max(1,h/250))}
 c.save();c.translate(x,y);c.beginPath();c.rect(0,0,fw,fh);c.clip();flatScene(c,fw,fh,style,t,fishes,decor,labels);frontDecor(c,fw,fh,style,decor);c.restore();
 // Top water surface is an actual visible plane with ripples and front/rear glass lip.
 let top=c.createLinearGradient(0,y+dy,0,y);top.addColorStop(0,'#173d4c');top.addColorStop(1,'#77bbbd');polygon(c,[[x,y],[R,y],[R+dx,y+dy],[x+dx,y+dy]],top,edge,1.5);
 c.save();c.beginPath();[[x,y],[R,y],[R+dx,y+dy],[x+dx,y+dy]].forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.clip();for(let k=0;k<8;k++){c.strokeStyle=k%2?'#d8ffff60':'#153d5560';c.lineWidth=Math.max(1,w/450);c.beginPath();for(let j=0;j<=24;j++){let a=j/24,b=(k+1)/9;let xx=x+fw*a+dx*b,yy=y+dy*b+Math.sin(a*13+t*.8+k)*h*.004;j?c.lineTo(xx,yy):c.moveTo(xx,yy)}c.stroke()}c.restore();
 waterLight(c,x,y,fw,fh,dx,dy,R,B,decor,t);
 if(st.spot)spotLight(c,x,y,fw,fh,st.spot);
 if(tank){c.save();c.translate(x,y);c.beginPath();c.rect(0,0,fw,fh);c.clip();drawPlacement(c,fw,fh,tank,tank.editing??-1);c.restore()}
 // Glass front: transparent reflection bands, side panel tint and bright seam.
 polygon(c,[[x+fw*.03,y+3],[x+fw*.095,y+3],[x+fw*.04,B-fh*.16],[x+fw*.018,B-fh*.08]],'#d6ffff0d');polygon(c,[[R,y],[R+dx,y+dy],[R+dx,B+dy],[R,B]],'#0c263955');
 polygon(c,[[x,y],[R,y],[R,B],[x,B]],null,edge,Math.max(1.1,w/380));
 polygon(c,[[x+2,y+3],[R-2,y+3],[R-2,B-3],[x+2,B-3]],null,'#d5f7f22c',1);
 // Raised LED fixture, cast light into top water.
 let lx=x+fw*.13+dx*.62,ly=y+dy*.62-h*.018,lw=fw*.74,lh=Math.max(3,h*.017);
 if(decorHas(decor,'led')){c.fillStyle='#0b1928';c.fillRect(lx,ly-lh,lw,lh*1.8);c.fillStyle=lightColors[variant(decorId(decor.find(d=>baseId(decorId(d))==='led')))];c.fillRect(lx,ly,lw,Math.max(1,lh*.5));c.fillStyle='#a3c9d3';c.fillRect(lx,ly-lh,lw,1)}
 drawFilterTop(c,x,y,fw,fh,dx,dy,decor);
 // Exposed branches/rocks are painted beyond the front waterline, after the top plane.
 c.save();c.beginPath();c.rect(x,0,fw,y);c.clip();c.translate(x,y);let ow=Math.round(fw/1.8),oh=Math.round(fh/1.8);c.scale(fw/ow,fh/oh);let rgb=tankLamp(decor);if(!rgb){placedDecor(c,ow,oh,style,decor,false,true)}else{let key='overflow:'+[ow,oh,style,decorKey(decor)].join(':');let im=envCache.get(key);if(!im){im=newCanvas(ow,Math.ceil(y*ow/fw)+2);let g=im.getContext('2d');g.translate(0,im.height);placedDecor(g,ow,oh,style,decor,false,true);g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=`rgba(${rgb.join(',')},.18)`;g.fillRect(0,0,ow,im.height);g.globalCompositeOperation='source-over';lruSet(envCache,key,im,48)}c.imageSmoothingEnabled=false;c.drawImage(im,0,-im.height)}c.restore();
}
function pixelItem(c,w,h,key,style){let W=Math.max(45,Math.round(w/1.8)),H=Math.max(35,Math.round(h/1.8)),b=baseId(key),n=variant(key);let im=newCanvas(W,H);let g=im.getContext('2d'),pal=pxPal[style]||pxPal[0];if(b==='led'){pxRect(g,W*.1,H*.40,W*.8,7,'#233344');pxRect(g,W*.13,H*.47,W*.74,3,lightColors[n]);for(let i=0;i<6;i++)pxRect(g,W*.2+i*W*.12,H*.55,2,2,lightColors[n])}else if(b==='sand'){pxPoly(g,[[W*.13,H*.83],[W*.26,H*.58],[W*.53,H*.48],[W*.8,H*.66],[W*.9,H*.83]],sandColors[n]);for(let i=0;i<90;i++)pxRect(g,W*(.25+seed(i)*.5),H*(.67+seed(i+20)*.15),2,1,i%2?'#ffffff40':'#00000040')}else if(b==='food'){pxRect(g,W*.30,H*.22,W*.40,H*.65,'#523c43');pxRect(g,W*.34,H*.25,W*.32,H*.57,['#e8a454','#d34b55','#f0a38d','#a1b76c'][n]);pxRect(g,W*.36,H*.42,W*.28,H*.18,'#f8eacb');pxRect(g,W*.28,H*.19,W*.44,H*.08,'#263544')}else{let shape=dimensions({id:key,size:1,y:.88},W,H),f=Math.min(W*.80/shape[0],H*.83/shape[1]);asset(g,W*.5,H*.93,shape[0]*f,shape[1]*f,key,pal)}c.clearRect(0,0,w,h);c.imageSmoothingEnabled=false;c.drawImage(im,0,0,w,h);c.imageSmoothingEnabled=true}
function drawPlacement(c,w,h,tank,editingDecor=-1){const {items}=require('./data.js');if(editingDecor<0||!tank?.decor[editingDecor])return;let d=tank.decor[editingDecor];if(mounted(d.id))return;let item=items.find(q=>q.id===d.id);c.save();let x=w*d.x,y=h*(.76+(d.y-.58)*.5);if(groundDecor(d.id)){let r=Math.min(w*.10,h*.13)*d.size;c.strokeStyle='#a8ffe0';c.lineWidth=1.5;c.setLineDash([5,4]);c.strokeRect(x-r,y-r*1.65,r*2,r*1.7);c.setLineDash([]);c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fillStyle='#a8ffe0';c.fill();y-=r*1.65+8}else{x=w/2;y=d.id==='led'?38:h*.83}let text=item.name+' · '+(groundDecor(d.id)?'拖动调整位置':'全缸效果');c.font='12px sans-serif';let tw=c.measureText(text).width;x=clamp(x,tw/2+10,w-tw/2-10);c.fillStyle='#0a1b1eee';c.fillRect(x-tw/2-7,y-21,tw+14,20);c.fillStyle='#bcfce5';c.textAlign='center';c.fillText(text,x,y-7);c.restore()}
function portrait(c,w,h,s,t){c.clearRect(0,0,w,h);fish(c,w*.49,h*.51,Math.min(w/340,h/170)*.98,s,-1,t)}
// Native-pixel silhouettes with material-specific facets; same art in shop and scene.
const woodPaths=[
 [[[.16,.94],[.36,.72],[.47,.38],[.48,.09]],[[.37,.72],[.12,.48],[.04,.29]],[[.46,.48],[.67,.32],[.82,.13]],[[.35,.78],[.66,.86],[.91,.95]]],
 [[[.08,.92],[.42,.63],[.72,.35],[.92,.13]],[[.42,.63],[.28,.28],[.15,.13]],[[.65,.42],[.52,.15]],[[.74,.36],[.92,.45]]],
 [[[.5,.94],[.5,.58],[.48,.35]],[[.5,.58],[.22,.32],[.1,.06]],[[.48,.35],[.32,.12]],[[.5,.58],[.74,.32],[.89,.06]],[[.74,.32],[.96,.24]]],
 [[[.05,.91],[.26,.72],[.52,.61],[.8,.47],[.95,.22]],[[.26,.72],[.45,.33],[.4,.14]],[[.64,.55],[.84,.74],[.98,.8]]],
 [[[.48,.95],[.48,.52],[.52,.03]],[[.48,.52],[.22,.64],[.02,.94]],[[.48,.52],[.76,.63],[.98,.94]],[[.48,.4],[.19,.23],[.08,.08]],[[.51,.29],[.81,.14]]],
 [[[.12,.89],[.43,.69],[.76,.4],[.91,.32]],[[.27,.84],[.59,.88],[.9,.94]]],
 [[[.13,.96],[.19,.36],[.14,.08]],[[.35,.95],[.32,.22],[.42,.03]],[[.53,.95],[.61,.41],[.68,.15]],[[.75,.95],[.82,.35],[.91,.21]],[[.34,.55],[.08,.3]],[[.61,.5],[.84,.21]]],
 [[[.15,.96],[.72,.8],[.78,.6],[.36,.48],[.29,.29],[.65,.06]],[[.78,.6],[.94,.37]],[[.36,.48],[.11,.31]]],
 [[[.03,.92],[.35,.81],[.7,.66],[.96,.48]],[[.24,.85],[.13,.5]],[[.41,.78],[.32,.37]],[[.58,.71],[.51,.21]],[[.73,.64],[.76,.12]]],
 [[[.45,.97],[.54,.68],[.49,.41],[.59,.03]],[[.54,.68],[.22,.87],[.04,.95]],[[.51,.48],[.23,.29],[.14,.12]],[[.51,.42],[.78,.25],[.94,.06]],[[.55,.78],[.84,.91]]]];
const rockShapes=[[[.04,.91],[.08,.62],[.25,.38],[.59,.29],[.83,.45],[.96,.72],[.91,.94]],[[.05,.94],[.13,.66],[.36,.13],[.49,.27],[.68,.05],[.94,.62],[.92,.95]],[[.04,.94],[.16,.36],[.34,.22],[.39,.51],[.59,.12],[.76,.25],[.89,.57],[.96,.95]],[[.05,.94],[.06,.48],[.22,.31],[.33,.4],[.48,.13],[.75,.17],[.92,.38],[.98,.92]],[[.05,.95],[.24,.65],[.43,.08],[.61,.15],[.95,.66],[.83,.94]],[[.05,.92],[.15,.47],[.44,.12],[.76,.18],[.96,.66],[.88,.95]],[[.04,.93],[.13,.53],[.41,.36],[.76,.45],[.96,.78],[.83,.96]],[[.02,.93],[.06,.75],[.57,.49],[.94,.49],[.98,.75],[.62,.95]],[[.04,.96],[.11,.67],[.25,.36],[.37,.55],[.48,.12],[.61,.06],[.68,.53],[.86,.26],[.96,.69],[.94,.96]],[[.03,.96],[.18,.75],[.49,.03],[.62,.28],[.77,.44],[.96,.93]]];
const nativeArt=new Map(); const oldAsset=asset;
function decorArt(b,n,W,H,pal){let key=[b,n,W,H,pal.wood[0],pal.stone[0],pal.leaf[0]].join('|');if(nativeArt.has(key))return nativeArt.get(key);let im=newCanvas(W,H);let g=im.getContext('2d');let p=pal[b==='plant'?'leaf':b==='rock'?'stone':'wood'];let P=(a,col)=>pxPoly(g,a.map(([x,y])=>[x*W,y*H]),col),R=(x,y,w,h,col)=>pxRect(g,x*W,y*H,w*W,h*H,col),E=(x,y,rx,ry,col)=>{g.fillStyle=col;g.beginPath();g.ellipse(x*W,y*H,Math.max(1,rx*W),Math.max(1,ry*H),0,0,Math.PI*2);g.fill()},L=(a,z,col,width)=>pxLine(g,a[0]*W,a[1]*H,z[0]*W,z[1]*H,col,Math.max(1,width*W));
 if(b==='wood'){let paths=woodPaths[n],base=[.12,.075,.07,.11,.10,.18,.035,.065,.08,.085][n];paths.forEach((a,i)=>{let width=base*(i===0?1:.58);for(let j=0;j<a.length-1;j++)L(a[j],a[j+1],p[0],width*1.5);for(let j=0;j<a.length-1;j++)L(a[j],a[j+1],p[2],width);for(let j=0;j<a.length-1;j++)L([a[j][0],a[j][1]-.018],[a[j+1][0],a[j+1][1]-.018],p[4],width*.24)});if(n===5){E(.87,.35,.10,.13,p[0]);E(.87,.35,.075,.09,p[4]);E(.87,.35,.048,.06,'#18191c')}}
 else if(b==='rock'){let a=rockShapes[n];P(a,p[0]);let center=[.48,.70];for(let i=0;i<a.length-1;i++){let u=a[i],v=a[i+1];P([u,v,center],p[1+(i*3+n)%4])}if(n===3){for(let i=0;i<18;i++){let x=.20+seed(i+89)*.61,y=.42+seed(i+21)*.43;E(x,y,.018+seed(i)*.026,.025,p[0])}}if([1,2,7,9].includes(n))for(let i=0;i<4;i++)L([.19+i*.12,.86],[.32+i*.12,.45+i*.03],p[1],.012);if(n===4)P([[.43,.08],[.61,.15],[.62,.55],[.46,.69],[.32,.44]],p[4])}
 else if(b==='plant'){let count=[9,6,13,8,24,7,9,17,16,12][n];for(let i=0;i<count;i++){let q=seed(i+n*99),xx=.11+q*.78,yy=[.34,.26,.06,.1,.6,.10,.32,.03,.30,.06][n]+seed(i*4+n)*.25,stem=[.5,.93],tip=[xx,yy];if(n===4){E(xx,.65+seed(i+21)*.22,.11,.12,p[1+i%4]);continue}if(n===8){E(xx,.35+seed(i+21)*.20,.09,.065,p[1+i%4]);L([xx,.43],[xx+.025,.88],p[1],.007);continue}L(stem,tip,p[1],.015);if([2,7].includes(n)){P([stem,[xx-.025,yy+.1],tip,[xx+.055,yy+.21]],p[2+i%3]);continue}let leaf=n===1?.14:n===3?.065:n===5?.085:n===9?.04:.10;for(let j=0;j<(n===9?8:3);j++){let f=(j+1)/(n===9?9:4),x=.5+(xx-.5)*f,y=.93+(yy-.93)*f;P([[x,y],[x-leaf,y-.10],[x-leaf*.7,y-.16],[x,y-.10],[x+leaf,y-.15],[x+leaf,y-.07]],p[1+(i+j)%4])}E(xx,yy,leaf*.65,.065,p[4])}}
 else if(b==='cave'){let mat=[['#463631','#785743','#a37d5b','#c9a37a'],['#763a28','#ae5437','#d88355','#f1b285'],['#38434a','#667982','#91a5a7','#bcc5b8'],['#665831','#9a8844','#c2ad59','#dfce86'],['#422b20','#704a30','#a2774d','#cc9b6d'],['#494c48','#717c70','#a6a69a','#c9c6b7'],['#252d37','#48535d','#707e80','#a0a9a2'],['#25283b','#42445d','#6a6b88','#a5a1b1'],['#6c493d','#a57a60','#c99e82','#e5bc9f'],['#372821','#6c4932','#976e4c','#c49c6c']][n];let [d,m,l,h]=mat,voidc='#111a20';if(n===0){R(.12,.38,.76,.55,d);P([[.04,.42],[.48,.07],[.95,.42]],l);P([[.12,.4],[.48,.15],[.88,.4]],m);R(.39,.56,.24,.37,voidc);R(.20,.51,.13,.14,h);R(.69,.51,.13,.14,h)}else if(n===1||n===3||n===4){let yy=n===1?.55:.60;P([[.08,.38],[.65,.23],[.92,.45],[.88,.82],[.29,.95],[.08,.79]],m);E(.29,yy,.22,.33,d);E(.29,yy,.16,.24,l);E(.29,yy,.115,.18,voidc);for(let j=0;j<4;j++)L([.45,.34+j*.11],[.87,.41+j*.09],j%2?d:h,.013)}else if(n===2||n===6){P([[.04,.93],[.12,.44],[.36,.14],[.72,.19],[.93,.49],[.98,.94]],d);P([[.10,.9],[.19,.48],[.38,.23],[.68,.26],[.86,.52],[.91,.91]],m);E(.53,.75,.24,.30,voidc);R(.29,.76,.48,.19,voidc);for(let i=0;i<6;i++)L([.19+i*.11,.5],[.15+i*.13,.39],l,.03)}else if(n===5){R(.13,.12,.74,.84,d);R(.18,.18,.64,.78,m);R(.34,.45,.32,.51,voidc);E(.50,.45,.16,.18,voidc);for(let j=0;j<6;j++){R(.14,.13+j*.13,.18,.025,l);R(.68,.13+j*.13,.18,.025,l)}R(.09,.08,.83,.10,h)}else if(n===7){E(.5,.58,.38,.38,d);E(.48,.58,.33,.34,m);R(.33,.12,.34,.21,m);E(.50,.15,.24,.09,l);E(.50,.15,.16,.06,voidc);E(.5,.70,.16,.21,voidc);E(.28,.5,.035,.19,l)}else if(n===8){R(.07,.35,.86,.59,d);R(.12,.39,.76,.52,m);for(let x of [.30,.70]){E(x,.67,.16,.23,l);E(x,.67,.12,.17,voidc)}R(.08,.29,.84,.12,h)}else{P([[.02,.44],[.18,.89],[.74,.95],[.98,.42],[.60,.54]],d);P([[.07,.49],[.23,.83],[.72,.89],[.92,.49],[.60,.59]],m);L([.45,.63],[.40,.04],l,.045);P([[.42,.07],[.75,.35],[.47,.36]],h);for(let j=0;j<4;j++)L([.22,.69+j*.05],[.77,.7+j*.035],d,.013);E(.55,.72,.12,.11,voidc)}}
 let img=g.getImageData(0,0,W,H),a=img.data;for(let y=0;y<H;y++)for(let x=0;x<W;x++){let i=(y*W+x)*4;if(a[i+3]<110){a[i+3]=0;continue}a[i+3]=255;let v=seed(x*31+y*97+n*17),delta=v>.88?13:v<.12?-14:0;for(let k=0;k<3;k++)a[i+k]=Math.max(0,Math.min(255,a[i+k]+delta))}g.putImageData(img,0,0);if(nativeArt.size>500)nativeArt.clear();nativeArt.set(key,im);return im}
asset=function(c,x,y,w,h,id,pal,shadow=true){let b=baseId(id),n=variant(id);if(b==='gear'&&n===10){if(shadow)contact(c,x,y,w,h*.08,.33);let xx=x-w/2,yy=y-h*.65;pxRect(c,xx,yy,w,h*.65,'#30434c');pxRect(c,xx+w*.08,yy+h*.04,w*.84,h*.56,'#829a9a');for(let i=0;i<4;i++)for(let j=0;j<3;j++){let a=xx+w*(.18+i*.2),z=yy+h*(.12+j*.17);pxRect(c,a,z,w*.13,h*.11,'#ded2ad');pxRect(c,a+w*.04,z+h*.03,w*.05,h*.05,'#514f43')}return}if(!['wood','rock','plant','cave'].includes(b))return oldAsset(c,x,y,w,h,id,pal,shadow);if(shadow)contact(c,x,y,w,Math.max(2,h*.075),.36);let W=Math.max(8,Math.round(w)),H=Math.max(8,Math.round(h)),im=decorArt(b,n,W,H,tintPalette(pal,id));c.save();c.imageSmoothingEnabled=false;c.drawImage(im,Math.round(x-w/2),Math.round(y-h),w,h);c.restore()};
function drawMounted(c,w,h,decor,pal){let ids=decor.map(decorId).filter(mounted),has=n=>ids.some(id=>variant(id)===n),px=Math.max(1,Math.round(w/260));const R=(x,y,a,b,col)=>pxRect(c,x,y,a,b,col);const P=(pts,col)=>pxPoly(c,pts,col);const L=(a,b,col,th=1)=>pxLine(c,a[0],a[1],b[0],b[1],col,th);let dark='#172932',mid='#4c6570',lit='#a6c5cc',black='#101e29';
 if(has(10)){let x=w*.69;R(x-w*.025,0,w*.05,h*.31,dark);R(x-w*.017,0,w*.016,h*.29,mid);R(x-w*.029,h*.29,w*.058,h*.06,mid);for(let i=0;i<4;i++)R(x-w*.023+i*w*.013,h*.30,w*.006,h*.04,black);R(x+w*.045,0,w*.065,h*.04,mid);R(x+w*.06,h*.04,w*.035,h*.02,lit)}
 if(has(2)||has(8)){let x=w*.82,y=h*.23,r=w*.035;R(x+r*.28,0,r*.18,y,dark);R(x+r*.3,y-r*.46,r*.8,r*.9,'#263b46');R(x-r,y-r*.58,r*1.7,r*1.16,dark);R(x-r*.88,y-r*.45,r*1.4,r*.90,mid);R(x-r*.75,y-r*.36,r*.15,r*.72,lit);for(let j=0;j<4;j++)R(x-r*.44+j*r*.18,y-r*.34,Math.max(1,r*.07),r*.68,black);R(x-r*1.6,y-r*.23,r*.63,r*.46,dark);R(x-r*1.6,y-r*.19,r*.12,r*.35,lit)}
 if(has(3)){let x=w*.94,y=h*.27,hh=h*.44,ww=Math.max(w*.018,3);R(x-ww*.16,0,ww*.24,y,dark);for(let q of [.24,.76]){R(x-ww,y+hh*q,ww*2.2,Math.max(2,hh*.07),'#243944');R(x-ww*.6,y+hh*q,ww*1.2,Math.max(1,hh*.025),mid)}R(x-ww*.5,y,ww,hh,'#324752');R(x-ww*.33,y+hh*.13,ww*.66,hh*.81,'#7e9c9e');R(x-ww*.22,y+hh*.18,ww*.17,hh*.69,'#d2eeee');R(x-ww*.53,y,ww*1.06,hh*.15,black);R(x-ww*.15,y+hh*.055,Math.max(1,ww*.28),Math.max(1,hh*.045),'#e8a15d');for(let q=0;q<7;q++)R(x-ww*.25,y+hh*(.30+q*.077),ww*.5,Math.max(1,hh*.018),dark)}
 if(has(0)||has(4)||has(5)||has(9)){let x=w*.12;R(x,0,w*.023,h*.37,mid);R(x+w*.006,0,w*.006,h*.35,lit);R(x-w*.022,h*.35,w*.065,h*.055,dark);if(has(0)){R(x-w*.045,h*.08,w*.11,h*.15,dark);R(x-w*.035,h*.09,w*.088,h*.125,mid);for(let j=0;j<5;j++)R(x-w*.025+j*w*.015,h*.13,w*.007,h*.055,black)}}
 if(has(6)){let x=w*.045,y=h*.12;R(x,y,w*.018,h*.26,'#c4e0d9');R(x+w*.006,y+h*.07,w*.006,h*.18,'#d87568');for(let i=0;i<5;i++)R(x+w*.01,y+h*(.025+i*.045),w*.008,px,'#263e44')}
}
function drawFilterTop(c,x,y,fw,fh,dx,dy,decor){if(!decor.some(d=>decorId(d)==='gear-10'))return;let bx=x+fw*.65+dx*.65,by=y+dy*.84,bw=fw*.18,bh=fh*.16;let top=bh*.34;contact(c,bx+bw*.52,by+bh*.55,bw,Math.max(2,bh*.15),.29);polygon(c,[[bx,by],[bx+bw,by],[bx+bw,by+bh],[bx,by+bh]],'#273d4b','#7696a2',1);polygon(c,[[bx,by],[bx+bw,by],[bx+bw+dx*.24,by-top],[bx+dx*.24,by-top]],'#516776','#a0c0c5',1);polygon(c,[[bx+bw,by],[bx+bw+dx*.24,by-top],[bx+bw+dx*.24,by+bh-top],[bx+bw,by+bh]],'#182b39','#718e99',1);polygon(c,[[bx+bw*.13,by-top*.14],[bx+bw*.79,by-top*.14],[bx+bw*.79+dx*.14,by-top*.76],[bx+bw*.13+dx*.14,by-top*.76]],'#162832');for(let j=0;j<7;j++){let q=bx+bw*(.19+j*.09)+dx*.07;pxRect(c,q,by-top*.55,Math.max(2,bw*.062),Math.max(2,top*.38),'#b7a887');pxRect(c,q+bw*.022,by-top*.49,Math.max(1,bw*.018),Math.max(1,top*.16),'#504c40')}c.fillStyle='#829da4';c.fillRect(bx+bw*.08,by+bh*.16,bw*.84,Math.max(1,bh*.055));c.fillStyle='#83d8c9';c.fillRect(bx+bw*.79,by+bh*.28,Math.max(2,bw*.05),Math.max(2,bh*.08))}

module.exports={
  setPlatform(p){makeCanvas=p.makeCanvas},
  setFishImages(fish,turn){fishArt=fish||[];turnArt=turn||[]},
  scene,flatScene,portrait,pixelItem,drawPlacement,swimPose,maxSize,
  clearCaches(){causticCache.clear();envCache.clear();frontCache.clear();pxCache.clear();nativeArt.clear()},
};
