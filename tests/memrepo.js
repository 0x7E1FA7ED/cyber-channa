// In-memory stand-in for the cloud database, same interface as cloudfunctions/api/index.js repo.
function match(doc,q){return Object.entries(q||{}).every(([k,v])=>v&&typeof v==='object'&&'$gt' in v?doc[k]>v.$gt:doc[k]===v)}
module.exports=function memRepo(){
  const db={};const col=c=>db[c]||(db[c]=new Map());
  const clone=x=>x==null?null:JSON.parse(JSON.stringify(x));
  return {db,
    async get(c,id){return clone(col(c).get(id))},
    async set(c,id,d){col(c).set(id,clone(d))},
    async top(c,q,f,n){return [...col(c).values()].filter(d=>match(d,q)).sort((a,b)=>b[f]-a[f]).slice(0,n).map(clone)},
    async count(c,q){return [...col(c).values()].filter(d=>match(d,q)).length},
    async many(c,ids){return ids.map(id=>col(c).get(id)).filter(Boolean).map(clone)},
    async all(c,q){return [...col(c).values()].filter(d=>match(d,q)).map(clone)},
  };
};
