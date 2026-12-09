// Fish sprite atlases live in cloud storage (they are ~11 MB in total, far over the package limit).
// Each file is downloaded once and kept in the user data folder.
const config=require('../config.js');
const fs=wx.getFileSystemManager();
const pending={};
const pad=s=>String(s).padStart(2,'0');

function fetchFile(name){
  const local=`${wx.env.USER_DATA_PATH}/${name}`;
  try{fs.accessSync(local);return Promise.resolve(local)}catch(e){}
  if(pending[name])return pending[name];
  const p=new Promise((ok,no)=>wx.cloud.downloadFile({fileID:config.assetBase+name,
    success:r=>fs.saveFile({tempFilePath:r.tempFilePath,filePath:local,success:()=>ok(local),fail:()=>ok(r.tempFilePath)}),
    fail:no}));
  pending[name]=p;
  p.then(()=>{delete pending[name]},()=>{delete pending[name]});
  return p;
}
function loadImage(canvas,path){return new Promise((ok,no)=>{const im=canvas.createImage();im.onload=()=>ok(im);im.onerror=no;im.src=path})}

// Returns sparse arrays indexed by species, as render.setFishImages expects.
async function fishImages(canvas,s){
  const [a,b]=await Promise.all([fetchFile(`fish-${pad(s)}.webp`),fetchFile(`turn-${pad(s)}.webp`)]);
  const [fi,ti]=await Promise.all([loadImage(canvas,a),loadImage(canvas,b)]);
  const fish=[],turn=[];fish[s]=fi;turn[s]=ti;return {fish,turn};
}
module.exports={fishImages};
