// Fish sprite atlases (~11 MB in total, far over the package limit) are served from cloud storage.
// fileIDs come from the `assets` cloud function, which uploads them on first use. If config.assetBase
// is set to a cloud:// folder, that folder is used directly instead.
// Each file is downloaded once and kept in the user data folder.
const config=require('../config.js');
const fs=wx.getFileSystemManager();
const pending={},fileIds={};
const pad=s=>String(s).padStart(2,'0');
const useBase=config.assetBase&&!/YOUR_/.test(config.assetBase);

const hasLocal=n=>{try{fs.accessSync(`${wx.env.USER_DATA_PATH}/${n}`);return true}catch(e){return false}};
async function resolveIds(names){
  const need=names.filter(n=>!fileIds[n]&&!hasLocal(n));
  if(!need.length)return;
  if(useBase){need.forEach(n=>{fileIds[n]=config.assetBase+n});return}
  for(let i=0;i<need.length;i+=8){ // the function serves at most 8 names per call
    const r=await wx.cloud.callFunction({name:'assets',data:{names:need.slice(i,i+8)}});
    Object.assign(fileIds,r.result||{});
  }
}

function fetchFile(name){
  const local=`${wx.env.USER_DATA_PATH}/${name}`;
  try{fs.accessSync(local);return Promise.resolve(local)}catch(e){}
  if(pending[name])return pending[name];
  const p=new Promise((ok,no)=>{
    if(!fileIds[name])return no(new Error('no fileID for '+name));
    wx.cloud.downloadFile({fileID:fileIds[name],
      success:r=>fs.saveFile({tempFilePath:r.tempFilePath,filePath:local,success:()=>ok(local),fail:()=>ok(r.tempFilePath)}),
      fail:no});
  });
  pending[name]=p;
  p.then(()=>{delete pending[name]},()=>{delete pending[name]});
  return p;
}
function loadImage(canvas,path){return new Promise((ok,no)=>{const im=canvas.createImage();im.onload=()=>ok(im);im.onerror=no;im.src=path})}

// Returns sparse arrays indexed by species, as render.setFishImages expects.
async function fishImages(canvas,s){
  const names=[`fish-${pad(s)}.webp`,`turn-${pad(s)}.webp`];
  await resolveIds(names);
  const [a,b]=await Promise.all(names.map(fetchFile));
  const [fi,ti]=await Promise.all([loadImage(canvas,a),loadImage(canvas,b)]);
  const fish=[],turn=[];fish[s]=fi;turn[s]=ti;return {fish,turn};
}
// Local file paths of the still sprite atlas (no turn atlas) for several species, e.g. for the dex.
// onEach(s,path) is called as each one becomes available.
async function fishFiles(list,onEach){
  const names=list.map(s=>`fish-${pad(s)}.webp`);
  await resolveIds(names);
  await Promise.all(list.map((s,i)=>fetchFile(names[i]).then(p=>onEach&&onEach(s,p),e=>console.warn('[fish art]',s,e))));
}
// A single still atlas drawn onto a given canvas; sparse array indexed by species.
async function stillImage(canvas,s){
  const n=`fish-${pad(s)}.webp`;await resolveIds([n]);
  const im=await loadImage(canvas,await fetchFile(n));const fish=[];fish[s]=im;return fish;
}
module.exports={fishImages,fishFiles,stillImage};
