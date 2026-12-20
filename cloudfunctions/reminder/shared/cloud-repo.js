function createRepo(db) {
  const command = db.command;
  const missingCollection = e => /-502005|COLLECTION_NOT_EXIST|collection not exist/i.test(String(e && (e.errCode || '') + ' ' + (e.errMsg || e.message || '')));
  const where = q => Object.fromEntries(Object.entries(q || {}).map(([k,v]) => [k, v && typeof v === 'object' && '$gt' in v ? command.gt(v.$gt) : v]));
  const withoutId = ({_id,...data}) => data;
  const repo = {
    async get(c,id) {
      try { const r = await db.collection(c).doc(id).get(); return r.data ? withoutId(r.data) : null; }
      catch(e) { if (missingCollection(e)) return null; throw e; }
    },
    async set(c,id,data) {
      try { await db.collection(c).doc(id).set({data:withoutId(data)}); }
      catch(e) { if (!missingCollection(e)) throw e; await db.createCollection(c).catch(()=>{}); await db.collection(c).doc(id).set({data:withoutId(data)}); }
    },
    async update(c,id,data) { await db.collection(c).doc(id).update({data}); },
    async top(c,q,f,n) { try { return (await db.collection(c).where(where(q)).orderBy(f,'desc').limit(n).get()).data; } catch(e) { if(missingCollection(e)) return []; throw e; } },
    async count(c,q) { try { return (await db.collection(c).where(where(q)).count()).total; } catch(e) { if(missingCollection(e)) return 0; throw e; } },
    async many(c,ids) { const out=[]; for(let i=0;i<ids.length;i+=100) { try { out.push(...(await db.collection(c).where({_id:command.in(ids.slice(i,i+100))}).limit(100).get()).data); } catch(e) { if(!missingCollection(e)) throw e; } } return out; },
    async all(c,q) { const out=[]; for(let skip=0;;skip+=100) { try { const r=await db.collection(c).where(where(q)).orderBy('_id','asc').skip(skip).limit(100).get(); out.push(...r.data); if(r.data.length<100) break; } catch(e) { if(!missingCollection(e)) throw e; break; } } return out; },
    async transaction(work, collections=[]) {
      let result;
      const run=()=>db.runTransaction(async transaction => {
        const tx = {...repo,
          async get(c,id) { const r=await transaction.collection(c).doc(id).get(); return r.data ? withoutId(r.data) : null; },
          async set(c,id,data) { await transaction.collection(c).doc(id).set({data:withoutId(data)}); },
          async update(c,id,data) { await transaction.collection(c).doc(id).update({data}); },
        };
        result = await work(tx);
      });
      try { await run(); }
      catch(e) {
        if(!missingCollection(e)||!collections.length) throw e;
        for(const c of collections) await db.createCollection(c).catch(()=>{});
        await run();
      }
      return result;
    },
  };
  return repo;
}
module.exports = {createRepo};
