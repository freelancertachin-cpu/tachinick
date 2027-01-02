// Real guest image translation on the live site: no sign-in, real Render backend, real Gemini. Uses two provider requests.
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch(),pg=await(await b.newContext({viewport:{width:390,height:844},acceptDownloads:true})).newPage();let failed=0;
 const ok=(n,c,x)=>{console.log((c?'PASS ':'FAIL ')+n+(x===undefined?'':'  ['+x+']'));if(!c)failed++};
 const seen=[];pg.on('request',r=>{if(r.method()==='POST'&&/translate-image/.test(r.url()))seen.push({auth:!!r.headers().authorization,url:r.url()})});
 pg.on('response',r=>{if(r.request().method()==='POST'&&/translate-image/.test(r.url()))console.log('response',r.status())});
 await pg.addInitScript(()=>{try{localStorage.setItem('tn_l','en')}catch(e){}});
 await pg.goto('https://tachinick-880ab.web.app/#translator',{waitUntil:'load'});await pg.click('[data-trtab=image]');
 await pg.setInputFiles('#imfile','tests/fixtures/sign-en.png');await pg.waitForSelector('#imgo:not([disabled])');
 for(const to of ['bn','es']){await pg.selectOption('#imt',to);await pg.click('#imgo');
  await pg.waitForFunction(()=>/Done|\(ID:|again|sign in|Sign in|No text/.test(document.getElementById('immsg').textContent),null,{timeout:120000}).catch(()=>{});
  const msg=await pg.textContent('#immsg'),texts=await pg.$$eval('.tr-blk',a=>a.map(e=>e.textContent.replace(/\n/g,' ')));
  ok('guest real translation to '+to,/Done/.test(msg)&&texts.length>0,texts.join(' | ')||msg);
  if(to==='bn'){ok('the translation is in Bengali',/[\u0980-\u09FF]/.test(texts.join('')));fs.mkdirSync('shots',{recursive:true});await pg.screenshot({path:'shots/guest-image.png',fullPage:true});
   const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#imdl')]);const size=fs.statSync(await dl.path()).size;ok('guest download',size>1000,size+' bytes')}}
 ok('requests carried no sign-in token and went to Render',seen.length>=2&&seen.every(r=>!r.auth&&r.url.startsWith('https://tachinick-api.onrender.com/')),JSON.stringify(seen));
 await b.close();process.exit(failed?1:0)})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
