// Provider-layer tests: live API, local generators, no demo fallback, no secrets in client.
const {open,ok,done}=require('./h');const fs=require('fs');
const HTML=process.env.TN_HTML||require('path').resolve(__dirname,'../../public/index.html');
const ORIGIN='https://tn.test';
const cfg={settings:{},features:{bgremove:{endpoint:ORIGIN+'/api/image/remove-background',timeoutMs:1500}}};
async function session(routes){
 const s=await open();const pg=s.pg;
 await pg.addInitScript(c=>{Object.defineProperty(window,'TN_FEATURE_CONFIG',{get:()=>c,set:()=>{},configurable:true})},cfg); // test config wins over feature-config.js
 s.calls=[];
 await s.ctx.route(ORIGIN+'/**',async r=>{const u=new URL(r.request().url());s.calls.push(r.request().method()+' '+u.pathname);const h=routes[u.pathname];if(!h)return r.fulfill({status:404,body:'{}'});return h(r)});
 await pg.reload();await pg.waitForTimeout(400);
 await pg.evaluate(()=>{TN_API.auth.token=async()=>'test-token'});
 return s}
const J=(status,obj,h)=>r=>r.fulfill({status,contentType:'application/json',headers:h||{},body:JSON.stringify(obj)});
const run=(pg,f,i)=>pg.evaluate(async([f,i])=>{try{const r=await TN_API.run(f,i);return{ok:1,mode:r.mode,live:r.live,data:r.data,provider:r.provider}}catch(e){return{ok:0,code:e.code,status:e.status,retryAfter:e.retryAfter}}},[f,i]);
let calls0=0;
(async()=>{
 // 1. local generators stay local and are never used for API features
 let s=await session({});await s.pg.evaluate(()=>TN_API.register('handles',async i=>({text:'[local] '+i.text})));
 let r=await run(s.pg,'handles',{text:'hi'});
 ok('local generator: runs in the browser, live=false, no network',r.ok&&r.mode=='local'&&r.live===false&&r.data.text=='[local] hi'&&s.calls.length==0,[r,s.calls]);
 r=await run(s.pg,'nonexistent_feature',{text:'x'});ok('unknown feature errors cleanly (no fake data)',!r.ok&&r.code=='unknown_feature',r);
 await s.b.close();
 // 2. real call, live=true, request schema
 let body;s=await session({'/api/image/remove-background':async r=>{body=JSON.parse(r.request().postData());return J(200,{ok:true,data:{text:'হ্যালো',from:'en',to:'bn'},provider:'gemini'})(r)}});
 r=await run(s.pg,'bgremove',{text:'Hello',to:'bn'});
 ok('api mode: backend result used, live=true, provider reported',r.ok&&r.mode=='api'&&r.live===true&&r.provider=='gemini'&&r.data.text=='হ্যালো',r);
 ok('api mode: request schema {feature,input}',body&&body.feature=='bgremove'&&body.input.text=='Hello'&&body.input.to=='bn',body);
 await s.b.close();
 // 3. failures surface as errors: nothing replaces the API
 const cases=[['503 not_configured',{'/api/image/remove-background':J(503,{ok:false,error:{code:'not_configured'}})},'unavailable'],['404 (no backend deployed)',{},'unavailable'],['bad response shape',{'/api/image/remove-background':J(200,{hello:1})},'bad_response'],['non-JSON 200',{'/api/image/remove-background':r=>r.fulfill({status:200,body:'<html>'})},'bad_response'],['network failure',{'/api/image/remove-background':r=>r.abort()},'unavailable'],['timeout',{'/api/image/remove-background':async r=>{await new Promise(x=>setTimeout(x,2500));try{await r.fulfill({status:200,body:'{}'})}catch(e){}}},'timeout']];
 for(const [n,rt,code] of cases){s=await session(rt);await s.pg.evaluate(()=>TN_API.register('bgremove',async()=>({text:'FAKE'})));r=await run(s.pg,'bgremove',{text:'hi'});ok(n+': error '+code+', no substitute result',!r.ok&&r.code==code,r);await s.b.close()}
 // 4. errors that must surface (not silently masked by demo)
 s=await session({'/api/image/remove-background':J(429,{ok:false,error:{code:'rate_limited'}},{'Retry-After':'12','Access-Control-Expose-Headers':'Retry-After'})});r=await run(s.pg,'bgremove',{text:'hi'});
 ok('429 surfaces rate_limited with Retry-After',!r.ok&&r.code=='rate_limited'&&r.retryAfter==12,r);await s.b.close();
 s=await session({'/api/image/remove-background':J(413,{ok:false,error:{code:'too_large',message:'text exceeds'}})});r=await run(s.pg,'bgremove',{text:'hi'});
 ok('413/400 surfaces bad_request',!r.ok&&r.code=='bad_request',r);await s.b.close();
 // 6. no secrets / config exposure in the client
 const html=fs.readFileSync(HTML,'utf8'),pub=fs.readFileSync(require('path').resolve(__dirname,'../../public/feature-config.js'),'utf8');
 const noSecret=t=>!/GEMINI_API_KEY\s*[:=]\s*['"]|CLEARBACKDROP_API_KEY\s*[:=]\s*['"]|generativelanguage\.googleapis\.com|api\.remove\.bg|x-goog-api-key/i.test(t);
 ok('client HTML has no provider URLs, key names with values, or key headers',noSecret(html));
 const pubCode=pub.replace(/\/\*[\s\S]*?\*\//g,'');
 ok('feature-config.js has no secrets (comments stripped, code only)',noSecret(pub)&&!/apiKey|api_key|secret|token|AIza|Bearer/i.test(pubCode),pubCode);
 ok('feature-config.js: no demo/auto modes, and the Worker https base URL',!/mode:|demo:/.test(pubCode)&&/WORKER_API_URL='https:\/\/tachinick-api\.begumsohida446\.workers\.dev'/.test(pub)&&/RENDER_API_URL=('';|'https:\/\/[a-z0-9-]+\.onrender\.com';)/.test(pub)&&/apiBase:RENDER_API_URL\|\|WORKER_API_URL/.test(pub));
 ok('client HTML has no demo provider or demo fallback left',!/demoProvider|TN_DEMO|fallbackToDemo/.test(html));
 // 7. Firebase ID token handling (Authorization: Bearer <token>)
 let hdr,cred;s=await session({'/api/image/remove-background':async r=>{hdr=r.request().headers();return J(200,{ok:true,data:{text:'x'},provider:'gemini'})(r)}});
 r=await run(s.pg,'bgremove',{text:'hi'});ok('live request sends Authorization: Bearer <Firebase ID token>',r.ok&&r.mode=='api'&&hdr&&hdr.authorization=='Bearer test-token',hdr);
 ok('live request sends no cookies/credentials and no API key header',hdr&&!hdr.cookie&&!hdr['x-goog-api-key']&&!hdr['x-api-key'],hdr);
 await s.pg.evaluate(()=>{TN_API.auth.token=async()=>null});calls0=s.calls.length;
 r=await run(s.pg,'bgremove',{text:'hi'});ok('signed out: no request is sent, auth_required',!r.ok&&r.code=='auth_required'&&s.calls.length==calls0,[r,s.calls]);await s.b.close();
 s=await session({'/api/image/remove-background':J(401,{ok:false,error:{code:'unauthorized'}})});r=await run(s.pg,'bgremove',{text:'hi'});
 r=await run(s.pg,'bgremove',{text:'hi'});ok('server 401 (invalid/expired token): auth_required, no substitute result',!r.ok&&r.code=='auth_required',r);await s.b.close();
 s=await session({'/api/image/remove-background':J(403,{ok:false,error:{code:'x'}})});r=await run(s.pg,'bgremove',{text:'hi'});ok('403 surfaces forbidden (not masked)',!r.ok&&r.code=='forbidden',r);await s.b.close();
 // 8. apiBase: relative endpoints resolve against the configured Worker URL
 {const s2=await open();await s2.pg.addInitScript(c=>{Object.defineProperty(window,'TN_FEATURE_CONFIG',{get:()=>c,set:()=>{},configurable:true})},{settings:{apiBase:ORIGIN},features:{bgremove:{endpoint:'/api/image/remove-background',timeoutMs:1500}}});
  const seen=[];await s2.ctx.route(ORIGIN+'/**',async r=>{const u=new URL(r.request().url());seen.push(r.request().method()+' '+u.pathname);return J(200,{ok:true,data:{text:'viaBase'},provider:'gemini'})(r)});
  await s2.pg.reload();await s2.pg.waitForTimeout(400);await s2.pg.evaluate(()=>{TN_API.auth.token=async()=>'t'});
  const rr=await run(s2.pg,'bgremove',{text:'a'});ok('apiBase is used for the endpoint (cross-origin Worker)',rr.ok&&rr.data.text=='viaBase'&&seen.includes('POST /api/image/remove-background'),[rr,seen]);await s2.b.close()}
 done([]);
})().catch(e=>{console.error(e);process.exit(1)});
