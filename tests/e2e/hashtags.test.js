// Hashtag Suggestions (#hashtags): local keyword extraction + curated dictionary; honesty (no trending claims); UI states; API switching.
const {ok,done}=require('./h');const {session,J,contrast,setTheme}=require('./h2');
const chips=pg=>pg.$$eval('#htchips .p2-chip',e=>e.map(x=>x.textContent));
(async()=>{
 let s=await session('hashtags','demo',{});let {pg,go,errs}=s;await go('hashtags');
 const gen=async(o)=>{if(o.platform)await pg.selectOption('#htplat',o.platform);if(o.lang)await pg.selectOption('#htlang',o.lang);if(o.n)await pg.selectOption('#htn',String(o.n));if(o.text!==undefined)await pg.fill('#htin',o.text);await pg.click('#htgo');await pg.waitForTimeout(120);return chips(pg)};
 ok('route #hashtags renders H1 "Hashtag Suggestions"',/Hashtag Suggestions/.test(await pg.innerText('h1')));
 ok('DEMO label shown in demo mode',(await pg.$$('h1 .p2demo')).length==1);
 ok('registry: hashtags ready in category social, no "AI required"',await pg.evaluate(()=>{const t=TN_TOOLS.find(x=>x.id=='hashtags');return t.availability=='ready'&&t.category=='social'&&tnAv(t)=='ready'}));
 const page0=await pg.innerText('.p2');
 ok('honesty note visible: not trending and not live social-media data',/not trending/.test(page0)&&/not based on live social-media data/.test(page0),page0.slice(0,300));
 ok('demo note explains local keywords + built-in list',/keywords in your text and a built-in curated list/.test(await pg.innerText('#aibar')));
 ok('no trending/popularity claims anywhere on the page (only the "not trending" disclaimer)',!/(?<!not )trending|popular now|viral|\d+\s*(k|m)?\s*posts|most used/i.test(page0),page0.match(/.{20}(trending|viral|popular now).{20}/i));
 ok('empty state: no chips, hint shown, Regenerate disabled',(await chips(pg)).length==0&&/will appear here/.test(await pg.innerText('#htres'))&&await pg.isDisabled('#htre'));
 // validation
 await pg.click('#htgo');ok('empty input -> error and focus on field',/first/i.test(await pg.innerText('#htmsg'))&&await pg.evaluate(()=>document.activeElement.id=='htin'));
 await pg.fill('#htin','   \n ');await pg.click('#htgo');ok('whitespace-only rejected',/first/i.test(await pg.innerText('#htmsg'))&&(await chips(pg)).length==0);
 await pg.fill('#htin','😀 😀 😀');await pg.click('#htgo');await pg.waitForTimeout(100);ok('emoji-only input -> "no usable keywords" message, no chips',/No usable keywords/.test(await pg.innerText('#htmsg'))&&(await chips(pg)).length==0);
 await pg.fill('#htin','the and of to');await pg.click('#htgo');await pg.waitForTimeout(100);ok('only stop-words -> "no usable keywords" message',/No usable keywords/.test(await pg.innerText('#htmsg')));
 ok('input has maxlength 1500',(await pg.getAttribute('#htin','maxlength'))=='1500');
 // relevance
 let c=await gen({text:'street photography and travel stories in Dhaka',platform:'instagram',lang:'en',n:15});
 ok('English topic -> relevant English tags from own keywords + dictionary',c.includes('#photography')&&c.includes('#travel')&&c.includes('#dhaka')&&c.some(x=>/wanderlust|photooftheday|visitbangladesh/.test(x)),c);
 ok('compound keyword becomes camelCase tag (#streetPhotography)',c.includes('#streetPhotography')||c.includes('#travelStories'),c);
 ok('every tag is "#" + letters/digits/underscore only, unique, no spaces',await pg.evaluate(()=>{const t=[...document.querySelectorAll('#htchips .p2-chip')].map(x=>x.textContent);return t.every(x=>/^#[\p{L}\p{M}\p{N}_]{2,}$/u.test(x))&&new Set(t.map(x=>x.toLowerCase())).size==t.length}),c);
 ok('no English dictionary filler for unrelated words: "zzz qqq" gives only own words',JSON.stringify(await gen({text:'zzz qqq',n:10}))==JSON.stringify(['#zzz','#qqq','#zzzQqq']));
 ok('fewer-results note shown when text matches no topic (no padding with fake tags)',/Only 3 could be made/.test(await pg.innerText('#htres')));
 // Bengali
 c=await gen({text:'সূর্যাস্তের ছবি তুলি ও ভ্রমণ',lang:'bn',n:10});
 ok('Bengali topic + Bengali language -> Bengali tags (graphemes intact, underscores for multi-word)',c.length>=6&&c.every(x=>/[ঀ-৿]/.test(x))&&c.some(x=>x.includes('_')),c);
 ok('Bengali tags keep combining marks (e.g. #ফটোগ্রাফি, #সূর্যাস্তের)',c.includes('#ফটোগ্রাফি')&&c.includes('#সূর্যাস্তের'),c);
 c=await gen({text:'best biryani recipe at home',lang:'both',n:10});
 ok('language "both" mixes Bengali and English tags',c.some(x=>/[ঀ-৿]/.test(x))&&c.some(x=>/^#[a-z]/i.test(x)),c);
 c=await gen({text:'best biryani recipe at home',lang:'bn',n:10});
 ok('language Bengali: dictionary tags are Bengali (own English words still included)',c.some(x=>/[ঀ-৿]/.test(x))&&!c.includes('#foodie'),c);
 // platform defaults + override
 await pg.click('#htclr');await pg.selectOption('#htlang','en');
 for(const [p,n] of [['x',3],['linkedin',5],['facebook',5],['tiktok',5],['youtube',8],['instagram',15]]){await pg.selectOption('#htplat',p);ok('platform '+p+' defaults the count to '+n+' (and shows a "common practice" note)',(await pg.inputValue('#htn'))==String(n)&&/common practice/.test(await pg.innerText('#htplnote')))}
 await pg.selectOption('#htn','8');await pg.selectOption('#htplat','x');ok('user-chosen count is kept when platform changes',(await pg.inputValue('#htn'))=='8');
 for(const n of [3,10,30]){c=await gen({text:'travel food fitness photography music art nature gaming health',n,platform:'instagram'});ok('count '+n+' respected (≤ n, and = n when enough material)',c.length<=n&&(n>10||c.length==n),c.length)}
 // regenerate
 c=await gen({text:'travel and food blog',n:10,lang:'en'});const first=c.slice();let diff=0,keep=0;
 for(let i=0;i<4;i++){await pg.click('#htre');await pg.waitForTimeout(80);const d=await chips(pg);if(d.join()!=first.join())diff++;if(d.includes('#travel')&&d.includes('#food'))keep++}
 ok('Regenerate gives a different set (≥3 of 4 differ) while keeping your own keywords',diff>=3&&keep==4,[diff,keep]);
 await pg.fill('#htin','travel and food blog');await pg.click('#htgo');await pg.waitForTimeout(100);ok('Generate again from scratch returns the first (deterministic) set',(await chips(pg)).join()==first.join());
 // selection + copy
 await pg.click('#htchips .p2-chip:nth-child(1)');ok('clicking a chip toggles it (aria-pressed false)',(await pg.getAttribute('#htchips .p2-chip:nth-child(1)','aria-pressed'))=='false'&&/9 selected of 10/.test(await pg.innerText('#htsel')));
 await pg.click('#htcopy');await pg.waitForTimeout(150);let clip=await pg.evaluate(()=>navigator.clipboard.readText());
 ok('Copy selected: space-separated, excludes the deselected tag',clip.split(' ').length==9&&!clip.includes(first[0]+' ')&&clip.split(' ').every(x=>x.startsWith('#'))&&/Copied/.test(await pg.innerText('#htmsg')),clip);
 await pg.click('#htnone');ok('Select none disables Copy',await pg.isDisabled('#htcopy'));
 await pg.click('#htall');await pg.click('#htcopy');await pg.waitForTimeout(150);clip=await pg.evaluate(()=>navigator.clipboard.readText());ok('Select all then Copy copies every tag',clip==(await chips(pg)).join(' '));
 // clear
 await pg.click('#htclr');ok('Clear resets input and results',(await pg.inputValue('#htin'))==''&&(await chips(pg)).length==0);
 // injection
 c=await gen({text:'<img src=x onerror=window.__x=1> <script>window.__y=1</script> travel',n:10});
 ok('HTML in input is inert (tags are plain letters; no elements/scripts)',!(await pg.$('#htres img'))&&!(await pg.evaluate(()=>window.__x||window.__y))&&c.every(x=>/^#[\p{L}\p{M}\p{N}_]+$/u.test(x)),c);
 // long text
 const big=('travel food photography '.repeat(80)).slice(0,1500);const t0=Date.now();c=await gen({text:big,n:20});ok('1500-character input handled quickly (<1s) with tags',c.length>0&&Date.now()-t0<1000,Date.now()-t0);
 // loading + error
 await pg.evaluate(()=>{window.__o=TN_DEMO.hashtags;TN_API.register('hashtags',async i=>{await new Promise(r=>setTimeout(r,500));return window.__o(i)})});
 await pg.fill('#htin','travel');await pg.click('#htgo');await pg.waitForTimeout(120);ok('loading state: Generate disabled with progress text',await pg.isDisabled('#htgo')&&/Generating/.test(await pg.innerText('#htgo')));
 await pg.waitForTimeout(700);ok('loading ends with chips',!(await pg.isDisabled('#htgo'))&&(await chips(pg)).length>0);
 await pg.evaluate(()=>TN_API.register('hashtags',async()=>{throw new Error('boom')}));await pg.click('#htgo');await pg.waitForTimeout(200);ok('error state: friendly message, controls usable',/went wrong/i.test(await pg.innerText('#htmsg'))&&!(await pg.isDisabled('#htgo')));
 await pg.evaluate(()=>TN_API.register('hashtags',window.__o));
 ok('demo mode made zero network requests',s.net.length==0,s.net);
 await s.ctx.setOffline(true);await pg.click('#htgo');await pg.waitForTimeout(150);ok('works with network disabled',(await chips(pg)).length>0);await s.ctx.setOffline(false);
 // Bengali UI
 await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(300);
 const pt=await pg.innerText('.p2');
 ok('Bengali interface: title, labels, disclaimer in Bengali; DEMO label kept',/হ্যাশট্যাগ সাজেশন/.test(await pg.innerText('h1'))&&/ট্রেন্ডিং নয়/.test(pt)&&/প্ল্যাটফর্ম/.test(pt)&&(await pg.$$('h1 .p2demo')).length==1,pt.slice(0,200));
 ok('state survives language switch (input and chips kept)',(await pg.inputValue('#htin'))=='travel'&&(await chips(pg)).length>0);
 await pg.evaluate(()=>setLang('en'));
 // mobile + themes
 await pg.setViewportSize({width:390,height:844});await go('cat-social');await go('hashtags');await pg.waitForTimeout(200);await pg.fill('#htin','travel and food');await pg.click('#htgo');await pg.waitForTimeout(150);
 ok('mobile 390px: no horizontal overflow',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 ok('mobile: buttons and chips ≥40px tall',await pg.evaluate(()=>[...document.querySelectorAll('#htgo,#htre,#htclr,#htcopy,#htchips .p2-chip')].every(b=>b.getBoundingClientRect().height>=40)));
 await pg.setViewportSize({width:320,height:700});await pg.waitForTimeout(150);ok('320px: no horizontal overflow',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 for(const th of ['light','dark']){await setTheme(pg,th);await pg.waitForTimeout(100);const cc=[await contrast(pg,'h1'),await contrast(pg,'#htin'),await contrast(pg,'#aibar'),await contrast(pg,'#htchips .p2-chip[aria-pressed=true]'),await contrast(pg,'#htdisc')];ok(th+' theme: text contrast ≥ 4.5:1 (incl. selected chip and disclaimer)',cc.every(x=>x>=4.5),cc)}
 ok('no page errors so far',errs.length==0,errs);await s.b.close();
 // API mode
 let body;s=await session('hashtags','api',{'/api/ai/hashtags':async r=>{body=JSON.parse(r.request().postData());return J(200,{ok:true,data:{hashtags:['#Alpha','beta gamma','#delta']},provider:'gemini'})(r)}});await s.go('hashtags');pg=s.pg;
 ok('API mode before request: no DEMO label, no demo note; disclaimer still shown',(await pg.$$('h1 .p2demo')).length==0&&await pg.evaluate(()=>document.getElementById('aibar').hidden)&&/not trending/.test(await pg.innerText('#htdisc')));
 await pg.fill('#htin','coffee shop');await pg.click('#htgo');await pg.waitForTimeout(400);c=await chips(pg);
 ok('API mode: chips from backend (normalised to #tag), DEMO label absent',JSON.stringify(c)==JSON.stringify(['#Alpha','#betagamma','#delta'])&&(await pg.$$('h1 .p2demo')).length==0&&/live API provider/.test(await pg.innerText('#aibar')),c);
 ok('API request schema: {feature:"hashtags", input:{text,count,lang,…}}',body.feature=='hashtags'&&body.input.text=='coffee shop'&&body.input.count==15&&body.input.lang=='en',body);
 await s.b.close();
 for(const [n,rt] of [['503 not_configured',{'/api/ai/hashtags':J(503,{ok:false,error:{code:'not_configured'}})}],['404 no backend',{}],['network failure',{'/api/ai/hashtags':r=>r.abort()}]]){
  s=await session('hashtags','api',rt);await s.go('hashtags');pg=s.pg;await pg.fill('#htin','travel');await pg.click('#htgo');await pg.waitForTimeout(500);
  ok('API mode, '+n+': falls back to demo tags, DEMO label returns, notice shown',(await chips(pg)).includes('#travel')&&(await pg.$$('h1 .p2demo')).length==1&&/could not be reached/.test(await pg.innerText('#aibar')));await s.b.close()}
 s=await session('hashtags','api',{'/api/ai/hashtags':J(429,{ok:false,error:{code:'rate_limited'}},{'Retry-After':'4'})});await s.go('hashtags');pg=s.pg;await pg.fill('#htin','travel');await pg.click('#htgo');await pg.waitForTimeout(400);
 ok('429 surfaced with wait time, no demo tags substituted',/Too many requests/.test(await pg.innerText('#htmsg'))&&/4 seconds/.test(await pg.innerText('#htmsg'))&&(await chips(pg)).length==0);await s.b.close();
 s=await session('hashtags','auto',{'/api/status':J(200,{ok:true,features:{hashtags:true}}),'/api/ai/hashtags':J(200,{ok:true,data:{hashtags:['#autolive']},provider:'gemini'})});await s.go('hashtags');pg=s.pg;await pg.fill('#htin','travel');await pg.click('#htgo');await pg.waitForTimeout(400);
 ok('auto mode: status live → API tags, no DEMO label',(await chips(pg)).join()=='#autolive'&&(await pg.$$('h1 .p2demo')).length==0);await s.b.close();
 s=await session('hashtags','auto',{'/api/status':J(200,{ok:true,features:{hashtags:false}})});await s.go('hashtags');pg=s.pg;await pg.fill('#htin','travel');await pg.click('#htgo');await pg.waitForTimeout(400);
 ok('auto mode: status not live → demo, endpoint never called',(await chips(pg)).includes('#travel')&&(await pg.$$('h1 .p2demo')).length==1&&!s.net.some(x=>/ROUTED POST \/api\/ai\/hashtags/.test(x)));
 done(s.errs);
})().catch(e=>{console.error(e);process.exit(1)});
