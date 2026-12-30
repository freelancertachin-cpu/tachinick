// AI Application Maker, Text Toolkit AI actions and translator direction, against a MOCKED backend (no real Gemini call).
const {ok,done}=require('./h');const {session,J,contrast,setTheme}=require('./h2');
const wait=(pg,ms)=>pg.waitForTimeout(ms||300);
(async()=>{const errors=[];
 /* ---- Application Maker: AI ---- */
 {let body,calls=0,reply=J(200,{ok:true,data:{text:'তারিখ: [তারিখ]\n\nবরাবর,\nব্যবস্থাপক\n[প্রতিষ্ঠানের নাম]\n\nবিষয়: ছুটির আবেদন।\n\nজনাব,\n<b>x</b>\n\nবিনীত\nকরিম'}});
  const s=await session('application','api',{'/api/ai/application':async r=>{calls++;body=JSON.parse(r.request().postData()).input;return reply(r)}});const {pg}=s;await s.go('application');
  await pg.click('[data-a="goai"]');ok('ai: privacy notice names Google Gemini',/Google Gemini/.test(await pg.innerText('.ai-priv')));
  await pg.click('[data-a="ai"]');ok('ai: empty request is rejected locally',calls==0&&/Describe the application/.test(await pg.innerText('.t4main')));
  const need='আমি করিম, বোনের বিয়ের জন্য ৩ দিনের ছুটি চাই। ফোন 01712345678, তারিখ 10/01/2027';
  await pg.fill('#t4-need',need);await pg.click('[data-a="ai"]');await wait(pg);
  ok('ai: facts sent unchanged, language auto; phone and dates do not trigger consent',calls==1&&body.text==need&&body.lang=='auto'&&body.reference==''&&!!body.date,body);
  let v=await pg.inputValue('#t4-out');ok('ai: result is editable and marked as AI',/বিষয়: ছুটির আবেদন/.test(v)&&/Written by AI/.test(await pg.innerText('.t4main')));
  ok('ai: missing details are listed',/\[প্রতিষ্ঠানের নাম\]/.test(await pg.innerText('.t4main [role="status"]')));
  await pg.click('[data-a="regen"]');await wait(pg);ok('ai: regenerate sends a new variant',calls==2&&body.variant==1,body);
  await pg.fill('#t4-out',v+'\nমানুয়াল');pg.once('dialog',d=>d.dismiss());await pg.click('[data-a="regen"]');await wait(pg);ok('ai: regenerate asks before replacing manual edits',calls==2&&(await pg.inputValue('#t4-out')).endsWith('মানুয়াল'));
  await pg.click('[data-a="copy"]');await wait(pg);ok('ai: copy',(await pg.evaluate(()=>navigator.clipboard.readText())).endsWith('মানুয়াল'));
  const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('[data-a="txt"]')]);ok('ai: TXT download',d.suggestedFilename()=='application.txt'&&require('fs').readFileSync(await d.path(),'utf8').includes('মানুয়াল'));
  for(const th of ['dark','light']){await setTheme(pg,th);const c=await contrast(pg,'#t4-out');ok('ai: preview readable in '+th,c>=4.5,c)}
  await setTheme(pg,'dark');await pg.evaluate(()=>window.print=()=>{});await pg.click('[data-a="print"]');await pg.emulateMedia({media:'print'});
  const pc=await contrast(pg,'#t4print');ok('ai: print is readable from dark theme, document only, no HTML injection',pc>=7&&await pg.evaluate(()=>getComputedStyle(document.querySelector('#app')).display=='none'&&!document.querySelector('#t4print b')),pc);
  const pdf=await pg.pdf({format:'A4'});ok('ai: PDF renders',pdf.length>5000&&pdf.slice(0,4).toString()=='%PDF',pdf.length);await pg.emulateMedia({media:'screen'});await setTheme(pg,'light');
  await pg.click('[data-a="reset"]');await pg.click('[data-a="goai"]');
  for(const t of ['আমার এনআইডি সংশোধন দরকার','my number is 1234567890123','date of birth wrong in certificate']){calls=0;await pg.fill('#t4-need',t);await pg.click('[data-a="ai"]');await wait(pg,150);ok('ai: sensitive text is held for permission: '+t,calls==0&&!!(await pg.$('[data-k="allow"]')))}
  await pg.check('[data-k="allow"]');await pg.click('[data-a="ai"]');await wait(pg);ok('ai: sent after explicit permission',calls==1);
  await pg.click('[data-a="reset"]');await pg.click('[data-a="goai"]');await pg.fill('#t4-need','leave request');await pg.selectOption('#t4-doc2','en');
  for(const [label,h,re] of [['429',J(429,{ok:false},{'Retry-After':'30'}),/30 seconds/],['404 route not deployed',J(404,{}),/could not reach|unavailable/i],['502',J(502,{ok:false}),/unavailable|could not/i],['network',r=>r.abort('failed'),/could not reach/i],['empty text',J(200,{ok:true,data:{text:''}}),/went wrong/i],['401',J(401,{ok:false}),/sign in/i]]){
   reply=h;await pg.click('[data-a="ai"]');await wait(pg);const m=await pg.innerText('.t4main');ok('ai: '+label+' shows an error and keeps the request',re.test(m)&&(await pg.inputValue('#t4-need'))=='leave request'&&!(await pg.$('#t4-out')),m.slice(-250))}
  await pg.evaluate(()=>{TN_API.auth.token=async()=>null});calls=0;await pg.click('[data-a="ai"]');await wait(pg);ok('ai: signed out sends nothing and offers sign in',calls==0&&!!(await pg.$('.t4main a[href="#login"]')));
  /* templates still work with no AI, and a template draft can be sent as reference */
  await pg.click('[data-a="pick"]');await pg.click('[data-a="cat"][data-v="leave"]');await pg.click('[data-a="tpl"][data-v="ill"]');
  for(const [k,val] of [['name','Karim'],['inst','ABC Ltd'],['recipient','Manager'],['reason','fever'],['start','2026-12-10'],['end','2026-12-11']])await pg.fill('#t4-'+k,val);
  await pg.click('form .t4go');ok('template works signed out',(await pg.inputValue('#t4-out')).includes('ABC Ltd'));
  await pg.evaluate(()=>{TN_API.auth.token=async()=>'test-token'});reply=J(200,{ok:true,data:{text:'Subject: polished ABC Ltd'}});calls=0;await pg.click('[data-a="polish"]');await wait(pg);
  ok('polish sends the draft as reference',calls==1&&body.reference.includes('ABC Ltd')&&/polished/.test(await pg.inputValue('#t4-out')),body);
  ok('ai: no horizontal overflow at 360px',await pg.setViewportSize({width:360,height:700}).then(()=>pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)));
  errors.push(...s.errs);await s.b.close()}
 /* ---- Text Toolkit AI ---- */
 {let body,calls=0,reply=J(200,{ok:true,data:{text:'AI OUTPUT'}});
  const s=await session('writer','api',{'/api/ai/write':async r=>{calls++;body=JSON.parse(r.request().postData()).input;return reply(r)}});const {pg}=s;await s.go('textkit');
  await pg.click('[data-ai="grammar"]');ok('textkit ai: empty input sends nothing',calls==0);
  for(const mode of ['grammar','rewrite','summarize','shorten','expand']){await pg.fill('#tkt','he go to school');await pg.click(`[data-ai="${mode}"]`);await wait(pg);ok('textkit ai '+mode+': request and result',body.mode==mode&&body.text=='he go to school'&&(await pg.inputValue('#tkt'))=='AI OUTPUT',body);await pg.click('#tkundo');ok('textkit ai '+mode+': undo restores',(await pg.inputValue('#tkt'))=='he go to school')}
  calls=0;await pg.fill('#tkt','x'.repeat(3001));await pg.click('[data-ai="grammar"]');ok('textkit ai: over 3000 characters is not sent',calls==0&&/3000/.test(await pg.innerText('#tkmsg')));
  calls=0;await pg.fill('#tkt','abc');await pg.click('[data-op="upper"]');ok('textkit: local operation makes no AI request',calls==0&&(await pg.inputValue('#tkt'))=='ABC');
  reply=J(503,{ok:false});await pg.click('[data-ai="rewrite"]');await wait(pg);ok('textkit ai: failure keeps the text',(await pg.inputValue('#tkt'))=='ABC'&&/unavailable|could not reach/i.test(await pg.innerText('#tkmsg')));
  let release;const gate=new Promise(r=>release=r);reply=async r=>{await gate;return J(200,{ok:true,data:{text:'LATE'}})(r)};await pg.click('[data-ai="rewrite"]');await wait(pg,150);await pg.fill('#tkt','typed meanwhile');release();await wait(pg);
  ok('textkit ai: stale result is not applied over new typing',(await pg.inputValue('#tkt'))=='typed meanwhile');
  errors.push(...s.errs);await s.b.close()}
 /* ---- Translator direction ---- */
 {let body;const s=await session('translator','api',{'/api/ai/translate':async r=>{body=JSON.parse(r.request().postData()).input;return J(200,{ok:true,data:{text:'ok'}})(r)}});const {pg}=s;await s.go('translator');
  await pg.uncheck('#trauto');const run=async(text,to)=>{await pg.selectOption('#trf','auto');await pg.selectOption('#trt',to);await pg.fill('#tri',text);await pg.click('#trgo');await wait(pg)};
  await run('আমি ভাত খাই','bn');ok('Bengali text with Bengali target goes to English',body.to=='en'&&(await pg.inputValue('#trt'))=='en',body);
  await run('What is the price of this?','en');ok('English text with English target goes to Bengali',body.to=='bn',body);
  await run('ami tomake valobashi','en');ok('Banglish is not flipped',body.to=='en',body);
  await run('আমি ভাত খাই','en');ok('normal direction unchanged',body.to=='en',body);
  await run('Hola, como estas','en');ok('Spanish is not treated as English',body.to=='en',body);
  errors.push(...s.errs);await s.b.close()}
 done(errors);
})().catch(e=>{console.error(e);process.exit(1)});
