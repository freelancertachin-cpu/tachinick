// AI Translator (#translator): demo engine, UI states, bn/en interface, API switching/fallback, mobile, themes.
const {open,ok,done}=require('./h');const {session,J,contrast,setTheme}=require('./h2');
const q=(pg,s)=>pg.$(s);
const run=async(pg,from,to,text)=>{await pg.selectOption('#trf',from);await pg.selectOption('#trt',to);await pg.fill('#tri',text);await pg.click('#trgo');await pg.waitForTimeout(150);return pg.inputValue('#tro')};
(async()=>{
 let s=await session('translator','demo',{});let {pg,go,errs}=s;
 await go('translator');
 ok('route #translator renders H1 "AI Translator"',/AI Translator/.test(await pg.innerText('h1')));
 ok('DEMO label shown in demo mode',(await pg.$$('h1 .p2demo')).length==1);
 const bar=await pg.innerText('#aibar');ok('demo note: local dictionary, limited vocabulary, not equivalent to live AI API',/local phrase and word dictionary/.test(bar)&&/limited/.test(bar)&&/not equivalent to a live AI translation API/.test(bar),bar);
 ok('registry: translator is ready in category text, no "AI required" label',await pg.evaluate(()=>{const t=TN_TOOLS.find(x=>x.id=='translator');return t.availability=='ready'&&t.category=='text'&&tnAv(t)=='ready'}));
 ok('empty state: output empty, copy disabled',(await pg.inputValue('#tro'))==''&&await pg.isDisabled('#trcopy'));
 // empty / whitespace validation
 await pg.click('#trgo');ok('empty input -> clear error, no output',/first/i.test(await pg.innerText('#trmsg'))&&(await pg.inputValue('#tro'))=='');
 await pg.fill('#tri','   \n  ');await pg.click('#trgo');ok('whitespace-only input -> same error',/first/i.test(await pg.innerText('#trmsg')));
 // real local translation, both directions
 ok('en→bn "I love tea" = আমি চা ভালোবাসি',(await run(pg,'en','bn','I love tea'))=='আমি চা ভালোবাসি');
 ok('bn→en "আমি ভালো আছি" = I am fine',(await run(pg,'bn','en','আমি ভালো আছি'))=='I am fine');
 ok('bn→en phrase with punctuation: ধন্যবাদ। → Thank you.',(await run(pg,'bn','en','ধন্যবাদ।'))=='Thank you.');
 ok('en→bn negation + word order: "I do not like coffee"',(await run(pg,'en','bn','I do not like coffee'))=='আমি কফি পছন্দ করি না');
 ok('en→bn postposition: "I am from Bangladesh"',(await run(pg,'en','bn','I am from Bangladesh'))=='আমি বাংলাদেশ থেকে');
 ok('bn→en verb order: "আমি ঢাকায় থাকি" = I live in Dhaka',(await run(pg,'bn','en','আমি ঢাকায় থাকি'))=='I live in Dhaka');
 ok('multi-line input keeps line structure',(await run(pg,'en','bn','Good morning\nThank you'))=='শুভ সকাল\nধন্যবাদ');
 ok('digits convert: "১২৩ টাকা" → "123 money" (rough, digits real)',/^123 /.test(await run(pg,'bn','en','১২৩ টাকা')));
 const keep=await run(pg,'en','bn','Hello #food @rahim https://a.example/x 😀');ok('hashtags, @mentions, URLs, emoji preserved',keep.includes('#food')&&keep.includes('@rahim')&&keep.includes('https://a.example/x')&&keep.includes('😀'),keep);
 // coverage + unknown words
 await run(pg,'bn','en','আমার নাম রহিম');
 const cov=await pg.innerText('#trcov');ok('coverage panel reports counts and lists unchanged words',/of \d+ words/.test(cov)&&/রহিম/.test(cov),cov);
 const un=await run(pg,'en','bn','zzqx wibble');ok('unknown words stay unchanged and are reported (no invented translation)',un=='zzqx wibble'&&/zzqx/.test(await pg.innerText('#trcov')),un);
 // wrong script warning
 await pg.selectOption('#trf','bn');await pg.selectOption('#trt','en');await pg.fill('#tri','hello there');await pg.dispatchEvent('#tri','input');await pg.click('#trgo');
 ok('wrong-script warning shown (English text, Bengali source)',!!(await pg.$('#trwarn')));
 await pg.click('#trfix');ok('warning button swaps languages',(await pg.inputValue('#trf'))=='en'&&(await pg.inputValue('#trt'))=='bn');
 // swap
 await run(pg,'en','bn','Good morning');await pg.click('#trswap');
 ok('swap exchanges languages and carries output to input',(await pg.inputValue('#trf'))=='bn'&&(await pg.inputValue('#tri'))=='শুভ সকাল'&&(await pg.inputValue('#tro'))=='');
 await pg.click('#trgo');await pg.waitForTimeout(100);ok('round trip bn→en gives "Good morning"',(await pg.inputValue('#tro'))=='Good morning');
 // same-language selection flips the other
 await pg.selectOption('#trt','bn');ok('choosing the same language on both sides flips the other',(await pg.inputValue('#trf'))=='en');
 // length limit
 await pg.fill('#tri','a');ok('input has maxlength 5000',(await pg.getAttribute('#tri','maxlength'))=='5000');
 await pg.evaluate(()=>{const e=document.getElementById('tri');e.value='x'.repeat(5001);e.dispatchEvent(new Event('input'))});await pg.click('#trgo');
 ok('over-limit input rejected with message',/longer than 5000/.test(await pg.innerText('#trmsg'))&&(await pg.inputValue('#tro'))=='');
 await pg.evaluate(()=>{const e=document.getElementById('tri');e.value='😀'.repeat(5000);e.dispatchEvent(new Event('input'))});await pg.click('#trgo');await pg.waitForTimeout(150);
 ok('limit counts characters, not UTF-16 units (5000 emoji accepted)',!/longer than/.test(await pg.innerText('#trmsg')));
 // keyboard
 await pg.fill('#tri','Thank you');await pg.focus('#tri');await pg.keyboard.press('Control+Enter');await pg.waitForTimeout(150);ok('Ctrl+Enter translates',(await pg.inputValue('#tro'))!='');
 // copy / clear
 await pg.selectOption('#trf','en');await pg.selectOption('#trt','bn');await pg.fill('#tri','Good night');await pg.click('#trgo');await pg.waitForTimeout(100);
 await pg.click('#trcopy');await pg.waitForTimeout(150);ok('copy puts the output on the clipboard',(await pg.evaluate(()=>navigator.clipboard.readText()))=='শুভ রাত্রি');
 ok('copy confirmation shown',/Copied/.test(await pg.innerText('#trmsg')));
 await pg.click('#trclr');ok('clear empties input, output, coverage',(await pg.inputValue('#tri'))==''&&(await pg.inputValue('#tro'))==''&&(await pg.innerText('#trcov'))=='');
 // loading state (slow demo provider)
 await pg.evaluate(()=>{window.__orig=TN_DEMO.translator;TN_API.register('translator',async i=>{await new Promise(r=>setTimeout(r,500));return window.__orig(i)})});
 await pg.selectOption('#trf','en');await pg.selectOption('#trt','bn');await pg.fill('#tri','Thank you');await pg.click('#trgo');await pg.waitForTimeout(120);
 ok('loading state: button disabled with progress text',await pg.isDisabled('#trgo')&&/Translating/.test(await pg.innerText('#trgo')));
 await pg.waitForTimeout(700);ok('loading ends with result',!(await pg.isDisabled('#trgo'))&&(await pg.inputValue('#tro'))=='ধন্যবাদ');
 await pg.evaluate(()=>TN_API.register('translator',async()=>{throw new Error('boom')}));await pg.click('#trgo');await pg.waitForTimeout(200);
 ok('error state: provider failure shows a message, no crash, output cleared',/went wrong/i.test(await pg.innerText('#trmsg'))&&(await pg.inputValue('#tro'))==''&&!(await pg.isDisabled('#trgo')));
 await pg.evaluate(()=>TN_API.register('translator',window.__orig));
 // offline / no network
 ok('demo mode made zero network requests',s.net.length==0,s.net);
 await s.ctx.setOffline(true);await pg.fill('#tri','Thank you very much');await pg.click('#trgo');await pg.waitForTimeout(150);ok('works with network disabled',(await pg.inputValue('#tro'))=='অনেক ধন্যবাদ');await s.ctx.setOffline(false);
 // Bengali interface
 await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(300);
 const h1=await pg.innerText('h1'),btn=await pg.innerText('#trgo');
 ok('Bengali interface: title, button, labels in Bengali',/এআই অনুবাদক/.test(h1)&&/অনুবাদ করুন/.test(btn)&&/ইনপুট/.test(await pg.innerText('.p2-two')),[h1,btn]);
 ok('Bengali interface keeps DEMO label and Bengali demo note',(await pg.$$('h1 .p2demo')).length==1&&/ডেমো মোড/.test(await pg.innerText('#aibar')));
 await pg.evaluate(()=>setLang('en'));
 // mobile + themes
 await pg.setViewportSize({width:390,height:844});await go('cat-text');await go('translator');await pg.waitForTimeout(200);
 ok('mobile 390px: no horizontal overflow',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 ok('mobile: panes stack, controls ≥40px tall',await pg.evaluate(()=>{const a=document.querySelectorAll('.p2-pane');return a[0].getBoundingClientRect().top<a[1].getBoundingClientRect().top&&[...document.querySelectorAll('#trgo,#trclr,#trswap')].every(b=>b.getBoundingClientRect().height>=40)}));
 await pg.setViewportSize({width:320,height:700});await pg.waitForTimeout(150);ok('320px: no horizontal overflow',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 for(const th of ['light','dark']){await setTheme(pg,th);await pg.waitForTimeout(100);
  const c=[await contrast(pg,'h1'),await contrast(pg,'#tri'),await contrast(pg,'#aibar'),await contrast(pg,'.p2-pane h3')];
  ok(th+' theme: text contrast ≥ 4.5:1 (h1, textarea, note, label)',c.every(x=>x>=4.5),c)}
 ok('no page errors so far',errs.length==0,errs);await s.b.close();
 // ---- API mode: real backend result, no DEMO label ----
 let body;s=await session('translator','api',{'/api/ai/translate':async r=>{body=JSON.parse(r.request().postData());return J(200,{ok:true,data:{text:'LIVE-RESULT',from:'en',to:'bn'},provider:'gemini'})(r)}});
 await s.go('translator');pg=s.pg;
 ok('API mode before any request: no DEMO label, no demo note',(await pg.$$('h1 .p2demo')).length==0&&await pg.evaluate(()=>document.getElementById('aibar').hidden));
 await pg.selectOption('#trf','en');await pg.selectOption('#trt','bn');await pg.fill('#tri','Hello');await pg.click('#trgo');await pg.waitForTimeout(400);
 ok('API mode: output comes from backend, request schema {feature,input}',(await pg.inputValue('#tro'))=='LIVE-RESULT'&&body.feature=='translator'&&body.input.text=='Hello'&&body.input.from=='en'&&body.input.to=='bn',body);
 ok('API mode: DEMO label still absent after result, no coverage panel (backend gives none)',(await pg.$$('h1 .p2demo')).length==0&&(await pg.innerText('#trcov'))=='');
 await s.b.close();
 // ---- API mode, no backend / not configured: falls back to demo with DEMO label ----
 for(const [n,rt] of [['503 not_configured',{'/api/ai/translate':J(503,{ok:false,error:{code:'not_configured'}})}],['404 no backend',{}],['network failure',{'/api/ai/translate':r=>r.abort()}]]){
  s=await session('translator','api',rt);await s.go('translator');pg=s.pg;await pg.selectOption('#trf','en');await pg.selectOption('#trt','bn');await pg.fill('#tri','Thank you');await pg.click('#trgo');await pg.waitForTimeout(500);
  ok('API mode, '+n+': falls back to demo, DEMO label returns, notice shown, still translates',(await pg.inputValue('#tro'))=='ধন্যবাদ'&&(await pg.$$('h1 .p2demo')).length==1&&/could not be reached/.test(await pg.innerText('#aibar')));await s.b.close()}
 s=await session('translator','api',{'/api/ai/translate':J(429,{ok:false,error:{code:'rate_limited'}},{'Retry-After':'7'})});await s.go('translator');pg=s.pg;await pg.fill('#tri','Hello');await pg.dispatchEvent('#tri','input');await pg.click('#trgo');await pg.waitForTimeout(400);
 ok('429 is surfaced with wait time (not hidden by demo)',/Too many requests/.test(await pg.innerText('#trmsg'))&&/7 seconds/.test(await pg.innerText('#trmsg'))&&(await pg.inputValue('#tro'))=='');await s.b.close();
 s=await session('translator','api',{'/api/ai/translate':J(400,{ok:false,error:{code:'invalid_input',message:'to is required'}})});await s.go('translator');pg=s.pg;await pg.fill('#tri','Hello');await pg.dispatchEvent('#tri','input');await pg.click('#trgo');await pg.waitForTimeout(400);
 ok('400 bad request surfaced with server message',/to is required/.test(await pg.innerText('#trmsg')));await s.b.close();
 // auto mode follows /api/status
 s=await session('translator','auto',{'/api/status':J(200,{ok:true,features:{translator:true}}),'/api/ai/translate':J(200,{ok:true,data:{text:'AUTO-LIVE'},provider:'gemini'})});await s.go('translator');pg=s.pg;await pg.fill('#tri','Hello');await pg.dispatchEvent('#tri','input');await pg.click('#trgo');await pg.waitForTimeout(400);
 ok('auto mode: status says live → API result, DEMO label removed',(await pg.inputValue('#tro'))=='AUTO-LIVE'&&(await pg.$$('h1 .p2demo')).length==0);await s.b.close();
 s=await session('translator','auto',{'/api/status':J(200,{ok:true,features:{translator:false}})});await s.go('translator');pg=s.pg;await pg.selectOption('#trf','en');await pg.selectOption('#trt','bn');await pg.fill('#tri','Thank you');await pg.click('#trgo');await pg.waitForTimeout(400);
 ok('auto mode: status says not live → demo, translate endpoint never called',(await pg.inputValue('#tro'))=='ধন্যবাদ'&&(await pg.$$('h1 .p2demo')).length==1&&!s.net.some(x=>/ROUTED POST \/api\/ai\/translate/.test(x)));
 done(s.errs);
})().catch(e=>{console.error(e);process.exit(1)});
