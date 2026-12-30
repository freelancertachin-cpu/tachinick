// Translate-as-you-type and the polish button, against a MOCKED backend (no real Gemini call).
const {ok,done}=require('./h');const {session,J}=require('./h2');
(async()=>{const calls=[],writes=[];let reply=b=>J(200,{ok:true,data:{text:'OUT:'+b.text}}),preply=J(200,{ok:true,data:{text:'POLISHED'}});
 const s=await session('translator','api',{'/api/ai/translate':async r=>{const b=JSON.parse(r.request().postData()).input;calls.push(b);return reply(b)(r)},'/api/ai/write':async r=>{writes.push(JSON.parse(r.request().postData()).input);return preply(r)}});
 const {pg}=s;await pg.evaluate(o=>{const c=TN_API.config;c.writer={endpoint:o+'/api/ai/write',timeoutMs:1500,maxInputChars:3000}},'https://tn.test');await s.go('translator');
 const w=ms=>pg.waitForTimeout(ms||1500),out=()=>pg.inputValue('#tro');
 ok('polish is disabled before there is a translation',await pg.isDisabled('#trpolish'));
 await pg.click('#tri');await pg.keyboard.type('ami bhalo achi',{delay:80});ok('nothing sent while still typing',calls.length==0,calls.length);
 await w();ok('one request after the pause, result below, no button press',calls.length==1&&(await out())=='OUT:ami bhalo achi',[calls.length,await out()]);
 ok('typing is not interrupted (focus and text kept)',await pg.evaluate(()=>document.activeElement.id=='tri')&&(await pg.inputValue('#tri'))=='ami bhalo achi');
 await pg.keyboard.type(' ajke');await w();ok('more typing updates the translation',calls.length==2&&(await out())=='OUT:ami bhalo achi ajke');
 ok('no Translate button while translation is automatic',!(await pg.isVisible('#trgo')));
 await pg.keyboard.press('Control+Enter');await w(300);const n=calls.length;await w();ok('keyboard shortcut does not cause a later duplicate',calls.length==n);
 await pg.click('#trpolish');await w(300);ok('polish rewrites the translation in the same language',writes.length==1&&writes[0].mode=='rewrite'&&writes[0].lang=='auto'&&(await out())=='POLISHED',writes);
 await pg.click('#trundo');ok('undo restores the translation',(await out())=='OUT:ami bhalo achi ajke'&&!(await pg.isVisible('#trundo')));
 preply=J(503,{ok:false});await pg.click('#trpolish');await w(300);ok('polish failure keeps the translation',(await out())=='OUT:ami bhalo achi ajke'&&(await pg.innerText('#trmsg')).length>0);
 await pg.fill('#tri','');ok('clearing the box clears the output',(await out())=='');const m=calls.length;await w();ok('empty box sends nothing',calls.length==m);
 await pg.selectOption('#trt','ar');await pg.fill('#tri','hello there');await w();ok('chosen language is used',calls.at(-1).to=='ar');
 await pg.selectOption('#trt','hi');await w(400);ok('changing language re-translates',calls.at(-1).to=='hi');
 await pg.uncheck('#trauto');const k=calls.length;await pg.fill('#tri','manual only');await w();ok('auto off: nothing sent until the button',calls.length==k);await pg.click('#trgo');await w(300);ok('button works with auto off',calls.length==k+1);
 ok('auto choice is saved',(await pg.evaluate(()=>localStorage.getItem('tn_trauto')))==='false');await s.go('home');await s.go('translator');ok('auto choice is remembered when the page is reopened',!(await pg.isChecked('#trauto')));await pg.check('#trauto');
 await pg.evaluate(()=>{TN_API.auth.token=async()=>'test-token'});reply=()=>J(429,{ok:false},{'Retry-After':'3'});await pg.fill('#tri','limit me');await w();const r=calls.length;reply=b=>J(200,{ok:true,data:{text:'OK'}});
 await pg.fill('#tri','limit me again');await w();ok('after a rate limit auto waits',calls.length==r,calls.length-r);await w(2500);ok('and resumes afterwards',calls.length==r+1&&(await out())=='OK');
 /* a failure keeps the last translation and offers a retry */
 reply=()=>J(503,{ok:false});await pg.fill('#tri','will fail');await w();ok('failure keeps the previous translation',(await out())=='OK'&&(await pg.innerText('#trmsg')).length>0&&await pg.isVisible('#trgo'),await out());
 reply=()=>J(200,{ok:true,data:{text:'BACK'}});await pg.click('#trgo');await w(400);ok('retry works and the button goes away',(await out())=='BACK'&&!(await pg.isVisible('#trgo')));
 /* streamed reply */
 reply=()=>r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'text/event-stream; charset=utf-8'},body:'data: {"delta":"I will "}\n\ndata: {"delta":"go"}\n\ndata: {"done":true,"text":"I will go"}\n\n'});
 await pg.fill('#tri','ami jabo');await w();ok('streamed translation is shown',(await out())=='I will go',await out());
 reply=()=>r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'text/event-stream'},body:'data: {"delta":"half"}\n\n'});
 await pg.fill('#tri','cut off');await w();ok('a broken stream is reported and the old translation returns',(await out())=='I will go'&&(await pg.innerText('#trmsg')).length>0,await out());
 reply=b=>J(200,{ok:true,data:{text:'OK'}});
 await pg.fill('#tri','leaving now');await pg.evaluate(()=>{location.hash='home'});const z=calls.length;await w();ok('leaving the page cancels the pending request',calls.length==z);
 await pg.setViewportSize({width:360,height:700});await s.go('translator');ok('no horizontal overflow',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await s.b.close();done(s.errs)})().catch(e=>{console.error(e);process.exit(1)});
