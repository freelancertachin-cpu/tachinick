// Provider-layer tests: Demo mode / API mode / Auto mode / fallback / DEMO badge / no secrets in client.
const {open,ok,done}=require('./h');const fs=require('fs');
const HTML=process.env.TN_HTML||require('path').resolve(__dirname,'../../public/index.html');
const ORIGIN='https://tn.test';
const cfg=mode=>({settings:{statusEndpoint:ORIGIN+'/api/status',statusTtlMs:0},features:{bgremove:{mode,endpoint:ORIGIN+'/api/image/remove-background',timeoutMs:1500},translator:{mode,endpoint:ORIGIN+'/api/ai/translate',timeoutMs:1500}}});
async function session(mode,routes){
 const s=await open();const pg=s.pg;
 await pg.addInitScript(c=>{Object.defineProperty(window,'TN_FEATURE_CONFIG',{get:()=>c,set:()=>{},configurable:true})},cfg(mode)); // test config wins over feature-config.js
 s.calls=[];
 await s.ctx.route(ORIGIN+'/**',async r=>{const u=new URL(r.request().url());s.calls.push(r.request().method()+' '+u.pathname);const h=routes[u.pathname];if(!h)return r.fulfill({status:404,body:'{}'});return h(r)});
 await pg.reload();await pg.waitForTimeout(400);
 await pg.evaluate(()=>{TN_API.auth.token=async()=>'test-token';TN_API.register('bgremove',async i=>({text:'[demo] '+i.text}));TN_API.register('translator',async i=>({text:'[demo-w] '+i.text}))});
 return s}
