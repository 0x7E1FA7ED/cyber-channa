// Copy /shared into the mini program and the cloud function (each deploys on its own and can't require outside its folder).
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const cloudTargets=['cloudfunctions/api/shared','cloudfunctions/settlement/shared','cloudfunctions/reminder/shared'];
const targets=['miniprogram/core',...cloudTargets];
for(const f of ['data.js','rules.js','weekly-jobs.js','cloud-repo.js'])for(const t of (['data.js','rules.js'].includes(f)?targets:cloudTargets)){
  fs.mkdirSync(path.join(root,t),{recursive:true});
  fs.copyFileSync(path.join(root,'shared',f),path.join(root,t,f));
}
console.log('shared synced to',targets.join(', '));
