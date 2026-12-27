// Background Remover (#bgremove): live API only. Fake backend; checks validation, auth, errors, result, download, mobile, themes.
const {ok,done}=require('./h');const {session,J,contrast,setTheme}=require('./h2');
const fs=require('fs'),path=require('path');
const FX=path.resolve(__dirname,'../fixtures'),F=n=>path.join(FX,n),TMP='/tmp/tn_bg_test';fs.mkdirSync(TMP,{recursive:true});
const API='/api/image/remove-background';
const png=fs.readFileSync(F('bg_alpha.png'));
const good=J(200,{ok:true,data:{imageBase64:png.toString('base64'),mime:'image/png'},provider:'clearbackdrop'});
const msg=pg=>pg.innerText('#bgmsg');
const posts=s=>s.net.filter(x=>/^ROUTED POST/.test(x)).length;
const open=async routes=>{const s=await session('bgremove','api',routes);await s.go('bgremove');return s};
const pick=async(pg,f)=>{await pg.setInputFiles('#bgfile',f);await pg.waitForTimeout(400)};
(async()=>{
 let body,s=await open({[API]:r=>{body=JSON.parse(r.request().postData());return good(r)}});let pg=s.pg;
 ok('H1 is Background Remover, no DEMO label',/Background Remover/.test(await pg.innerText('h1'))&&(await pg.$$('.p2demo')).length==0);
 ok('no colour/tolerance demo controls exist',!(await pg.$('#bgtol'))&&!(await pg.$('#bgcol'))&&!(await pg.$('#bgafter')));
 ok('privacy notice names ClearBackdrop before upload',/ClearBackdrop/.test(await pg.innerText('#bgprivacy')));
 for(const [f,re,n] of [['doc.pdf',/not supported/i,'PDF'],['pic.bmp',/not supported/i,'BMP'],['anim.gif',/not supported/i,'GIF'],['corrupt.png',/could not be read/i,'corrupt PNG']]){await pick(pg,F(f));ok(n+' is rejected with a clear message',re.test(await msg(pg))&&!!(await pg.$('#bgdrop')),await msg(pg))}
 fs.writeFileSync(path.join(TMP,'empty.png'),'');await pick(pg,path.join(TMP,'empty.png'));ok('empty file rejected',/empty/i.test(await msg(pg)));
 await pg.evaluate(()=>{TN_API.config.bgremove.maxInputBytes=1000});await pick(pg,F('bg_green.png'));ok('file over the size limit is rejected',/larger than/.test(await msg(pg)));
 await pg.evaluate(()=>{TN_API.config.bgremove.maxInputBytes=8000000});ok('nothing was uploaded for rejected files',posts(s)==0,s.net);
 await pick(pg,F('bg_green.png'));
 ok('preview and size shown; download disabled until a result exists',/400×300/.test(await pg.innerText('.p2-two'))&&await pg.isDisabled('#bgdl'));
 ok('choosing an image does not upload it by itself',posts(s)==0);
 await pg.click('#bgapi');await pg.waitForSelector('#bgout');
 ok('request is {feature, input:{imageBase64, mime}} with the original bytes',body.feature=='bgremove'&&body.input.mime=='image/png'&&Buffer.from(body.input.imageBase64,'base64').equals(fs.readFileSync(F('bg_green.png'))),Object.keys(body.input));
 ok('success message shown',/Background removed/.test(await msg(pg)));
 const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('#bgdl')]);const out=path.join(TMP,'r.png');await d.saveAs(out);
 ok('download is exactly the backend PNG, named <original>-no-bg.png',fs.readFileSync(out).equals(png)&&d.suggestedFilename()=='bg_green-no-bg.png',d.suggestedFilename());
 await pg.click('[data-pv=black]');ok('preview background swatch works',await pg.evaluate(()=>getComputedStyle(document.getElementById('bgpv')).backgroundColor=='rgb(0, 0, 0)'));
 await pg.click('#bgnew');ok('"Another image" returns to the empty state',!!(await pg.$('#bgdrop'))&&!(await pg.$('#bgdl')));
 const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.focus('#bgdrop').then(()=>pg.keyboard.press('Enter'))]);await fc.setFiles(F('photo.jpg'));await pg.waitForTimeout(400);ok('keyboard opens the file chooser; JPEG accepted',!!(await pg.$('#bgapi')));
 await pg.click('#bgnew');await pick(pg,F('pic.webp'));ok('WebP accepted',!!(await pg.$('#bgapi')));
 await pg.setViewportSize({width:320,height:700});await pg.click('#bgapi');await pg.waitForSelector('#bgout');
 ok('320px: no horizontal overflow',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 ok('buttons are at least 40px tall',await pg.evaluate(()=>[...document.querySelectorAll('#bgdl,#bgnew,#bgapi')].every(b=>b.getBoundingClientRect().height>=40)));
 for(const th of ['light','dark']){await setTheme(pg,th);await pg.waitForTimeout(150);const c=[await contrast(pg,'h1'),await contrast(pg,'#bgprivacy'),await contrast(pg,'.p2-pane h2'),await contrast(pg,'#bgmsg')];ok(th+' theme: text contrast >= 4.5:1',c.every(x=>x>=4.5),c)}
 ok('no page errors',s.errs.length==0,s.errs);await s.b.close();
 // errors are shown as errors: never a fake result
 for(const [n,route,re] of [['503 not_configured',J(503,{ok:false,error:{code:'not_configured'}}),/unavailable on the server/],['404',J(404,{}),/could not be removed/],['network failure',r=>r.abort(),/could not be removed/],['bad shape',J(200,{hello:1}),/could not be removed/],['missing image in data',J(200,{ok:true,data:{},provider:'x'}),/could not be removed/],['429',J(429,{ok:false,error:{code:'rate_limited'}},{'Retry-After':'6'}),/6 seconds/]]){
  s=await open({[API]:route});pg=s.pg;await pick(pg,F('bg_green.png'));await pg.click('#bgapi');await pg.waitForTimeout(600);
  ok(n+': real error shown, no result, download disabled, button usable again',re.test(await msg(pg))&&!(await pg.$('#bgout'))&&await pg.isDisabled('#bgdl')&&!(await pg.isDisabled('#bgapi')),await msg(pg));await s.b.close()}
 // loading state and no duplicate requests
 s=await open({[API]:async r=>{await new Promise(x=>setTimeout(x,700));return good(r)}});pg=s.pg;await pick(pg,F('bg_green.png'));await pg.click('#bgapi');await pg.waitForTimeout(150);
 ok('processing state: button disabled with "Processing…"',await pg.isDisabled('#bgapi')&&/Processing/.test(await pg.innerText('#bgapi')));
 await pg.evaluate(()=>document.getElementById('bgapi').click());await pg.waitForSelector('#bgout');ok('only one request sent',posts(s)==1,s.net);await s.b.close();
 // signed out
 s=await open({[API]:good});pg=s.pg;await pg.evaluate(()=>{TN_API.auth.token=async()=>null;location.hash='tools'});await pg.waitForTimeout(250);await s.go('bgremove');
 ok('signed out: sign-in notice and button shown up front',/sign in/i.test(await pg.innerText('#bgauth'))&&!!(await pg.$('.p2 [data-go=login]')));
 await pick(pg,F('bg_green.png'));await pg.click('#bgapi');await pg.waitForTimeout(400);
 ok('signed out: asks to sign in, sends nothing, shows no result',/Sign in/.test(await msg(pg))&&posts(s)==0&&!(await pg.$('#bgout')),await msg(pg));await s.b.close();
 s=await open({[API]:J(401,{ok:false,error:{code:'unauthorized'}})});pg=s.pg;await pick(pg,F('bg_green.png'));await pg.click('#bgapi');await pg.waitForTimeout(500);
 ok('server 401: sign-in message, no result',/Sign in/.test(await msg(pg))&&!(await pg.$('#bgout')));
 await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(300);ok('Bengali interface',/ব্যাকগ্রাউন্ড রিমুভার/.test(await pg.innerText('h1'))&&/সাইন ইন/.test(await pg.innerText('.p2')));
 done(s.errs);
})().catch(e=>{console.error(e);process.exit(1)});