const J=(status,obj,h)=>r=>r.fulfill({status,contentType:'application/json',headers:h||{},body:JSON.stringify(obj)});
const run=(pg,f,i)=>pg.evaluate(async([f,i])=>{try{const r=await TN_API.run(f,i);return{ok:1,mode:r.mode,live:r.live,fellBack:r.fellBack,reason:r.reason,data:r.data,provider:r.provider}}catch(e){return{ok:0,code:e.code,status:e.status,retryAfter:e.retryAfter}}},[f,i]);
let calls0=0;
(async()=>{
 // 1. demo mode: never touches the network, badge shown, not live
 let s=await session('demo',{});let r=await run(s.pg,'bgremove',{text:'hi'});
 ok('demo mode: result from demo provider, live=false',r.ok&&r.mode=='demo'&&r.live===false&&r.data.text=='[demo] hi'&&!r.fellBack,r);
 ok('demo mode: zero network calls to backend',s.calls.length==0,s.calls);
 ok('demo mode: DEMO badge rendered',await s.pg.evaluate(()=>/>DEMO</.test(TN_API.badge('demo'))));
 ok('api mode badge is empty (label removed)',await s.pg.evaluate(()=>TN_API.badge('api')===''));
 r=await run(s.pg,'nonexistent_feature',{text:'x'});ok('unregistered demo feature errors cleanly (no fake data)',!r.ok&&r.code=='no_demo',r);
 await s.b.close();
 // 2. api mode: real call, live=true, no badge, request schema
 let body;s=await session('api',{'/api/image/remove-background':async r=>{body=JSON.parse(r.request().postData());return J(200,{ok:true,data:{text:'হ্যালো',from:'en',to:'bn'},provider:'gemini'})(r)}});
 r=await run(s.pg,'bgremove',{text:'Hello',to:'bn'});
 ok('api mode: backend result used, live=true, provider reported',r.ok&&r.mode=='api'&&r.live===true&&r.provider=='gemini'&&r.data.text=='হ্যালো'&&!r.fellBack,r);
 ok('api mode: request schema {feature,input}',body&&body.feature=='bgremove'&&body.input.text=='Hello'&&body.input.to=='bn',body);
 await s.b.close();
 // 3. api mode without key/backend: 503 / 404 / network error / timeout / bad shape -> fall back to demo, no crash
 const cases=[['503 not_configured',{'/api/image/remove-background':J(503,{ok:false,error:{code:'not_configured'}})}],['404 (no backend deployed)',{}],['bad response shape',{'/api/image/remove-background':J(200,{hello:1})}],['non-JSON 200',{'/api/image/remove-background':r=>r.fulfill({status:200,body:'<html>'})}],['network failure',{'/api/image/remove-background':r=>r.abort()}],['timeout',{'/api/image/remove-background':async r=>{await new Promise(x=>setTimeout(x,2500));try{await r.fulfill({status:200,body:'{}'})}catch(e){}}}]];
 for(const [n,rt] of cases){s=await session('api',rt);r=await run(s.pg,'bgremove',{text:'hi'});ok('api mode, '+n+': falls back to demo (fellBack, DEMO shown)',r.ok&&r.mode=='demo'&&r.fellBack===true&&r.live===false,r);await s.b.close()}
 // 4. errors that must surface (not silently masked by demo)
 s=await session('api',{'/api/image/remove-background':J(429,{ok:false,error:{code:'rate_limited'}},{'Retry-After':'12','Access-Control-Expose-Headers':'Retry-After'})});r=await run(s.pg,'bgremove',{text:'hi'});
 ok('429 surfaces rate_limited with Retry-After (no silent demo)',!r.ok&&r.code=='rate_limited'&&r.retryAfter==12,r);await s.b.close();
 s=await session('api',{'/api/image/remove-background':J(413,{ok:false,error:{code:'too_large',message:'text exceeds'}})});r=await run(s.pg,'bgremove',{text:'hi'});
 ok('413/400 surfaces bad_request',!r.ok&&r.code=='bad_request',r);await s.b.close();
 // 5. auto mode follows /api/status
 s=await session('auto',{'/api/status':J(200,{ok:true,features:{bgremove:true,translator:false}}),'/api/image/remove-background':J(200,{ok:true,data:{text:'ok'},provider:'gemini'}),'/api/ai/translate':J(200,{ok:true,data:{text:'SHOULD-NOT-BE-CALLED'},provider:'gemini'})});
 r=await run(s.pg,'bgremove',{text:'a'});ok('auto: status says live -> api',r.ok&&r.mode=='api',r);
 r=await run(s.pg,'translator',{text:'a'});ok('AI text tool ignores a not-live status and never uses demo output',r.ok&&r.mode=='api'&&!r.fellBack,r);await s.b.close();
 s=await session('auto',{});r=await run(s.pg,'bgremove',{text:'a'});ok('auto: status endpoint missing -> demo, no crash',r.ok&&r.mode=='demo',r);await s.b.close();
 s=await session('auto',{'/api/status':r=>r.fulfill({status:200,body:'garbage'})});r=await run(s.pg,'bgremove',{text:'a'});ok('auto: garbage status -> demo',r.ok&&r.mode=='demo',r);await s.b.close();
 // 6. no secrets / config exposure in the client
 const html=fs.readFileSync(HTML,'utf8'),pub=fs.readFileSync(require('path').resolve(__dirname,'../../public/feature-config.js'),'utf8');
 const noSecret=t=>!/GEMINI_API_KEY\s*[:=]\s*['"]|CLEARBACKDROP_API_KEY\s*[:=]\s*['"]|generativelanguage\.googleapis\.com|api\.remove\.bg|x-goog-api-key/i.test(t);
 ok('client HTML has no provider URLs, key names with values, or key headers',noSecret(html));
 const pubCode=pub.replace(/\/\*[\s\S]*?\*\//g,'');
 ok('feature-config.js has no secrets (comments stripped, code only)',noSecret(pub)&&!/apiKey|api_key|secret|token|AIza|Bearer/i.test(pubCode),pubCode);
 ok('feature-config.js: AI text features are "api", bgremove is "auto" and the Worker https base URL',/translator:\{mode:'api'/.test(pub)&&/writer:\{mode:'api'/.test(pub)&&/hashtags:\{mode:'api'/.test(pub)&&/bgremove:\{mode:'auto'/.test(pub)&&/apiBase:'https:\/\/tachinick-api\.begumsohida446\.workers\.dev'/.test(pub));
 // 7. Firebase ID token handling (Authorization: Bearer <token>)
 let hdr,cred;s=await session('api',{'/api/image/remove-background':async r=>{hdr=r.request().headers();return J(200,{ok:true,data:{text:'x'},provider:'gemini'})(r)}});
 r=await run(s.pg,'bgremove',{text:'hi'});ok('live request sends Authorization: Bearer <Firebase ID token>',r.ok&&r.mode=='api'&&hdr&&hdr.authorization=='Bearer test-token',hdr);
 ok('live request sends no cookies/credentials and no API key header',hdr&&!hdr.cookie&&!hdr['x-goog-api-key']&&!hdr['x-api-key'],hdr);
 await s.pg.evaluate(()=>{TN_API.auth.token=async()=>null});calls0=s.calls.length;
 r=await run(s.pg,'bgremove',{text:'hi'});ok('signed out: no request is sent, falls back to the labelled demo with reason auth_required',r.ok&&r.mode=='demo'&&r.fellBack===true&&r.reason=='auth_required'&&s.calls.length==calls0,[r,s.calls]);await s.b.close();
 s=await session('api',{'/api/image/remove-background':J(401,{ok:false,error:{code:'unauthorized'}})});r=await run(s.pg,'bgremove',{text:'hi'});
 ok('server 401 (invalid/expired token): falls back to labelled demo with reason auth_required',r.ok&&r.mode=='demo'&&r.fellBack&&r.reason=='auth_required',r);await s.b.close();
 s=await session('api',{'/api/image/remove-background':J(403,{ok:false,error:{code:'x'}})});r=await run(s.pg,'bgremove',{text:'hi'});ok('403 surfaces forbidden (not masked)',!r.ok&&r.code=='forbidden',r);await s.b.close();
 // 8. apiBase: relative endpoints resolve against the configured Worker URL, status too
 {const s2=await open();await s2.pg.addInitScript(c=>{Object.defineProperty(window,'TN_FEATURE_CONFIG',{get:()=>c,set:()=>{},configurable:true})},{settings:{apiBase:ORIGIN,statusEndpoint:'/api/status',statusTtlMs:0},features:{bgremove:{mode:'auto',endpoint:'/api/image/remove-background',timeoutMs:1500}}});
  const seen=[];await s2.ctx.route(ORIGIN+'/**',async r=>{const u=new URL(r.request().url());seen.push(r.request().method()+' '+u.pathname);if(u.pathname=='/api/status')return J(200,{ok:true,features:{bgremove:true}})(r);return J(200,{ok:true,data:{text:'viaBase'},provider:'gemini'})(r)});
  await s2.pg.reload();await s2.pg.waitForTimeout(400);await s2.pg.evaluate(()=>{TN_API.auth.token=async()=>'t';TN_API.register('bgremove',async()=>({text:'demo'}))});
  const rr=await run(s2.pg,'bgremove',{text:'a'});ok('apiBase is used for /api/status and the endpoint (cross-origin Worker)',rr.ok&&rr.mode=='api'&&rr.data.text=='viaBase'&&seen.includes('GET /api/status')&&seen.includes('POST /api/image/remove-background'),[rr,seen]);await s2.b.close()}
 done([]);
})().catch(e=>{console.error(e);process.exit(1)});
