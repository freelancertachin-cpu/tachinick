// Username & Handle Idea Finder (#social): local rule-based generator; ideas only (never availability); formatting; copy/favorites; states; bn/en; themes; mobile.
const {open,ok,done}=require('./h');const {contrast,setTheme}=require('./h2');
const ideas=pg=>pg.$$eval('.p2-hdin',e=>e.map(x=>x.value));
(async()=>{
 const s=await open();const {pg,go,errs}=s;await go('social');
 const net=[];pg.on('request',r=>{if(!/^(file|data|blob):/.test(r.url())&&!/fonts\.(googleapis|gstatic)\.com/.test(r.url()))net.push(r.url())});
 const gen=async o=>{if(o.name!==undefined)await pg.fill('#hdname',o.name);if(o.niche!==undefined)await pg.fill('#hdniche',o.niche);if(o.style)await pg.selectOption('#hdstyle',o.style);if(o.platform)await pg.selectOption('#hdplat',o.platform);if(o.sep)await pg.selectOption('#hdsep',o.sep);if(o.n)await pg.selectOption('#hdn',String(o.n));await pg.click('#hdgo');await pg.waitForSelector('#hdgo:not([disabled])');await pg.waitForTimeout(80);return ideas(pg)};
 ok('route #social renders "Username & Handle Ideas"',/Username & Handle Ideas/.test(await pg.innerText('h1')));
 ok('no DEMO label (rule-based local tool)',(await pg.$$('.p2demo')).length==0);
 ok('registry: social is ready, category create',await pg.evaluate(()=>{const t=TN_TOOLS.find(x=>x.id=='social');return t.availability=='ready'&&t.category=='create'}));
 const t0=await pg.innerText('.p2');
 ok('page states "ideas only" and "availability NOT checked"',/ideas only/i.test(t0)&&/Availability has NOT been checked/.test(t0));
 ok('no availability claim anywhere before generating (no "available"/"verified"/"free to use")',!/\bavailable\b|\bverified\b|free to use|\btaken\b/i.test(t0),t0.match(/.{20}(available|verified).{20}/i));
 ok('empty state hint shown, Regenerate disabled',/Ideas will appear here/.test(await pg.innerText('#hdres'))&&await pg.isDisabled('#hdre'));
 // validation
 await pg.click('#hdgo');ok('empty input -> error + focus on the name field',/Enter a name or keyword/.test(await pg.innerText('#hdmsg'))&&await pg.evaluate(()=>document.activeElement.id=='hdname'));
 await pg.fill('#hdname','   ');await pg.click('#hdgo');ok('whitespace-only rejected',/Enter a name or keyword/.test(await pg.innerText('#hdmsg'))&&(await ideas(pg)).length==0);
 await pg.fill('#hdname','a');await pg.click('#hdgo');ok('1 character rejected (needs 2)',/at least 2/.test(await pg.innerText('#hdmsg')));
 await pg.fill('#hdname','fuck');await pg.click('#hdgo');ok('blocked term rejected, no results',/can not be used/.test(await pg.innerText('#hdmsg'))&&(await ideas(pg)).length==0);
 await pg.fill('#hdname','😀😀');await pg.click('#hdgo');await pg.waitForTimeout(80);ok('emoji-only -> "No usable letters" error, no results',/No usable letters/.test(await pg.innerText('#hdmsg'))&&(await ideas(pg)).length==0);
 ok('name input maxlength is 40',(await pg.getAttribute('#hdname','maxlength'))=='40');
 // generation
 let L=await gen({name:'Rahim Khan',niche:'photography',style:'professional',platform:'generic',sep:'auto',n:20});
 ok('20 ideas generated and unique',L.length==20&&new Set(L).size==20,L);
 ok('success message and count shown',/20 ideas generated/.test(await pg.innerText('#hdmsg'))&&/\(20\)/.test(await pg.innerText('#hdres h2')));
 ok('results labelled "availability not checked"; still no "available" claim',/availability not checked/.test(await pg.innerText('#hdres h2'))&&!/\bavailable\b|\bverified\b/i.test(await pg.innerText('.p2')));
 ok('ideas use the keyword/name or niche',L.filter(x=>/rahim|khan|photography/.test(x)).length>=15,L);
 ok('generic format: 3-30 chars, only a-z 0-9 . _ , no edge/double separators',L.every(x=>/^[a-z0-9]([a-z0-9._]*[a-z0-9])?$/.test(x)&&x.length>=3&&x.length<=30&&!/[._]{2}/.test(x)),L);
 ok('Regenerate enabled after results',!(await pg.isDisabled('#hdre')));
 // determinism + regenerate
 const again=await pg.evaluate(()=>[JSON.stringify(HD.gen({name:'Rahim Khan',niche:'photography',style:'professional',platform:'generic',sep:'auto',seed:0,count:20})),JSON.stringify(HD.gen({name:'Rahim Khan',niche:'photography',style:'professional',platform:'generic',sep:'auto',seed:0,count:20}))]);
 ok('generator is deterministic for same input+seed',again[0]==again[1]);
 await pg.click('#hdre');await pg.waitForSelector('#hdgo:not([disabled])');await pg.waitForTimeout(80);const L2=await ideas(pg);
 ok('Regenerate gives a different, still valid set',L2.length>=15&&L2.join()!=L.join()&&L2.every(x=>/^[a-z0-9]([a-z0-9._]*[a-z0-9])?$/.test(x)),[L,L2]);
 // platforms
 const PL={instagram:[1,30,/^[a-z0-9._]+$/],tiktok:[2,24,/^[a-z0-9._]+$/],youtube:[3,30,/^[a-z0-9._-]+$/],x:[4,15,/^[a-z0-9_]+$/],generic:[3,30,/^[a-z0-9._]+$/]};
 for(const [p,[mn,mx,re]] of Object.entries(PL)){const l=await gen({platform:p,name:'Rahim Khan Photography Studio',niche:'travel',sep:'auto',n:30});ok(`platform ${p}: ${l.length} ideas all within ${mn}-${mx} chars and allowed charset`,l.length>=5&&l.every(x=>x.length>=mn&&x.length<=mx&&re.test(x)),l.filter(x=>x.length>mx||!re.test(x)))}
 let X=await gen({platform:'x',name:'Rahim',n:30});ok('X: never contains . or -',X.every(x=>!/[.-]/.test(x)),X);
 ok('X: separator choices limited to auto/none/underscore',(await pg.$$eval('#hdsep option',o=>o.map(x=>x.value))).join()=='auto,none,_');
 ok('YouTube offers hyphen separator',(await(async()=>{await pg.selectOption('#hdplat','youtube');return pg.$$eval('#hdsep option',o=>o.map(x=>x.value))})()).includes('-'));
 let U=await gen({platform:'generic',name:'Rahim Khan',niche:'travel',sep:'_',n:30});ok('separator "_" -> no dots, some underscores',U.every(x=>!x.includes('.'))&&U.some(x=>x.includes('_')),U);
 let N=await gen({sep:'none',n:30});ok('separator "none" -> no separators at all',N.every(x=>!/[._-]/.test(x)),N);
 // styles
 const G=await gen({style:'gaming',sep:'auto',name:'Rahim',niche:'',n:30}),Pr=await gen({style:'professional',n:30});
 ok('gaming style uses gaming words',G.some(x=>/gg|plays|clutch|zone|arena|storm|blaze|rush|ninja/.test(x)),G);
 ok('professional style uses professional words and not gaming words',Pr.some(x=>/studio|works|pro|hq|co|design|media/.test(x))&&!Pr.some(x=>/clutch|arena|ninja/.test(x)),Pr);
 const R=await gen({style:'random',n:20});ok('random style works',R.length>=10);
 // safety: no impersonation words in any style/name
 const bad=await pg.evaluate(()=>{const o=[];for(const st of ['professional','creator','gaming','minimal','business','random'])for(const nm of ['Elon Musk','Apple','Rahim Khan','support','admin'])for(const seed of [0,1,2])for(const i of HD.gen({name:nm,niche:'',style:st,platform:'generic',sep:'auto',seed,count:30}).ideas)if(/official|verified|real|admin|support|helpdesk/.test(i.text)&&!/^(admin|support)/.test(nm.toLowerCase()))o.push(i.text);return o});
 ok('no impersonation-style words (official/verified/real/admin/support) added to any suggestion',bad.length==0,bad.slice(0,5));
 // bengali
 L=await gen({platform:'generic',name:'রহিম খান',niche:'',style:'professional',sep:'auto',n:30});
 ok('Bengali name is romanized: Latin-only ideas containing rahim and khan',L.length>=10&&L.every(x=>/^[a-z0-9._]+$/.test(x))&&L.some(x=>x.includes('rahim'))&&L.some(x=>x.includes('khan')),L);
 ok('romanization note shown (approximate)',/romanized approximately/.test(await pg.innerText('#hdres')));
 ok('romanize() sample words',await pg.evaluate(()=>P3.romanize('রহিম')=='rahim'&&P3.romanize('খান')=='khan'&&P3.romanize('আমি')=='ami'));
 // copy
 await gen({name:'Rahim Khan',niche:'travel',platform:'generic',sep:'auto',n:10});
 const first=(await ideas(pg))[0];await pg.click('[data-cp="0"]');await pg.waitForTimeout(120);
 ok('copy one idea -> clipboard equals the idea',(await pg.evaluate(()=>navigator.clipboard.readText()))==first);
 ok('copy feedback toast shown',/Copied/.test(await pg.innerText('#ts')+await pg.innerText('#p2live')));
 await pg.click('#hdall');await pg.waitForTimeout(120);const clip=await pg.evaluate(()=>navigator.clipboard.readText());
 ok('copy all -> one idea per line, equals all values',clip.split('\n').join()==(await ideas(pg)).join());
 // edit
 await pg.fill('[data-ed="1"]','bad name!!');ok('editing to invalid value shows "Characters not allowed" and no format-OK claim',/Characters not allowed/.test(await pg.innerText('[data-st="1"]'))&&!/format OK/.test(await pg.innerText('[data-st="1"]')));
 await pg.fill('[data-ed="1"]','my.edited_idea');ok('edited valid idea shows format OK with char count',/14 chars/.test(await pg.innerText('[data-st="1"]'))&&/format OK/.test(await pg.innerText('[data-st="1"]')));
 await pg.click('[data-cp="1"]');await pg.waitForTimeout(100);ok('copy uses the edited value',(await pg.evaluate(()=>navigator.clipboard.readText()))=='my.edited_idea');
 await pg.fill('[data-ed="2"]','ab');ok('too-short edit flagged',/Too short/.test(await pg.innerText('[data-st="2"]')));
 await pg.selectOption('#hdplat','x');ok('changing platform keeps the edit and re-validates it (X: "." not allowed)',/Characters not allowed/.test(await pg.innerText('[data-st="1"]')));
 // favorites
 await pg.selectOption('#hdplat','generic');await pg.click('#hdclr');await gen({name:'Rahim Khan',niche:'travel',style:'professional',sep:'auto',n:10});const f0=(await ideas(pg))[0];
 await pg.click('[data-fv="0"]');ok('Save -> stored in tn_f and button shows Saved/aria-pressed',await pg.evaluate(f=>JSON.parse(localStorage.tn_f).includes(f),f0)&&(await pg.getAttribute('[data-fv="0"]','aria-pressed'))=='true'&&/Saved/.test(await pg.innerText('[data-fv="0"]')));
 await go('fav');ok('idea appears on the Favorites page',(await pg.innerText('#app, main, body')).includes(f0));
 await go('social');ok('favorite state persists on re-open (Saved)',(await gen({name:'Rahim Khan',niche:'travel',style:'professional',sep:'auto',n:10}))[0]==f0&&(await pg.getAttribute('[data-fv="0"]','aria-pressed'))=='true');await pg.click('[data-fv="0"]');ok('Save again toggles off (removed from tn_f)',await pg.evaluate(f=>!JSON.parse(localStorage.tn_f||'[]').includes(f),f0));
 // clear
 await pg.click('#hdclr');ok('Clear resets inputs, results, message and focuses the name field',(await pg.inputValue('#hdname'))==''&&(await pg.inputValue('#hdniche'))==''&&(await ideas(pg)).length==0&&await pg.isDisabled('#hdre')&&await pg.evaluate(()=>document.activeElement.id=='hdname'));
 // keyboard
 await pg.fill('#hdname','Rahim');await pg.press('#hdname','Enter');await pg.waitForSelector('.p2-hdin');ok('Enter key in the name field generates ideas',(await ideas(pg)).length>=10);
 ok('idea inputs have accessible labels and visible focus outline',await pg.evaluate(()=>{const i=document.querySelector('.p2-hdin');i.focus();const c=getComputedStyle(i);return !!i.getAttribute('aria-label')&&c.outlineStyle!='none'&&parseFloat(c.outlineWidth)>=2}));
 // loading + error states with replaced provider
 await pg.evaluate(()=>{TN_API.register('handles',async i=>{await new Promise(r=>setTimeout(r,500));return HD.gen(i)})});
 await pg.click('#hdre');await pg.waitForTimeout(120);ok('loading state: button disabled and "Generating…" shown while provider runs',await pg.isDisabled('#hdgo')&&/Generating/.test(await pg.innerText('#hdgo')));
 await pg.waitForSelector('#hdgo:not([disabled])');
 await pg.evaluate(()=>{TN_API.register('handles',async()=>{throw new TN_API.Error('rate_limited','x',429,7)})});await pg.click('#hdgo');await pg.waitForTimeout(150);
 ok('error state: rate limit shown with retry seconds, no results, nothing hidden by fallback',/Too many requests/.test(await pg.innerText('#hdmsg'))&&/7 seconds/.test(await pg.innerText('#hdmsg'))&&(await ideas(pg)).length==0);
 await pg.evaluate(()=>{TN_API.register('handles',async()=>{throw new Error('boom')})});await pg.click('#hdgo');await pg.waitForTimeout(150);ok('error state: generic failure message',/Something went wrong/.test(await pg.innerText('#hdmsg')));
 await pg.evaluate(()=>{TN_API.register('handles',async i=>HD.gen(i))});
 ok('provider mode is local and no network request was made during all generation',await pg.evaluate(()=>TN_API.run('handles',{name:'ab',niche:'',style:'clean',platform:'instagram',sep:'auto',count:5,seed:1}).then(m=>m.mode=='local'))&&net.length==0,net);
 // bengali UI
 await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(250);await pg.fill('#hdname','Rahim Khan');await pg.click('#hdgo');await pg.waitForTimeout(150);
 const bn=await pg.innerText('.p2');
 ok('Bengali UI: select options (style/platform/separator) are translated',/প্রফেশনাল/.test(bn)&&/ক্রিয়েটর/.test(bn)&&/ডট/.test(bn));
 ok('Bengali UI: heading, note, button, labels are Bengali',/ইউজারনেম ও হ্যান্ডেল আইডিয়া/.test(bn)&&/যাচাই করা হয়নি/.test(bn)&&/আইডিয়া তৈরি করুন/.test(bn)&&/স্টাইল/.test(bn)&&/প্ল্যাটফর্ম/.test(bn));
 ok('Bengali UI: still no availability claim ("উপলব্ধ আছে"/"Available")',!/উপলব্ধ আছে|খালি আছে(?! কি না)|\bAvailable\b/.test(bn));
 await pg.evaluate(()=>setLang('en'));await pg.waitForTimeout(250);
 // themes / contrast
 await gen({name:'Rahim Khan',n:10});
 for(const th of ['light','dark']){await setTheme(pg,th);for(const sel of ['#hdnote','.p2-hdin','.p2-tag','[data-st="0"]','#hdmsg']){const c=await contrast(pg,sel);ok(`contrast ${th} ${sel} >= 4.5`,c!==null&&c>=4.5,c)}}
 await setTheme(pg,'light');
 // layout
 for(const w of [320,390,768,1366]){await pg.setViewportSize({width:w,height:800});await pg.waitForTimeout(150);ok(`no horizontal overflow at ${w}px (with results)`,await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),await pg.evaluate(()=>document.documentElement.scrollWidth))}
 await pg.setViewportSize({width:320,height:800});ok('320px: idea inputs and buttons inside the viewport',await pg.evaluate(()=>[...document.querySelectorAll('.p2-hdin,[data-cp],[data-fv],#hdgo')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})));
 done(errs)})();
