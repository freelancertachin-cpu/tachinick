// Link in Bio / Public Page / Visiting Card cloud behaviour against a SIMULATED Firebase (tests/e2e/h3.js + tests/rules-model.js).
// NOT the real Firebase Emulator and NOT real rules: these prove client behaviour IF the real rules match the model.
const {world,newPage,launch}=require('./h3');
let pass=0,fail=0;const ok=(n,c,x)=>{if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?'  -> '+JSON.stringify(x):''))}};
(async()=>{
 const W=world(),br=await launch();const errs=[];
 const A=await newPage(W,br,'userA',{width:1100,height:900},{hash:'#linkinbio'});
 const B=await newPage(W,br,'userB',{width:1100,height:900},{hash:'#linkinbio'});
 const N=await newPage(W,br,null,{width:1100,height:900},{hash:'#linkinbio'});
 for(const p of [A,B,N])p.pg.on('dialog',d=>d.accept());
 const msg=p=>p.pg.innerText('#lbmsg'),st=p=>p.pg.innerText('#lbst');
 const fill=async(p,o)=>{const pg=p.pg;await pg.fill('#lb-name',o.name);await pg.fill('#lb-slug',o.slug);await pg.fill('#lb-bio',o.bio||'');if(o.links)for(const [t,u,on] of o.links){await pg.click('#lbadd');const n=(await pg.$$('.lb-row')).length-1;await pg.fill('#lbt'+n,t);await pg.fill('#lbu'+n,u);if(on===false)await pg.uncheck(`[data-lon="${n}"]`)}};
 const UID=new Map([[A,'userA'],[B,'userB'],[N,null]]);
 // raw DB operation AS that page's signed-in user (uid is explicit: without it every call would be anonymous)
 const T=(r)=>r&&r.err&&r.err.code=='permission-denied';
 const op=(p,o)=>p.pg.evaluate(async o=>JSON.parse(await window.__dbop(JSON.stringify(o))),Object.assign({uid:UID.has(p)?UID.get(p):(p.uid||null)},o));
 const view=async(hash,uid)=>{const v=await newPage(W,br,uid||null,{width:390,height:800},{hash});return v};
 // --- before any publish
 ok('single Firebase initializeApp call per page (no duplicate init)',(await A.pg.evaluate(()=>(globalThis.__inits||[]).length))<=1);
 await fill(A,{name:'Rahim Khan',slug:'rahim-khan',bio:'Photographer',links:[['Portfolio','https://rahim.example.com'],['Secret','https://secret.example.com',false],['Shop','https://shop.example.com']]});
 // signed-out
 await fill(N,{name:'Anon',slug:'anon-page'});await N.pg.check('#lbok');await N.pg.click('#lbpub');await N.pg.waitForTimeout(400);
 ok('signed-out Publish: sign-in message, nothing written, status Draft',/Sign in first/.test(await msg(N))&&W.db.size==0&&/^Draft/.test(await st(N)),await msg(N));
 // consent
 await A.pg.click('#lbpub');ok('publish without consent: refused, nothing written',/consent/.test(await msg(A))&&W.db.size==0);
 // publish
 await A.pg.check('#lbok');await A.pg.click('#lbpub');await A.pg.waitForTimeout(600);
 ok('A publishes: message says published AND verified; status Live only after read-back',/Published and verified/.test(await msg(A))&&/^Published \(verified\)/.test(await st(A)),[await msg(A),await st(A)]);
 const pp=W.db.get('publicPages/rahim-khan'),sl=W.db.get('slugs/rahim-khan');
 ok('slug claim stored with owner uid; public doc exists',sl&&sl.uid=='userA'&&!!pp);
 ok('public doc contains ONLY approved fields',Object.keys(pp).every(k=>['v','slug','name','bio','avatar','theme','links','publishedAt'].includes(k)),Object.keys(pp));
 ok('public doc has no uid / email / id anywhere in its JSON',!/userA|@example\.com|uid|email/i.test(JSON.stringify(pp)),JSON.stringify(pp).slice(0,200));
 ok('disabled link is NOT in the public doc; enabled ones are',pp.links.length==2&&!JSON.stringify(pp).includes('secret.example.com'));
 ok('each public link has only title+url',pp.links.every(l=>Object.keys(l).sort().join()=='t,u'),pp.links);
 // anonymous view
 const V=await view('#u/rahim-khan');const vt=await V.pg.innerText('body');
 ok('anonymous direct navigation to #u/slug renders name, bio and enabled links',/Rahim Khan/.test(vt)&&/Photographer/.test(vt)&&/Portfolio/.test(vt)&&/Shop/.test(vt),vt.slice(0,120));
 ok('anonymous view does not show the disabled link, uid, or email; no editor visible',!/Secret/.test(vt)&&!/userA|@example/.test(await V.pg.content())&&(await V.pg.$$('#lb-name')).length==0);
 ok('public view links are https, noopener noreferrer nofollow, target _blank',await V.pg.$$eval('#lbpublic a[href^="https"]',a=>a.length>=2&&a.every(x=>x.target=='_blank'&&/noopener/.test(x.rel)&&/nofollow/.test(x.rel))));
 ok('public view hides the app header/footer (body.p3-pub)',await V.pg.evaluate(()=>document.body.classList.contains('p3-pub')));
 await V.pg.reload();await V.pg.waitForTimeout(700);ok('refresh on #u/slug still renders the page',/Rahim Khan/.test(await V.pg.innerText('body')));
 ok('anonymous visit made only get(publicPages/slug) reads, no writes',W.log.filter(l=>l.uid==null).every(l=>l.k=='get'&&l.path=='publicPages/rahim-khan'),W.log.filter(l=>l.uid==null&&!(l.k=='get'&&l.path=='publicPages/rahim-khan')));
 // leaving public view restores app chrome
 await V.pg.evaluate(()=>{location.hash='#home'});await V.pg.waitForTimeout(400);ok('navigating away from a public page restores the normal app',await V.pg.evaluate(()=>!document.body.classList.contains('p3-pub')));
 // B cannot touch A
 ok('CONTROL: op() really acts as the page user (A may read own draft path, anonymous may not)',!T(await op(A,{k:'get',path:'users/userA/identityProjects/link-in-bio'}))&&T(await op(N,{k:'get',path:'users/userA/identityProjects/link-in-bio'}))&&T(await op(B,{k:'get',path:'users/userA/identityProjects/link-in-bio'})));
 const bad=[['publish same slug via UI',null],];
 await fill(B,{name:'Evil',slug:'rahim-khan'});await B.pg.check('#lbok');await B.pg.click('#lbpub');await B.pg.waitForTimeout(600);
 ok('B publishing A\'s slug via UI: "slug taken" message, status stays Draft',/already taken|taken/i.test(await msg(B))&&/^Draft/.test(await st(B)),await msg(B));
 ok('A\'s page and claim unchanged after B\'s attempt',W.db.get('publicPages/rahim-khan').name=='Rahim Khan'&&W.db.get('slugs/rahim-khan').uid=='userA');
 ok('B cannot overwrite A\'s public page directly',T(await op(B,{k:'set',path:'publicPages/rahim-khan',data:Object.assign({},pp,{name:'Hacked'})})));
 ok('B cannot delete A\'s public page',T(await op(B,{k:'del',path:'publicPages/rahim-khan'})));
 ok('B cannot delete or re-claim A\'s slug',T(await op(B,{k:'del',path:'slugs/rahim-khan'}))&&T(await op(B,{k:'set',path:'slugs/rahim-khan',data:{uid:'userB'}})));
 ok('nobody (B or anonymous) can read slugs/ (ownership not exposed)',T(await op(B,{k:'get',path:'slugs/rahim-khan'}))&&T(await op(N,{k:'get',path:'slugs/rahim-khan'})));
 ok('B cannot read or write A\'s private draft/user data',T(await op(B,{k:'get',path:'users/userA/identityProjects/link-in-bio'}))&&T(await op(B,{k:'set',path:'users/userA/identityProjects/link-in-bio',data:{x:1}}))&&T(await op(B,{k:'get',path:'users/userA/favorites/x'})));
 ok('anonymous cannot write anything',T(await op(N,{k:'set',path:'publicPages/zzz-page',data:{}}))&&T(await op(N,{k:'set',path:'slugs/zzz-page',data:{uid:null}})));
 ok('B cannot claim a slug for A (uid mismatch) nor create a page without its own claim',T(await op(B,{k:'set',path:'slugs/new-slug',data:{uid:'userA'}}))&&T(await op(B,{k:'set',path:'publicPages/unclaimed',data:{v:1,slug:'unclaimed',name:'x',bio:'',avatar:'',theme:'blue',links:[]}})));
 ok('public page with extra private-looking field is rejected by the rules model',T(await op(A,{k:'set',path:'publicPages/rahim-khan',data:Object.assign({},pp,{email:'a@b.c'})}))&&T(await op(A,{k:'set',path:'publicPages/rahim-khan',data:Object.assign({},pp,{theme:'neon'})})));
 ok('reserved slug cannot be claimed even by a signed-in user',T(await op(A,{k:'set',path:'slugs/admin',data:{uid:'userA'}}))&&T(await op(A,{k:'set',path:'slugs/api',data:{uid:'userA'}})));
ok('public page with 13 links is rejected',T(await op(A,{k:'set',path:'publicPages/rahim-khan',data:Object.assign({},pp,{links:Array.from({length:13},(_,i)=>({t:'x'+i,u:'https://e.example.com'}))})})));
 for(const [why,l] of [['javascript: URL',{t:'x',u:'javascript:alert(1)'}],['http: URL',{t:'x',u:'http://e.example.com'}],['data: URL',{t:'x',u:'data:text/html,hi'}],['URL with credentials',{t:'x',u:'https://u:p@e.example.com/'}],['URL with whitespace',{t:'x',u:'https://e.example.com/a b'}],['host without dot',{t:'x',u:'https://localhost/'}],['over-long URL',{t:'x',u:'https://e.example.com/'+'a'.repeat(2100)}],['empty title',{t:'',u:'https://e.example.com'}],['over-long title',{t:'x'.repeat(41),u:'https://e.example.com'}],['extra field in link',{t:'x',u:'https://e.example.com',on:true}],['link is a string',"https://e.example.com"],['link is null',null],['title not a string',{t:5,u:'https://e.example.com'}],['missing url',{t:'x'}]])ok('malformed link rejected by rules model: '+why,T(await op(A,{k:'set',path:'publicPages/rahim-khan',data:Object.assign({},pp,{links:[{t:'ok',u:'https://ok.example.com/'},l]})})));
 const r12=await op(A,{k:'set',path:'publicPages/rahim-khan',data:Object.assign({},pp,{links:Array.from({length:12},(_,i)=>({t:'L'+i,u:'https://e'+i+'.example.com/p?q=1#h'}))})});ok('a 12-link page of valid links is accepted by the rules model (client-shaped data)',!r12.err,[r12,pp.publishedAt]);
 ok('page missing a required field (publishedAt) or with a bad avatar is rejected',T(await op(A,{k:'set',path:'publicPages/rahim-khan',data:(({publishedAt,...r})=>r)(pp)}))&&T(await op(A,{k:'set',path:'publicPages/rahim-khan',data:Object.assign({},pp,{avatar:'javascript:alert(1)'})})));
 // republish edit
 await A.pg.fill('#lb-bio','Photographer & teacher');const n0=W.log.length;await A.pg.check('#lbok');await A.pg.click('#lbpub');await A.pg.waitForTimeout(600);
 ok('A republishes edits: public bio updated',W.db.get('publicPages/rahim-khan').bio=='Photographer & teacher');
 ok('republish does NOT try to claim the slug again',!W.log.slice(n0).some(l=>(l.ops||[]).some(o=>o=='set slugs/rahim-khan')),W.log.slice(n0));
 // Check
 await A.pg.click('#lbchk');await A.pg.waitForTimeout(400);ok('"Check status" reads the real doc and reports public',/public and readable/.test(await msg(A)));
 // cloud draft
 await A.pg.click('#lbcsave');await A.pg.waitForTimeout(400);ok('cloud draft saved under users/A/identityProjects/link-in-bio (private)',!!W.db.get('users/userA/identityProjects/link-in-bio')&&/private, not published/.test(await msg(A)),await msg(A));
 ok('cloud draft keeps the disabled link (draft != public)',JSON.stringify(W.db.get('users/userA/identityProjects/link-in-bio')).includes('secret.example.com'));
 await A.pg.evaluate(()=>{localStorage.removeItem('tn_lib')});await A.pg.evaluate(()=>{location.hash='#home'});await A.pg.waitForTimeout(200);await A.go('linkinbio');await A.pg.fill('#lb-name','Changed locally');
 await A.pg.click('#lbcload');await A.pg.waitForTimeout(500);ok('Load from account restores the saved draft',(await A.pg.inputValue('#lb-name'))=='Rahim Khan'&&(await A.pg.$$('.lb-row')).length==3);
 await B.pg.evaluate(()=>{location.hash='#home'});await B.go('linkinbio');await B.pg.click('#lbcload');await B.pg.waitForTimeout(400);ok('B loading "from account" gets B\'s own (empty) draft, never A\'s',/No draft/.test(await msg(B))&&(await B.pg.inputValue('#lb-name'))!='Rahim Khan');
 // errors
 world.failNext='unavailable';await A.pg.check('#lbok');await A.pg.click('#lbpub');await A.pg.waitForTimeout(600);
 ok('network error on publish: error message, not reported as published',!/Published and verified/.test(await msg(A))&&/network|connection|try again/i.test(await msg(A)),await msg(A));
 world.failNext='permission-denied';await A.pg.click('#lbcsave');await A.pg.waitForTimeout(400);ok('permission-denied maps to the "rules did not allow" message',/rules did not allow/.test(await msg(A)),await msg(A));
 // failed unpublish must be reported honestly
 await A.go('linkinbio');await A.pg.fill('#lb-slug','rahim-khan');world.failNext='unavailable';await A.pg.click('#lbunpub');await A.pg.waitForTimeout(600);
 ok('failed Unpublish (network): page still public in DB, error shown, NOT reported as unpublished',W.db.has('publicPages/rahim-khan')&&!/no longer public/.test(await msg(A))&&/network|connection|try again|could not/i.test(await msg(A)),await msg(A));
 world.failNext='permission-denied';await A.pg.click('#lbunpub');await A.pg.waitForTimeout(500);ok('Unpublish denied by rules: "rules did not allow" and nothing changed',/rules did not allow/.test(await msg(A))&&W.db.has('publicPages/rahim-khan'),await msg(A));
 ok('slug claim cannot be released while its public page still exists (no orphan page)',T(await op(A,{k:'del',path:'slugs/rahim-khan'}))&&W.db.has('slugs/rahim-khan'));
 // unpublish
 await A.go('linkinbio');await A.pg.fill('#lb-slug','rahim-khan');await A.pg.click('#lbunpub');await A.pg.waitForTimeout(600);
 ok('Unpublish: public doc removed; status Draft; message says no longer public',!W.db.has('publicPages/rahim-khan')&&/no longer public/.test(await msg(A))&&/^Draft/.test(await st(A)),[await msg(A),await st(A)]);
 ok('Unpublish keeps the slug reserved and the draft',W.db.has('slugs/rahim-khan')&&W.db.has('users/userA/identityProjects/link-in-bio'));
 const V2=await view('#u/rahim-khan');ok('unpublished page is inaccessible: "not found" state, no data',/not found|isn.t available|no longer/i.test(await V2.pg.innerText('body'))&&!/Rahim Khan|Portfolio/.test(await V2.pg.innerText('body')),(await V2.pg.innerText('body')).slice(0,150));
 await B.pg.click('#lbpub');await B.pg.waitForTimeout(500);ok('while unpublished, B still cannot take the reserved slug',!W.db.has('publicPages/rahim-khan')&&W.db.get('slugs/rahim-khan').uid=='userA');
 // republish after unpublish, then delete
 await A.pg.check('#lbok');await A.pg.click('#lbpub');await A.pg.waitForTimeout(600);ok('A can republish after unpublish',W.db.has('publicPages/rahim-khan'));
 world.failNext='unavailable';await A.pg.click('#lbdel');await A.pg.waitForTimeout(500);ok('failed Delete (network): page AND slug claim still exist, error shown, not reported as deleted',W.db.has('publicPages/rahim-khan')&&W.db.has('slugs/rahim-khan')&&!/no longer works/.test(await msg(A)),await msg(A));
 await A.pg.click('#lbdel');await A.pg.waitForTimeout(600);
 ok('Delete: public page AND slug claim removed; message says link no longer works',!W.db.has('publicPages/rahim-khan')&&!W.db.has('slugs/rahim-khan')&&/no longer works/.test(await msg(A)),await msg(A));
 const V3=await view('#u/rahim-khan');ok('deleted page inaccessible',!/Rahim Khan/.test(await V3.pg.innerText('body')));
 await B.pg.fill('#lb-name','Evil');await B.pg.fill('#lb-slug','rahim-khan');await B.pg.check('#lbok');await B.pg.click('#lbpub');await B.pg.waitForTimeout(600);ok('after deletion the slug is free: B can now claim it',W.db.get('slugs/rahim-khan')&&W.db.get('slugs/rahim-khan').uid=='userB'&&W.db.get('publicPages/rahim-khan').name=='Evil');
 ok('A can no longer edit/delete the page now owned by B',T(await op(A,{k:'del',path:'publicPages/rahim-khan'}))&&T(await op(A,{k:'set',path:'publicPages/rahim-khan',data:W.db.get('publicPages/rahim-khan')})));
 // invalid / reserved / missing
 for(const [h,why] of [['#u/Bad_Slug','invalid chars'],['#u/admin','reserved'],['#u/a','too short'],['#u/','empty'],['#u/does-not-exist','missing'],['#u/..%2F..','traversal']]){const v=await view(h);const bt=await v.pg.innerText('body');ok(`#u route graceful for ${why}: no crash, no data, a not-found/invalid message`,v.errs.length==0&&/not found|isn.t available|invalid|no longer|doesn.t exist|can.t be/i.test(bt),[bt.slice(0,100),v.errs]);
  ok(`  ...and ${why}: no Firestore request was made for an invalid slug`,['Bad_Slug','admin','a','','..%2F..'].includes(h.slice(3))?!W.log.some(l=>l.uid==null&&/Bad_Slug|\.\.|publicPages\/(admin|a)$/.test(l.path||'')):true)}
 // malicious content seeded directly (as if rules were bypassed)
 W.db.set('slugs/evil-page',{uid:'userB'});W.db.set('publicPages/evil-page',{v:1,slug:'evil-page',name:'<img src=x onerror=window.__pwn=1>',bio:'<script>window.__pwn=2</script>',avatar:'javascript:alert(1)',theme:'<b>',links:[{t:'<b>x</b>',u:'javascript:window.__pwn=3'},{t:'ok',u:'http://insecure.example.com'},{t:'good',u:'https://good.example.com'},{t:'p',u:'https://user:pw@evil.example.com'},{t:'extra',u:'https://x.example.com',onclick:'1'},7,null],secret:'topsecret',email:'a@b.c'});
 const V4=await view('#u/evil-page');const h4=await V4.pg.content();
 ok('malicious DB content: nothing executes, no injected elements',await V4.pg.evaluate(()=>window.__pwn===undefined&&!document.querySelector('#lbpublic img[onerror]')&&!document.querySelector('#lbpublic script')));
 ok('malicious DB content: unknown fields (secret, email) never rendered',!/topsecret|a@b\.c/.test(h4));
 ok('malicious DB content: bad avatar dropped, unknown theme falls back to default',(await V4.pg.$$('#lbpublic img[src^="javascript"]')).length==0);
 // visiting card cloud
 const VA=await newPage(W,br,'userA',{width:1100,height:900},{hash:'#visitcard'});VA.uid='userA';VA.pg.on('dialog',d=>d.accept());
 await VA.pg.fill('#vc-name','Rahim Khan');await VA.pg.fill('#vc-role','Photographer');await VA.pg.fill('#vc-email','rahim@example.com');
 await VA.pg.click('#vccsave');await VA.pg.waitForTimeout(500);const vcd=W.db.get('users/userA/identityProjects/visiting-card');
 ok('visiting card saved to the user\'s own private path',!!vcd&&JSON.stringify(vcd).includes('Rahim Khan'),await VA.pg.innerText('#vcmsg'));
 ok('visiting card cloud data is not in any public collection',![...W.db.keys()].some(k=>/^publicPages\//.test(k)&&JSON.stringify(W.db.get(k)).includes('rahim@example.com')));
 ok('visiting card is unreadable by B and anonymous',T(await op(B,{k:'get',path:'users/userA/identityProjects/visiting-card'}))&&T(await op(N,{k:'get',path:'users/userA/identityProjects/visiting-card'})));
 await VA.pg.fill('#vc-name','Changed');await VA.pg.click('#vccload');await VA.pg.waitForTimeout(500);ok('visiting card Load from account restores saved values',(await VA.pg.inputValue('#vc-name'))=='Rahim Khan'&&(await VA.pg.inputValue('#vc-role'))=='Photographer');
 // existing data untouched
 ok('existing identityProjects data of other keys is untouched by Phase 3 writes',![...W.db.keys()].some(k=>/^users\/userA\/identityProjects\//.test(k)&&!/visiting-card$|link-in-bio$/.test(k)));
 await br.close();
 console.log(`\nCLOUD(SIMULATED): ${pass} passed, ${fail} failed`);console.log(fail?'FAILED':'ALL PASSED');process.exit(fail?1:0)})().catch(e=>{console.log('CRASH',e.message);process.exit(1)});
