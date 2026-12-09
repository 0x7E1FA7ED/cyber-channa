// Copy /shared into the mini program and the cloud function (each deploys on its own and can't require outside its folder).
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const targets=['miniprogram/core','cloudfunctions/api/shared'];
for(const f of ['data.js','rules.js'])for(const t of targets){
  fs.mkdirSync(path.join(root,t),{recursive:true});
  fs.copyFileSync(path.join(root,'shared',f),path.join(root,t,f));
}
console.log('shared synced to',targets.join(', '));
