// Serves fish sprite atlases. The webp files ship inside this function; on first request each one is
// uploaded to cloud storage (channa/fish/<name>) and its fileID cached in the `assets` collection.
// The mini program then downloads by fileID, so no manual storage upload is needed.
const cloud=require('wx-server-sdk');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
const fs=require('fs'),path=require('path');
const db=cloud.database();
const valid=n=>/^(fish|turn)-\d{2}\.webp$/.test(n)&&fs.existsSync(path.join(__dirname,'fish',n));

async function cached(n){try{return (await db.collection('assets').doc(n).get()).data.fileID}catch(e){return null}}
async function remember(n,fileID){
  try{await db.collection('assets').doc(n).set({data:{fileID}})}
  catch(e){try{await db.createCollection('assets')}catch(_){}await db.collection('assets').doc(n).set({data:{fileID}})}
}

exports.main=async(event)=>{
  const names=[...new Set((event&&event.names)||[])].filter(valid).slice(0,8);
  const out={};
  for(const n of names){
    let id=await cached(n);
    if(!id){
      const r=await cloud.uploadFile({cloudPath:'channa/fish/'+n,fileContent:fs.readFileSync(path.join(__dirname,'fish',n))});
      id=r.fileID;await remember(n,id);
    }
    out[n]=id;
  }
  return out;
};
