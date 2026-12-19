// E-3 regression (client side). Runs the REAL page with an in-memory fake Firebase (SIMULATED, not the Emulator), signs a user in,
// lets the real sync engine run, and RECORDS every Firestore write the client makes. The recording is saved to
// $TN_WRITES_OUT (default tests/e2e/out/client-writes.json) and then REPLAYED against the real rules in the real Firestore Emulator
// by emulator-tests/06-client-contract.test.mjs. This file itself checks only the client's behaviour (shape of writes, pulls, deletes).
const fs=require('fs'),path=require('path');
const {newPage,launch}=require('./h3');
const res=[];let fails=0;const ok=(n,c,x)=>{if(!c)fails++;res.push((c?'PASS ':'FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x):''))};
const FS=`
const store=new Map(),listeners=[];globalThis.__store=store;
const rec=o=>window.__rec(JSON.stringify(o));
const wire=v=>{if(v&&v.__ts)return{__ts:1};if(v instanceof Date)return{__date:v.getTime()};if(Array.isArray(v))return v.map(wire);if(v&&typeof v=='object'){const o={};for(const k in v)o[k]=wire(v[k]);return o}return v};
const live=v=>{if(v&&v.__ts)return new Date();if(Array.isArray(v))return v.map(live);if(v instanceof Date)return v;if(v&&typeof v=='object'){const o={};for(const k in v)o[k]=live(v[k]);return o}return v};
const snapDoc=p=>({exists:()=>store.has(p),data:()=>store.has(p)?store.get(p):undefined,id:p.split('/').pop()});
const kids=c=>[...store.keys()].filter(k=>k.startsWith(c+'/')&&k.slice(c.length+1).indexOf('/')<0);
const snapCol=c=>{const ds=kids(c).map(k=>snapDoc(k));return{forEach:f=>ds.forEach(f),size:ds.length,empty:!ds.length,docs:ds}};
const notify=()=>listeners.slice().forEach(l=>{try{l.cb(l.r.col?snapCol(l.r.path):snapDoc(l.r.path))}catch(e){}});
const put=(p,d,merge)=>{const v=live(d);store.set(p,merge&&store.has(p)?Object.assign({},store.get(p),v):v)};
export const getFirestore=()=>({});export const doc=(db,...p)=>({path:p.join('/')});export const collection=(db,...p)=>({path:p.join('/'),col:true});
export const serverTimestamp=()=>({__ts:1});
export const getDoc=async r=>snapDoc(r.path);
export const setDoc=async(r,d,o)=>{rec({k:'set',path:r.path,data:wire(d),merge:!!(o&&o.merge)});put(r.path,d,o&&o.merge);notify()};
export const deleteDoc=async r=>{rec({k:'del',path:r.path});store.delete(r.path);notify()};
export const writeBatch=()=>{const ops=[];const b={set:(r,d,o)=>{ops.push({k:'set',path:r.path,data:wire(d),merge:!!(o&&o.merge)});return b},delete:r=>{ops.push({k:'del',path:r.path});return b},update:(r,d)=>{ops.push({k:'set',path:r.path,data:wire(d),merge:true});return b},commit:async()=>{rec({k:'batch',ops});for(const x of ops){if(x.k=='set')put(x.path,x.data,x.merge);else store.delete(x.path)}notify()}};return b};
export const onSnapshot=(r,cb)=>{const l={r,cb};listeners.push(l);setTimeout(()=>cb(r.col?snapCol(r.path):snapDoc(r.path)),0);return()=>{const i=listeners.indexOf(l);if(i>=0)listeners.splice(i,1)}};
export const runTransaction=async(db,fn)=>{const ops=[];const out=await fn({get:async r=>snapDoc(r.path),set(r,d,o){ops.push({k:'set',path:r.path,data:wire(d),merge:!!(o&&o.merge)});return this},update(r,d){ops.push({k:'set',path:r.path,data:wire(d),merge:true});return this},delete(r){ops.push({k:'del',path:r.path});return this}});rec({k:'tx',ops});for(const x of ops){if(x.k=='set')put(x.path,x.data,x.merge);else store.delete(x.path)}notify();return out};
export const getDocs=async r=>snapCol(r.path),updateDoc=async()=>{},query=(...a)=>a[0],where=()=>({}),orderBy=()=>({}),limit=()=>({});
`;
(async()=>{
 const rows=[],b=await launch(),{MOD}=require('./h3'),HTML=process.env.TN_HTML||path.resolve(__dirname,'../../public/index.html'),ORIGIN='https://tn.test',BASE='https://www.gstatic.com/firebasejs/12.15.0/';
 // start a signed-in page; `seed` is JS source run inside the fake store before the page starts (simulates data already in the cloud)
 const start=async(ls,seed)=>{const ctx=await b.newContext({viewport:{width:1100,height:900}}),pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.exposeFunction('__rec',j=>{rows.push(JSON.parse(j))});
  await pg.addInitScript(ls=>{try{localStorage.setItem('tn_l','en');localStorage.setItem('tn_p_bio','1');localStorage.setItem('tn_p_account','1');localStorage.setItem('tn_acct','1');for(const k in ls)localStorage.setItem(k,ls[k])}catch(e){}globalThis.__user={uid:'u1',email:'u1@example.com',displayName:'Test User',providerData:[{providerId:'google.com'}]}},ls||{});
  const fsMod=FS.replace('globalThis.__store=store;','globalThis.__store=store;'+(seed||''));
  await ctx.route('**/*',async r=>{const u=r.request().url();if(u.startsWith(ORIGIN+'/index.html')||u==ORIGIN+'/')return r.fulfill({status:200,contentType:'text/html',body:fs.readFileSync(HTML,'utf8')});if(u.startsWith(ORIGIN+'/feature-config.js'))return r.fulfill({status:200,contentType:'text/javascript',body:''});if(u.startsWith(BASE)){const f=u.slice(BASE.length).split('?')[0];const body=f=='firebase-firestore.js'?fsMod:MOD[f];if(body)return r.fulfill({status:200,contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body})}return r.abort()});
  await pg.goto(ORIGIN+'/index.html');await pg.waitForTimeout(3000);return{ctx,pg,errs}};
 const store=pg=>pg.evaluate(()=>{const o={};for(const [k,v] of globalThis.__store)o[k]=JSON.parse(JSON.stringify(v));return o});
 // ---- Scenario A: first sign-in with local data (new user, empty cloud)
 const A=await start({tn_f:JSON.stringify(['alpha','beta বাংলা']),tn_h:JSON.stringify(['h one','h two','h three']),tn_card:JSON.stringify({tpl:'pro',name:'Test'}),tn_brand:JSON.stringify({name:'Brand',pal:['#112233','#223344','#334455','#445566','#556677']})});
 let st=await store(A.pg);const keys=Object.keys(st);
 ok('A: user document created',!!st['users/u1'],keys);
 const ALLOWED=['displayName','email','photoURL','createdAt','updatedAt'];
 ok('A: user document has only keys the rules allow',!!st['users/u1']&&Object.keys(st['users/u1']).every(k=>ALLOWED.includes(k)),st['users/u1']&&Object.keys(st['users/u1']));
 ok('A: user document has no historyItems / uid / provider / lastLoginAt / schema',!!st['users/u1']&&!['historyItems','historyUpdatedAt','uid','provider','lastLoginAt','schema'].some(k=>k in st['users/u1']));
 ok('A: no null values in the user document',!!st['users/u1']&&Object.values(st['users/u1']).every(v=>v!==null));
 const fav=keys.filter(k=>/^users\/u1\/savedItems\/[^/]+$/.test(k)),his=keys.filter(k=>/^users\/u1\/history\/[^/]+$/.test(k));
 ok('A: 2 favourites written to savedItems',fav.length==2,fav);
 ok('A: 3 history entries written to the history subcollection',his.length==3,his);
 ok('A: every savedItems/history doc has only {type,value,label,createdAt} with type+value strings',[...fav,...his].every(k=>{const d=st[k];return Object.keys(d).every(x=>['type','value','label','createdAt'].includes(x))&&typeof d.type=='string'&&typeof d.value=='string'&&'createdAt' in d}));
 ok('A: favourite type is "favorite" and history type is "history"',fav.every(k=>st[k].type=='favorite')&&his.every(k=>st[k].type=='history'));
 ok('A: favourite values are the local texts',JSON.stringify(fav.map(k=>st[k].value).sort())==JSON.stringify(['alpha','beta বাংলা'].sort()));
 ok('A: identity card and brand kit written to identityProjects',!!st['users/u1/identityProjects/identity-card']&&!!st['users/u1/identityProjects/brand-kit'],keys);
 ok('A: no legacy field names (text/createdAtMs) are written',[...fav,...his].every(k=>!('text' in st[k])&&!('createdAtMs' in st[k])));
 ok('A: no page errors',A.errs.length==0,A.errs);
 // ---- Scenario B: remove one favourite locally -> exactly that cloud doc is deleted
 await A.pg.evaluate(()=>{favs=favs.filter(t=>t!='alpha');jset('tn_f',favs);tnChanged('favs')});await A.pg.waitForTimeout(2500);
 st=await store(A.pg);ok('B: removing a favourite deletes exactly one savedItems doc',Object.keys(st).filter(k=>/savedItems\//.test(k)).length==1,Object.keys(st));
 // ---- Scenario C: new device, empty local; cloud already holds new-shape AND legacy-shape docs
 const C=await start({},"store.set('users/u1/savedItems/n1',{type:'favorite',value:'from-new-shape',createdAt:new Date(2000)});store.set('users/u1/savedItems/l1',{text:'from-legacy-shape',createdAtMs:1000});store.set('users/u1/history/n2',{type:'history',value:'hist-new',createdAt:new Date(3000)});");
 const lf=await C.pg.evaluate(()=>JSON.parse(localStorage.getItem('tn_f')||'[]')),lh=await C.pg.evaluate(()=>JSON.parse(localStorage.getItem('tn_h')||'[]'));
 ok('C: new-shape favourite is pulled into the local list',lf.includes('from-new-shape'),lf);
 ok('C: legacy-shape favourite ({text,createdAtMs}) is still read and kept',lf.includes('from-legacy-shape'),lf);
 ok('C: new-shape history entry is pulled into the local history',lh.includes('hist-new'),lh);
 const st2=await store(C.pg);ok('C: the legacy doc is not deleted or rewritten',!!st2['users/u1/savedItems/l1']&&'text' in st2['users/u1/savedItems/l1'],st2['users/u1/savedItems/l1']);
 ok('C: no page errors',C.errs.length==0,C.errs);
 const out=process.env.TN_WRITES_OUT||path.resolve(__dirname,'out/client-writes.json');fs.mkdirSync(path.dirname(out),{recursive:true});
 // only scenarios A and B are replayed against the Emulator (they are the writes of the current client); C writes are included too
 fs.writeFileSync(out,JSON.stringify(rows,null,1));
 ok('recorded client write operations (non-empty)',rows.length>0,rows.length);
 console.log(res.join('\n'));console.log(`\nrecorded ${rows.length} client write operations -> ${out}`);console.log(fails?`\n${fails} FAILED`:'\nALL PASSED');await b.close();process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(2)});
