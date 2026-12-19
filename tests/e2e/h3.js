// Fake Firebase world for Phase 3 cloud tests: the REAL page code runs, the Firebase CDN modules are replaced by in-memory fakes,
// and the "server" enforces tests/rules-model.js. This is a SIMULATION, not real Firebase.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const {allow}=require('../rules-model');
const HTML=process.env.TN_HTML||path.resolve(__dirname,'../../public/index.html');
const ORIGIN='https://tn.test',BASE='https://www.gstatic.com/firebasejs/12.15.0/';
const MOD={
'firebase-app.js':`export const getApps=()=>[];export const getApp=()=>({});export const initializeApp=c=>{(globalThis.__inits=globalThis.__inits||[]).push(c);return {c}};`,
'firebase-auth.js':`export const getAuth=()=>({get currentUser(){return globalThis.__user||null},authStateReady:async()=>{}});
export const onAuthStateChanged=(a,cb)=>{setTimeout(()=>cb(globalThis.__user||null),0);return()=>{}};export const getRedirectResult=async()=>null;
const nop=async()=>{};export const signOut=nop,signInWithPopup=nop,signInWithRedirect=nop,updateProfile=nop,sendPasswordResetEmail=nop,createUserWithEmailAndPassword=nop,signInWithEmailAndPassword=nop,sendEmailVerification=nop,deleteUser=nop,reauthenticateWithPopup=nop,setPersistence=nop;
export class GoogleAuthProvider{};export const browserLocalPersistence={},browserSessionPersistence={};`,
'firebase-storage.js':`export const getStorage=()=>({});export const ref=()=>({});export const uploadBytes=async()=>{};export const getDownloadURL=async()=>'';export const deleteObject=async()=>{};`,
'firebase-firestore.js':`const call=async o=>{const r=JSON.parse(await window.__dbop(JSON.stringify(Object.assign({uid:globalThis.__user?globalThis.__user.uid:null},o))));if(r.err){const e=new Error(r.err.msg);e.code=r.err.code;throw e}return r};
export const getFirestore=()=>({});export const doc=(db,...p)=>({path:p.join('/')});export const collection=(db,...p)=>({path:p.join('/'),col:true});export const serverTimestamp=()=>({__ts:1});
export const getDoc=async r=>{const x=await call({k:'get',path:r.path});return{exists:()=>x.exists,data:()=>x.data,id:r.path.split('/').pop()}};
export const setDoc=async(r,d)=>{await call({k:'set',path:r.path,data:d})};export const deleteDoc=async r=>{await call({k:'del',path:r.path})};
export const writeBatch=()=>{const ops=[];const b={set:(r,d)=>{ops.push({k:'set',path:r.path,data:d});return b},delete:r=>{ops.push({k:'del',path:r.path});return b},update:(r,d)=>{ops.push({k:'set',path:r.path,data:d});return b},commit:async()=>{await call({k:'batch',ops})}};return b};
export const onSnapshot=(r,cb)=>{setTimeout(()=>cb(r.col?{forEach(){},size:0,empty:true}:{exists:()=>false,data:()=>undefined}),0);return()=>{}};
export const getDocs=async()=>({forEach(){},size:0,empty:true}),updateDoc=async()=>{},query=(...a)=>a[0],where=()=>({}),orderBy=()=>({}),limit=()=>({}),runTransaction=async(db,fn)=>fn({get:async()=>({exists:()=>false,data:()=>undefined}),set(){},update(){},delete(){}}),arrayUnion=(...a)=>a,Timestamp={now:()=>({})};`
};
const rs=v=>JSON.parse(JSON.stringify(v));
function world(){
 const db=new Map(),log=[];let fail=null; /* fail: {code} forces next ops to throw (network simulation) */
 const resolve=d=>d&&JSON.parse(JSON.stringify(d,(k,v)=>v&&v.__ts?'TS':v));
 const handle=raw=>{const o=JSON.parse(raw),uid=o.uid;log.push({uid,k:o.k,path:o.path,ops:o.ops&&o.ops.map(x=>x.k+' '+x.path)});
  if(world.failNext){const f=world.failNext;world.failNext=null;return{err:{code:f,msg:f}}}
  const deny=()=>({err:{code:'permission-denied',msg:'Missing or insufficient permissions.'}});
  if(o.k=='get'){if(!allow(uid,o,db,db))return deny();const d=db.get(o.path);return{exists:d!==undefined,data:d===undefined?null:rs(d)}}
  const ops=o.k=='batch'?o.ops:[o],post=new Map(db);for(const x of ops){if(x.k=='set')post.set(x.path,resolve(x.data));else post.delete(x.path)}
  for(const x of ops){if(!allow(uid,{k:x.k,path:x.path,data:resolve(x.data)},db,post))return deny()}
  db.clear();post.forEach((v,k)=>db.set(k,v));return{ok:1}};
 return{db,log,handle}}
async function newPage(W,browser,uid,viewport,opt){opt=opt||{};const ctx=await browser.newContext({viewport:viewport||{width:1100,height:900},permissions:['clipboard-read','clipboard-write'],acceptDownloads:true});
 const pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await pg.exposeFunction('__dbop',async raw=>JSON.stringify(W.handle(raw)));
 await pg.addInitScript(([u,lang])=>{try{localStorage.setItem('tn_l',lang);localStorage.setItem('tn_p_bio','1');localStorage.setItem('tn_p_account','1');if(u)localStorage.setItem('tn_acct','1')}catch(e){}if(u)globalThis.__user={uid:u,email:u+'@example.com',displayName:u,providerData:[{providerId:'google.com'}]}},[uid,opt.lang||'en']);
 await pg.addInitScript(ls=>{try{for(const k in ls)localStorage.setItem(k,ls[k])}catch(e){}},opt.ls||{});
 await ctx.route('**/*',async r=>{const u=r.request().url();if(u.startsWith(ORIGIN+'/index.html')||u==ORIGIN+'/'){return r.fulfill({status:200,contentType:'text/html',body:fs.readFileSync(HTML,'utf8')})}
  if(u.startsWith(ORIGIN+'/feature-config.js'))return r.fulfill({status:200,contentType:'text/javascript',body:''});
  if(u.startsWith(BASE)){const f=u.slice(BASE.length).split('?')[0];const body=(opt.mod&&opt.mod[f])||MOD[f];if(body)return r.fulfill({status:200,contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body})}
  return r.abort()});
 await pg.goto(ORIGIN+'/index.html'+(opt.hash||''));await pg.waitForTimeout(500);
 const go=async h=>{await pg.evaluate(h=>{location.hash=h},h);await pg.waitForTimeout(300)};
 return{ctx,pg,errs,go}}
module.exports={MOD,world,newPage,launch:()=>chromium.launch(),ORIGIN};
