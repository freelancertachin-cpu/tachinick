// AI Writing Assistant (#writer): local template engine, UI states, bn/en interface, API switching/fallback, mobile, themes.
const {ok,done}=require('./h');const {session,J,contrast,setTheme}=require('./h2');
const emojiRe=/\p{Extended_Pictographic}/u;
(async()=>{
 let s=await session('writer','demo',{});let {pg,go,errs}=s;await go('writer');
 const gen=async(o)=>{for(const k of ['type','lang','tone'])if(o[k])await pg.selectOption('#wr'+k,o[k]);if(o.topic!==undefined)await pg.fill('#wrtopic',o.topic);if(o.name!==undefined)await pg.fill('#wrname',o.name);if(o.kw!==undefined)await pg.fill('#wrkw',o.kw);if(o.emoji!==undefined)await pg.setChecked('#wremoji',o.emoji);await pg.click('#wrgo');await pg.waitForTimeout(120);return pg.inputValue('#wro')};
 ok('route #writer renders H1 "AI Writing Assistant"',/AI Writing Assistant/.test(await pg.innerText('h1')));
 ok('DEMO label shown in demo mode',(await pg.$$('h1 .p2demo')).length==1);
 const bar=await pg.innerText('#aibar');ok('demo note: templates/rules on device, not AI',/templates and rules/.test(bar)&&/not by AI/.test(bar),bar);
 ok('registry: writer ready in category text, no "AI required"',await pg.evaluate(()=>{const t=TN_TOOLS.find(x=>x.id=='writer');return t.availability=='ready'&&t.category=='text'&&tnAv(t)=='ready'}));
 ok('selectors offer bio/caption/description/post and 4 tones and 2 languages',await pg.evaluate(()=>[...wrtype.options].length==4&&[...wrtone.options].length==4&&[...wrlang.options].length==2));
 ok('empty state: output empty, Copy and Regenerate disabled',(await pg.inputValue('#wro'))==''&&await pg.isDisabled('#wrcopy')&&await pg.isDisabled('#wrre'));
 // validation
 await pg.click('#wrgo');ok('empty topic -> error message and focus on topic field',/topic/i.test(await pg.innerText('#wrmsg'))&&await pg.evaluate(()=>document.activeElement.id=='wrtopic'));
 await pg.fill('#wrtopic','    ');await pg.click('#wrgo');ok('whitespace-only topic rejected',/topic/i.test(await pg.innerText('#wrmsg'))&&(await pg.inputValue('#wro'))=='');
 ok('topic/name/keyword inputs have maxlength 200/60/200',await pg.evaluate(()=>wrtopic.maxLength==200&&wrname.maxLength==60&&wrkw.maxLength==200));
 // every type × language × tone produces real text in the right language and respects options
 let bad=[],n=0;
 for(const type of ['bio','caption','description','post'])for(const lang of ['bn','en'])for(const tone of ['friendly','professional','casual','inspirational']){
  const o=await gen({type,lang,tone,topic:lang=='bn'?'ফটোগ্রাফি':'photography',name:'',kw:'',emoji:true});n++;
  const hasBn=/[ঀ-৿]/.test(o),hasTopic=lang=='bn'?o.includes('ফটোগ্রাফি'):/photography/i.test(o);
  const langOk=lang=='bn'?hasBn:!hasBn;if(!(o.trim().length>10&&hasTopic&&langOk))bad.push([type,lang,tone,o])}
 ok('all 32 type×language×tone combinations give relevant text in the chosen language',bad.length==0&&n==32,bad.slice(0,2));
 // bio length
 let long=0;for(const lang of ['bn','en'])for(const tone of ['friendly','professional','casual','inspirational']){const o=await gen({type:'bio',lang,tone,topic:'street photography and travel stories',name:'Rahim Uddin',kw:'travel, food, nature, people',emoji:true});if(await pg.evaluate(s=>[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s)].length,o)>150)long++}
 ok('bio stays within 150 characters (grapheme-counted) even with name and keywords',long==0,long);
 // options respected
 let o=await gen({type:'description',lang:'en',tone:'friendly',topic:'cooking',name:'Mina',kw:'recipes, baking',emoji:false});ok('name and extra topics appear in the text',/Mina/.test(o)&&/recipes/.test(o)&&/baking/.test(o),o);
 o=await gen({type:'caption',lang:'en',tone:'casual',topic:'cooking',name:'',kw:'',emoji:false});ok('emoji off -> no emoji in output',!emojiRe.test(o),o);
 o=await gen({type:'caption',lang:'en',tone:'casual',topic:'cooking',emoji:true});ok('emoji on (casual) -> emoji present',emojiRe.test(o),o);
 o=await gen({type:'caption',lang:'en',tone:'professional',topic:'cooking',emoji:true});ok('professional tone never adds emoji',!emojiRe.test(o),o);
 // determinism + regenerate
 const a=await gen({type:'post',lang:'bn',tone:'friendly',topic:'রান্না',name:'',kw:'',emoji:true});await pg.click('#wrclr');const b=await gen({type:'post',lang:'bn',tone:'friendly',topic:'রান্না'});
 ok('same inputs give the same first result (deterministic)',a==b,[a,b]);
 const seen=new Set([b]);let prev=b,same=0;for(let i=0;i<8;i++){await pg.click('#wrre');await pg.waitForTimeout(80);const c=await pg.inputValue('#wro');if(c==prev)same++;seen.add(c);prev=c}
 ok('Regenerate gives a different text every time (8 regenerations, all different from the previous)',same==0&&seen.size==9,[same,seen.size]);
 ok('Regenerate enabled after generating',!(await pg.isDisabled('#wrre')));
 // editable + counts + copy
 await pg.fill('#wro','আমার নিজের সম্পাদিত লেখা 😀');ok('output is directly editable',(await pg.inputValue('#wro'))=='আমার নিজের সম্পাদিত লেখা 😀');
 const cnt=await pg.innerText('#wrcnt');const expectChars=await pg.evaluate(()=>[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(document.getElementById('wro').value)].length);
 ok('character counter equals grapheme count of the edited text',cnt.includes('Characters: '+expectChars),[cnt,expectChars]);
 await pg.click('#wrcopy');await pg.waitForTimeout(150);ok('Copy copies the edited text',(await pg.evaluate(()=>navigator.clipboard.readText()))=='আমার নিজের সম্পাদিত লেখা 😀'&&/Copied/.test(await pg.innerText('#wrmsg')));
 await pg.click('#wrre');await pg.waitForTimeout(100);ok('Regenerate replaces edited text with a fresh generation',(await pg.inputValue('#wro'))!='আমার নিজের সম্পাদিত লেখা 😀');
 // Enter key, clear
 await pg.click('#wrclr');ok('Clear resets all fields and output',(await pg.inputValue('#wrtopic'))==''&&(await pg.inputValue('#wro'))==''&&await pg.isDisabled('#wrre'));
 await pg.fill('#wrtopic','travel');await pg.press('#wrtopic','Enter');await pg.waitForTimeout(120);ok('Enter in topic field generates',(await pg.inputValue('#wro')).length>5);
 // injection / special characters are inert plain text
 o=await gen({type:'caption',lang:'en',tone:'friendly',topic:'<img src=x onerror=window.__x=1> & "quotes"',name:'<b>x</b>',kw:'<script>window.__y=1</script>'});
 ok('HTML in inputs is treated as plain text (no elements injected, no script run)',o.includes('<img src=x')&&!(await pg.$('#wro img'))&&!(await pg.evaluate(()=>window.__x||window.__y)),o);
 // loading + error states
 await pg.evaluate(()=>{window.__o=TN_DEMO.writer;TN_API.register('writer',async i=>{await new Promise(r=>setTimeout(r,500));return window.__o(i)})});
 await pg.fill('#wrtopic','tea');await pg.click('#wrgo');await pg.waitForTimeout(120);ok('loading state: Generate disabled with progress text',await pg.isDisabled('#wrgo')&&/Writing/.test(await pg.innerText('#wrgo')));
 await pg.waitForTimeout(700);ok('loading ends with result',!(await pg.isDisabled('#wrgo'))&&(await pg.inputValue('#wro')).length>5);
 await pg.evaluate(()=>TN_API.register('writer',async()=>{throw new Error('boom')}));await pg.click('#wrgo');await pg.waitForTimeout(200);
 ok('error state: friendly message, controls usable',/went wrong/i.test(await pg.innerText('#wrmsg'))&&!(await pg.isDisabled('#wrgo')));
 await pg.evaluate(()=>TN_API.register('writer',window.__o));
 ok('demo mode made zero network requests',s.net.length==0,s.net);
 await s.ctx.setOffline(true);await pg.click('#wrgo');await pg.waitForTimeout(150);ok('works with network disabled',(await pg.inputValue('#wro')).length>5);await s.ctx.setOffline(false);
 // Bengali interface
 await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(300);
 ok('Bengali interface: title, labels, buttons in Bengali; DEMO label kept',/এআই রাইটিং অ্যাসিস্ট্যান্ট/.test(await pg.innerText('h1'))&&/কনটেন্টের ধরন/.test(await pg.innerText('.p2'))&&/লেখা তৈরি করুন/.test(await pg.innerText('#wrgo'))&&(await pg.$$('h1 .p2demo')).length==1);
 ok('state survives language switch (topic and output kept)',(await pg.inputValue('#wrtopic'))=='tea'&&(await pg.inputValue('#wro')).length>5);
 await pg.evaluate(()=>setLang('en'));
 // mobile + themes
 await pg.setViewportSize({width:390,height:844});await go('cat-text');await go('writer');await pg.waitForTimeout(200);
 ok('mobile 390px: no horizontal overflow',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 ok('mobile: buttons ≥40px tall, inputs full width',await pg.evaluate(()=>[...document.querySelectorAll('#wrgo,#wrre,#wrclr,#wrcopy')].every(b=>b.getBoundingClientRect().height>=40)&&document.getElementById('wrtopic').getBoundingClientRect().width>250));
 await pg.setViewportSize({width:320,height:700});await pg.waitForTimeout(150);ok('320px: no horizontal overflow',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 for(const th of ['light','dark']){await setTheme(pg,th);await pg.waitForTimeout(100);const c=[await contrast(pg,'h1'),await contrast(pg,'#wro'),await contrast(pg,'#wrtopic'),await contrast(pg,'#aibar'),await contrast(pg,'.p2-l')];ok(th+' theme: text contrast ≥ 4.5:1',c.every(x=>x>=4.5),c)}
 ok('no page errors so far',errs.length==0,errs);await s.b.close();
 // API mode
 let body;s=await session('writer','api',{'/api/ai/write':async r=>{body=JSON.parse(r.request().postData());return J(200,{ok:true,data:{text:'LIVE-TEXT',mode:'generate'},provider:'gemini'})(r)}});await s.go('writer');pg=s.pg;
 ok('API mode before request: no DEMO label, no demo note',(await pg.$$('h1 .p2demo')).length==0&&await pg.evaluate(()=>document.getElementById('aibar').hidden));
 await pg.selectOption('#wrlang','en');await pg.fill('#wrtopic','coffee');await pg.click('#wrgo');await pg.waitForTimeout(400);
 ok('API mode: output from backend, DEMO label absent, provider note shown',(await pg.inputValue('#wro'))=='LIVE-TEXT'&&(await pg.$$('h1 .p2demo')).length==0&&/live API provider/.test(await pg.innerText('#aibar')));
 ok('API request schema: {feature:"writer", input:{text,mode:"generate",type,tone,lang,…}}',body.feature=='writer'&&body.input.text=='coffee'&&body.input.mode=='generate'&&body.input.type=='bio'&&body.input.tone=='friendly'&&body.input.lang=='en',body);
 await s.b.close();
 for(const [n,rt] of [['503 not_configured',{'/api/ai/write':J(503,{ok:false,error:{code:'not_configured'}})}],['404 no backend',{}],['network failure',{'/api/ai/write':r=>r.abort()}]]){
  s=await session('writer','api',rt);await s.go('writer');pg=s.pg;await pg.fill('#wrtopic','coffee');await pg.click('#wrgo');await pg.waitForTimeout(500);
  ok('API mode, '+n+': falls back to demo text, DEMO label returns, notice shown',/coffee/i.test(await pg.inputValue('#wro'))&&(await pg.$$('h1 .p2demo')).length==1&&/could not be reached/.test(await pg.innerText('#aibar')));await s.b.close()}
 s=await session('writer','api',{'/api/ai/write':J(429,{ok:false,error:{code:'rate_limited'}},{'Retry-After':'9'})});await s.go('writer');pg=s.pg;await pg.fill('#wrtopic','coffee');await pg.click('#wrgo');await pg.waitForTimeout(400);
 ok('429 surfaced with wait time, no demo text substituted',/Too many requests/.test(await pg.innerText('#wrmsg'))&&/9 seconds/.test(await pg.innerText('#wrmsg'))&&(await pg.inputValue('#wro'))=='');await s.b.close();
 s=await session('writer','auto',{'/api/status':J(200,{ok:true,features:{writer:true}}),'/api/ai/write':J(200,{ok:true,data:{text:'AUTO-LIVE'},provider:'gemini'})});await s.go('writer');pg=s.pg;await pg.fill('#wrtopic','coffee');await pg.click('#wrgo');await pg.waitForTimeout(400);
 ok('auto mode: status live → API result, no DEMO label',(await pg.inputValue('#wro'))=='AUTO-LIVE'&&(await pg.$$('h1 .p2demo')).length==0);await s.b.close();
 s=await session('writer','auto',{'/api/status':J(200,{ok:true,features:{writer:false}})});await s.go('writer');pg=s.pg;await pg.fill('#wrtopic','coffee');await pg.click('#wrgo');await pg.waitForTimeout(400);
 ok('auto mode: status not live → demo, write endpoint never called',/coffee/i.test(await pg.inputValue('#wro'))&&(await pg.$$('h1 .p2demo')).length==1&&!s.net.some(x=>/ROUTED POST \/api\/ai\/write/.test(x)));
 done(s.errs);
})().catch(e=>{console.error(e);process.exit(1)});
