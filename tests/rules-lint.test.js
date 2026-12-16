// STATIC consistency check between firestore.rules.proposed and tests/rules-model.js, plus SIMULATED checks of the model's slugs-create logic (D-1).
// This is NOT the Firebase Emulator and does not execute the rules; nothing here proves Firebase behaviour.
const fs=require('fs'),m=require('./rules-model');const r=fs.readFileSync(__dirname+'/../firestore.rules.proposed','utf8').replace(/^\/\/.*$/gm,'');
let p=0,f=0;const ok=(n,c)=>{c?p++:f++;console.log((c?'PASS ':'FAIL ')+n)};
const list=s=>(s.match(/\[([^\]]*)\]/)||[,''])[1].split(',').map(x=>x.trim().replace(/'/g,'')).filter(Boolean);
const res=list(r.slice(r.indexOf('!(s in')));ok('reserved slug list in rules equals the model/client list',JSON.stringify(res.sort())==JSON.stringify(['admin','api','settings','login','studio','u','help','about','privacy','terms','developer','projects'].sort()));
const keys=list(r.slice(r.indexOf("d.keys().hasOnly")));ok('public field allow-list in rules equals the model',JSON.stringify(keys)==JSON.stringify(['v','slug','name','bio','avatar','theme','links','publishedAt']));
ok('rules regex equals model regex',r.includes("'^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'"));
ok('slugs: no get/list',/match \/slugs\/\{slug\}\s*\{\s*allow get, list: if false;/.test(r));
ok('publicPages: list denied, get open',/allow get: if true;\s*allow list: if false;/.test(r));
ok('publicPages writes require slug ownership via getAfter and validPage',/getAfter\(.*slugs\/\$\(slug\)\)\.data\.uid == request\.auth\.uid\s*&& validPage/.test(r));
ok('deletes require ownership',(r.match(/allow delete: if signedIn\(\)/g)||[]).length==2);
ok('no wildcard allow-all rule',!/allow [a-z, ]+: if true/.test(r.replace('allow get: if true;','')));
ok('model sanity: model rejects unclaimed page',!m.allow('u',{k:'set',path:'publicPages/abc-def',data:{}},new Map(),new Map()));
ok('linkOk: exactly {t,u}, title 1-40, url<=2048, https-only regex',/function linkOk/.test(r)&&/l\.keys\(\)\.hasOnly\(\['t','u'\]\)/.test(r)&&/l\.t\.size\(\) <= 40/.test(r)&&/l\.u\.size\(\) <= 2048/.test(r)&&r.includes("matches('^https://"));
ok('every list index 0..11 is validated explicitly',[...Array(12).keys()].every(i=>r.includes(`d.links.size() <= ${i} || linkOk(d.links[${i}])`))&&!r.includes('linkOk(d.links[12])'));
ok('publishedAt is bound to request.time and all fields are required',/d\.publishedAt == request\.time/.test(r)&&/d\.keys\(\)\.hasAll/.test(r));
ok('avatar restricted to empty or png/jpeg/webp data URL',/d\.avatar == ''/.test(r)&&/data:image\/\(jpeg\|png\|webp\)/.test(r));
ok('slug delete requires the public page to be gone (existsAfter)',/existsAfter\(\/databases\/\$\(database\)\/documents\/publicPages\/\$\(slug\)\)/.test(r));

// ---- D-1: slugs create requires createdAt == request.time ----
// (1) STATIC TEXT checks of the slugs create statement in firestore.rules.proposed (not executed by any Firebase tool).
const sc=(r.match(/match \/slugs\/\{slug\}\s*\{[\s\S]*?allow create:([\s\S]*?);\s*allow update/)||[,''])[1];
ok('D-1 rules text: slugs create has hasOnly([uid,createdAt])',/request\.resource\.data\.keys\(\)\.hasOnly\(\['uid','createdAt'\]\)/.test(sc));
ok('D-1 rules text: slugs create has hasAll([uid,createdAt])',/request\.resource\.data\.keys\(\)\.hasAll\(\['uid','createdAt'\]\)/.test(sc));
ok('D-1 rules text: slugs create requires uid == request.auth.uid',/request\.resource\.data\.uid == request\.auth\.uid/.test(sc));
ok('D-1 rules text: slugs create requires createdAt == request.time',/request\.resource\.data\.createdAt == request\.time/.test(sc));
ok('D-1 rules text: slugs create still requires signedIn() and slugOk(slug)',/signedIn\(\)/.test(sc)&&/slugOk\(slug\)/.test(sc));
ok('D-1 rules text: slugs update stays denied, get/list stay denied',/allow update: if false;/.test(r)&&/match \/slugs\/\{slug\}\s*\{\s*allow get, list: if false;/.test(r));
// (2) SIMULATED MODEL checks of tests/rules-model.js. They show only that the hand-written model matches the intended rule; they are NOT the Firebase Emulator and do not prove Firebase behaviour.
const claim=(data,uid='u1',pre=new Map())=>m.allow(uid,{k:'set',path:'slugs/my-page',data},pre,new Map());
ok('D-1 model: valid claim {uid, createdAt: server timestamp} is allowed',claim({uid:'u1',createdAt:'TS'})===true);
ok('D-1 model: missing createdAt is denied',claim({uid:'u1'})===false);
ok('D-1 model: missing uid is denied',claim({createdAt:'TS'})===false);
ok('D-1 model: empty document / array / null are denied',claim({})===false&&claim([])===false&&claim(null)===false);
ok('D-1 model: createdAt null / number / boolean / object are denied',[null,0,1700000000000,true,{}].every(v=>claim({uid:'u1',createdAt:v})===false));
ok('D-1 model: createdAt as a client date string (ISO) is denied',claim({uid:'u1',createdAt:new Date(0).toISOString()})===false);
ok('D-1 model: createdAt as a client Timestamp-like object {seconds,nanoseconds} is denied',claim({uid:'u1',createdAt:{seconds:1700000000,nanoseconds:0}})===false);
ok('D-1 model: createdAt as a client Date value serialised by JSON is denied',claim(JSON.parse(JSON.stringify({uid:'u1',createdAt:new Date()})))===false);
ok('D-1 model: extra key is denied even with a valid createdAt',claim({uid:'u1',createdAt:'TS',email:'a@b.c'})===false);
ok('D-1 model: uid of another user is denied',claim({uid:'u2',createdAt:'TS'})===false);
ok('D-1 model: unauthenticated create is denied',claim({uid:'u1',createdAt:'TS'},null)===false);
ok('D-1 model: reserved and invalid slugs are still denied with a valid createdAt',['admin','api','ab','Ab-cd','a--b'].every(s=>m.allow('u1',{k:'set',path:'slugs/'+s,data:{uid:'u1',createdAt:'TS'}},new Map(),new Map())===false));
ok('D-1 model: creating an existing claim is denied (update is not allowed)',claim({uid:'u1',createdAt:'TS'},'u1',new Map([['slugs/my-page',{uid:'u1',createdAt:'TS'}]]))===false);
ok('D-1 model: owner delete of a claim is unchanged (allowed without a page, denied while the page exists, denied for others)',
  m.allow('u1',{k:'del',path:'slugs/my-page'},new Map([['slugs/my-page',{uid:'u1'}]]),new Map())===true&&
  m.allow('u1',{k:'del',path:'slugs/my-page'},new Map([['slugs/my-page',{uid:'u1'}]]),new Map([['publicPages/my-page',{}]]))===false&&
  m.allow('u2',{k:'del',path:'slugs/my-page'},new Map([['slugs/my-page',{uid:'u1'}]]),new Map())===false);
ok('D-1 model: slugs get/list and update remain denied for everyone',['u1','u2',null].every(u=>m.allow(u,{k:'get',path:'slugs/my-page'},new Map([['slugs/my-page',{uid:'u1'}]]),new Map())===false)&&m.allow('u1',{k:'upd',path:'slugs/my-page',data:{uid:'u1',createdAt:'TS'}},new Map([['slugs/my-page',{uid:'u1'}]]),new Map())===false);
ok('D-1 model: a page create still needs the claim in the same batch (batch with a valid claim passes)',m.allow('u1',{k:'set',path:'publicPages/my-page',data:{v:1,slug:'my-page',name:'x',bio:'',avatar:'',theme:'blue',links:[],publishedAt:'TS'}},new Map(),new Map([['slugs/my-page',{uid:'u1',createdAt:'TS'}]]))===true);
console.log('NOTE: the "D-1 model" checks are SIMULATED (hand-written JS model). They are not Firebase Emulator tests and do not prove Firebase behaviour. The model treats the string TS as a server timestamp.');
console.log(`RULES-LINT(STATIC): ${p} passed, ${f} failed`);process.exit(f?1:0);
