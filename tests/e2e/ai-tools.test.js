// Writer, Translator, Hashtags: live-API-only behaviour against a MOCKED backend (no real Gemini call).
const {ok,done}=require('./h');const {session,J,setTheme}=require('./h2');
const F={
 translator:{path:'/api/ai/translate',input:'#tri',go:'#trgo',msg:'#trmsg',out:pg=>pg.inputValue('#tro'),copy:'#trcopy',data:{text:'ফলাফল Result'},max:5000},
 writer:{path:'/api/ai/write',input:'#wrtopic',go:'#wrgo',msg:'#wrmsg',out:pg=>pg.inputValue('#wro'),copy:'#wrcopy',data:{text:'ফলাফল Result'},max:3000},
 hashtags:{path:'/api/ai/hashtags',input:'#htin',go:'#htgo',msg:'#htmsg',out:async pg=>(await pg.$$eval('#htchips button',b=>b.map(x=>x.textContent))).join(' '),copy:'#htcopy',data:{hashtags:['ফলাফল','Result']},max:1500}
};
const clip=pg=>pg.evaluate(()=>navigator.clipboard.readText());
const wait=pg=>pg.waitForTimeout(250);
(async()=>{
 const errors=[];
 for(const [name,f] of Object.entries(F)){
  let body=null,calls=0,reply=J(200,{ok:true,data:f.data,provider:'gemini'});
  const s=await session(name,'demo',{[f.path]:async r=>{calls++;body=JSON.parse(r.request().postData()).input;return reply(r)},'/api/status':J(200,{ok:true,features:{}})});const {pg,go}=s;
  await go(name);
  if(name=='translator')await pg.uncheck('#trauto'); /* these checks drive the manual button; automatic mode is in live-translate.test.js */
  ok(name+': no DEMO badge or demo wording, even with mode "demo" forced in config',!(await pg.$('.p2 .p2demo'))&&!/demo|ডেমো/i.test(await pg.innerText('.p2')));
  ok(name+': privacy notice shown',/Google Gemini/.test(await pg.innerText('.p2')));
  await pg.click(f.go);ok(name+': empty input rejected without a request',/first/i.test(await pg.innerText(f.msg))&&calls==0);
  for(const [lang,text] of [['Bengali','ঢাকায় সূর্যাস্তের ছবি'],['English','Sunset photos in Dhaka'],['Banglish','ami bhalo achi, tumi kemon acho']]){
   await pg.fill(f.input,text);await pg.click(f.go);await wait(pg);
   ok(`${name}: ${lang} input is sent unchanged and the API result is shown`,body&&body.text==text&&/ফলাফল/.test(await f.out(pg)),[body,await f.out(pg)])}
  await pg.click(f.copy);await wait(pg);ok(name+': copy puts the result on the clipboard',/ফলাফল/.test(await clip(pg)));
  await pg.fill(f.input,'x'.repeat(f.max+50));ok(name+': input is capped at '+f.max,(await pg.inputValue(f.input)).length==f.max);
  await pg.fill(f.input,'loading check');let release;const gate=new Promise(r=>release=r);calls=0;reply=async r=>{await gate;return J(200,{ok:true,data:f.data,provider:'gemini'})(r)};
  await pg.click(f.go);await wait(pg);
  ok(name+': loading state disables the button',await pg.isDisabled(f.go)&&!!(await pg.$('.p2-busy')));
  await pg.evaluate(s=>document.querySelector(s).click(),f.go);await pg.press(f.input,name=='writer'?'Tab':'Control+Enter');await wait(pg);
  ok(name+': no duplicate request while busy',calls==1,calls);release();await wait(pg);
  for(const [label,h,re] of [
    ['429',J(429,{ok:false,error:{code:'rate_limited'}},{'Retry-After':'30'}),/30 seconds/],
    ['502 provider error',J(502,{ok:false,error:{code:'bad_upstream'}}),/could not produce/i],
    ['503 not configured',J(503,{ok:false,error:{code:'not_configured'}}),/unavailable/i],
    ['504 timeout',J(504,{ok:false,error:{code:'upstream_timeout'}}),/in time/i],
    ['network failure',r=>r.abort('failed'),/could not reach/i],
    ['client timeout',async r=>{await new Promise(x=>setTimeout(x,2200));return r.abort()},/in time/i],
    ['bad response shape',J(200,{hello:1}),/went wrong/i],
    ['401',J(401,{ok:false,error:{code:'unauthorized'}}),/sign in/i]]){
   reply=h;await pg.fill(f.input,'error '+label);await pg.click(f.go);await pg.waitForTimeout(label=='client timeout'?2600:300);
   const msg=await pg.innerText(f.msg);
   ok(`${name}: ${label} shows a clear error and no demo output`,re.test(msg)&&!/demo/i.test(await pg.innerText('.p2')),msg);
   if(name!='writer')ok(`${name}: ${label} leaves no stale result`,(await f.out(pg))=='',await f.out(pg))}
  await pg.evaluate(()=>{TN_API.auth.token=async()=>null});calls=0;await pg.click(f.go);await wait(pg);
  ok(name+': signed out sends nothing and offers sign in',calls==0&&!!(await pg.$('.p2 a[href="#login"]')));
  for(const w of [360,1280])for(const th of ['light','dark']){await pg.setViewportSize({width:w,height:800});await setTheme(pg,th);
   ok(`${name}: no horizontal overflow at ${w}px ${th}`,await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.SHOTS)await pg.screenshot({path:`${process.env.SHOTS}/${name}-${w}-${th}.png`,fullPage:true})}
  errors.push(...s.errs);await s.b.close()}
 // feature-specific options reach the request
 {let body;const s=await session('writer','api',{'/api/ai/write':async r=>{body=JSON.parse(r.request().postData()).input;return J(200,{ok:true,data:{text:'ok'}})(r)}});const {pg}=s;await s.go('writer');
  for(const type of ['caption','facebook','instagram','bio','description','product','marketing','post']){await pg.selectOption('#wrtype',type);await pg.fill('#wrtopic','tea');await pg.click('#wrgo');await wait(pg);ok('writer type '+type+' is sent',body.type==type&&body.mode=='generate',body)}
  await pg.selectOption('#wrlang','banglish');await pg.selectOption('#wrtone','persuasive');await pg.click('#wrgo');await wait(pg);ok('writer language and tone are sent',body.lang=='banglish'&&body.tone=='persuasive',body);
  await pg.click('#wrre');await wait(pg);ok('regenerate asks for a new variation',body.variant==1,body);
  for(const task of ['rewrite','grammar','expand','summarize']){await pg.selectOption('#wrtask',task);await pg.fill('#wrtopic','Line one.\nLine two.');await pg.click('#wrgo');await wait(pg);ok('writer task '+task+' keeps line breaks and uses the input language',body.mode==task&&body.lang=='auto'&&body.text=='Line one.\nLine two.',body)}
  errors.push(...s.errs);await s.b.close()}
 {let body;const s=await session('translator','api',{'/api/ai/translate':async r=>{body=JSON.parse(r.request().postData()).input;return J(200,{ok:true,data:{text:'বাইরে'}})(r)}});const {pg}=s;await s.go('translator');await pg.uncheck('#trauto');
  ok('translator defaults to auto-detect → English, swap disabled',(await pg.inputValue('#trf'))=='auto'&&(await pg.inputValue('#trt'))=='en'&&await pg.isDisabled('#trswap'));
  await pg.fill('#tri','kemon acho');await pg.click('#trgo');await wait(pg);ok('auto-detect is sent',body.from=='auto'&&body.to=='en',body);
  await pg.selectOption('#trf','en');await pg.selectOption('#trt','ar');await pg.fill('#tri','hello');await pg.click('#trgo');await wait(pg);ok('other languages are sent',body.from=='en'&&body.to=='ar',body);
  await pg.click('#trswap');ok('swap exchanges languages and carries the output',(await pg.inputValue('#trf'))=='ar'&&(await pg.inputValue('#tri'))=='বাইরে');
  await pg.selectOption('#trt','ar');await pg.click('#trgo');ok('same language on both sides is rejected',/different/i.test(await pg.innerText('#trmsg')));
  errors.push(...s.errs);await s.b.close()}
 {let body;const s=await session('hashtags','api',{'/api/ai/hashtags':async r=>{body=JSON.parse(r.request().postData()).input;return J(200,{ok:true,data:{hashtags:['চা','Tea','#Tea_time']}})(r)}});const {pg}=s;await s.go('hashtags');
  for(const plat of ['facebook','instagram','tiktok','youtube']){await pg.selectOption('#htplat',plat);await pg.selectOption('#htlang','both');await pg.fill('#htin','tea stall');await pg.click('#htgo');await wait(pg);ok('hashtags '+plat+' mixed language is sent',body.platform==plat&&body.lang=='both',body)}
  await pg.click('#htcopy');await wait(pg);ok('copy selected copies all tags with one #',(await clip(pg))=='#চা #Tea #Tea_time',await clip(pg));
  ok('no trending claim',/No live trend/.test(await pg.innerText('#htdisc')));
  errors.push(...s.errs);await s.b.close()}
 done(errors);
})().catch(e=>{console.error(e);process.exit(1)});
