// Background Remover (#bgremove): colour-based demo engine (real canvas processing), UI states, export, API switching/fallback.
const {ok,done}=require('./h');const {session,J,contrast,setTheme}=require('./h2');
const fs=require('fs'),path=require('path'),cp=require('child_process');
const FX=path.resolve(__dirname,'../fixtures'),F=n=>path.join(FX,n),TMP='/tmp/tn_bg_test';fs.mkdirSync(TMP,{recursive:true});
const insp=(file,...pts)=>JSON.parse(cp.execFileSync('python3',['-I',path.resolve(__dirname,'../inspect_png.py'),file,...pts.map(p=>p.join(','))]).toString());
const px=(pg,sel,fx,fy)=>pg.evaluate(([sel,fx,fy])=>{const c=document.querySelector(sel),x=c.getContext('2d');return[...x.getImageData(Math.min(c.width-1,Math.floor(fx*c.width)),Math.min(c.height-1,Math.floor(fy*c.height)),1,1).data]},[sel,fx,fy]);
const partial=(pg)=>pg.evaluate(()=>{const c=document.getElementById('bgafter'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0&&d[i]<255)n++;return n});
const load=async(pg,f,wait='#bgafter')=>{await pg.setInputFiles('#bgfile',F(f));await pg.waitForFunction(w=>document.querySelector(w)||/could not|not supported|empty|larger|exceed|colour/i.test((document.getElementById('bgmsg')||{}).textContent||''),wait,{timeout:8000}).catch(()=>{});await pg.waitForTimeout(150)};
const dl=async(pg,name)=>{const[d]=await Promise.all([pg.waitForEvent('download',{timeout:10000}),pg.click('#bgdl')]);const out=path.join(TMP,name||d.suggestedFilename());await d.saveAs(out);return{file:out,name:d.suggestedFilename()}};
const setRange=(pg,id,v)=>pg.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},[id,v]);
const msg=pg=>pg.innerText('#bgmsg');
(async()=>{
 let s=await session('bgremove','demo',{});let {pg,go,errs}=s;await go('bgremove');
 ok('route #bgremove renders H1 "Background Remover"',/Background Remover/.test(await pg.innerText('h1')));
 ok('DEMO label shown in demo mode',(await pg.$$('h1 .p2demo')).length==1);
 const bar=await pg.innerText('#aibar');ok('note: basic colour-based tool, not AI-quality subject detection, not uploaded',/basic colour-based/.test(bar)&&/not AI-quality subject detection/.test(bar)&&/not uploaded/.test(bar),bar);
 ok('registry: bgremove ready in category image, no "AI required"',await pg.evaluate(()=>{const t=TN_TOOLS.find(x=>x.id=='bgremove');return t.availability=='ready'&&t.category=='image'&&tnAv(t)=='ready'}));
 ok('empty state: drop zone shown, no download button',!!(await pg.$('#bgdrop'))&&!(await pg.$('#bgdl')));
 ok('page never claims a real AI/API is connected in demo mode',!/connected to|powered by|ai model|neural/i.test(await pg.innerText('.p2')));
 // invalid files
 await load(pg,'doc.pdf','#nothing');ok('unsupported file (PDF) -> clear error, back to empty state',/not supported/i.test(await msg(pg))&&!!(await pg.$('#bgdrop')));
 await load(pg,'fake.heic','#nothing');ok('HEIC -> unsupported error',/not supported/i.test(await msg(pg)));
 await load(pg,'corrupt.png','#nothing');ok('corrupt image -> "could not be read" error',/could not be read/i.test(await msg(pg)),await msg(pg));
 fs.writeFileSync(path.join(TMP,'empty.png'),'');await pg.setInputFiles('#bgfile',path.join(TMP,'empty.png'));await pg.waitForTimeout(300);ok('empty file -> error',/empty/i.test(await msg(pg)));
 if(fs.existsSync(F('big.png'))){await load(pg,'big.png','#nothing');ok('file over 25 MB -> size error',/larger than 25 MB/.test(await msg(pg)))}
 // core: flat background, contiguous mode
 await load(pg,'bg_green.png');
 ok('image loaded: before/after canvases, size info, download enabled',!!(await pg.$('#bgbefore'))&&!!(await pg.$('#bgafter'))&&/400×300/.test(await pg.innerText('.p2-two'))&&!(await pg.isDisabled('#bgdl')));
 ok('auto colour detected from edges = #00b050',(await pg.inputValue('#bgcol'))=='#00b050');
 ok('background pixels are transparent (all four corners alpha 0)',(await Promise.all([[.01,.01],[.99,.01],[.01,.99],[.99,.99]].map(p=>px(pg,'#bgafter',...p)))).every(p=>p[3]==0));
 ok('subject stays opaque (disc centre-left alpha 255, colour red)',await px(pg,'#bgafter',.38,.5).then(p=>p[3]==255&&p[0]>180&&p[1]<60));
 ok('same-colour hole inside the subject is kept in "connected to edges" mode',(await px(pg,'#bgafter',.5,.5))[3]==255);
 const pct=async()=>+(await pg.innerText('#bgpct')).replace('%','');
 const expectBg=(1-(Math.PI*90*90)/(400*300))*100;ok('removed % matches the real geometry (~'+expectBg.toFixed(0)+'%)',Math.abs(await pct()-expectBg)<2,[await pct(),expectBg]);
 await pg.uncheck('#bgcont');await pg.waitForTimeout(150);
 ok('"connected" off: the hole of background colour inside the subject is also removed',(await px(pg,'#bgafter',.5,.5))[3]==0&&(await px(pg,'#bgafter',.38,.5))[3]==255);
 await pg.check('#bgcont');await pg.waitForTimeout(150);ok('"connected" on again restores the hole',(await px(pg,'#bgafter',.5,.5))[3]==255);
 // before canvas unchanged by processing
 ok('"Before" canvas is the untouched original (corner still green, opaque)',await px(pg,'#bgbefore',.01,.01).then(p=>p[0]==0&&p[1]==176&&p[2]==80&&p[3]==255));
 // picking colour by click
 const box=await pg.locator('#bgbefore').boundingBox();
 await pg.mouse.click(box.x+box.width*.38,box.y+box.height*.5);await pg.waitForTimeout(150);
 ok('clicking the image picks that colour (red) and updates the colour input',(await pg.inputValue('#bgcol'))=='#d02020',await pg.inputValue('#bgcol'));
 ok('contiguous + picked colour not on the edge: nothing removed, guidance shown',/Nothing was removed/.test(await pg.innerText('#bginfo'))&&(await px(pg,'#bgafter',.01,.01))[3]==255);
 await pg.uncheck('#bgcont');await pg.waitForTimeout(150);
 ok('global mode + picked red: the red subject becomes transparent, green stays',(await px(pg,'#bgafter',.38,.5))[3]==0&&(await px(pg,'#bgafter',.01,.01))[3]==255);
 await pg.check('#bgcont');
 await pg.click('#bgauto');await pg.waitForTimeout(150);ok('Auto-detect button restores the edge colour',(await pg.inputValue('#bgcol'))=='#00b050'&&(await px(pg,'#bgafter',.01,.01))[3]==0);
 await pg.evaluate(()=>{const e=document.getElementById('bgcol');e.value='#d02020';e.dispatchEvent(new Event('input',{bubbles:true}))});await pg.waitForTimeout(150);
 ok('custom colour input works (typed colour is used)',(await px(pg,'#bgafter',.01,.01))[3]==255&&/Nothing was removed/.test(await pg.innerText('#bginfo')));
 await pg.click('#bgauto');await pg.waitForTimeout(150);
 // preview background
 for(const [k,css] of [['white','rgb(255, 255, 255)'],['black','rgb(0, 0, 0)'],['blue','rgb(43, 75, 219)']]){await pg.click(`[data-pv=${k}]`);ok('preview background '+k+' applied and marked pressed',await pg.evaluate(([k,css])=>getComputedStyle(document.getElementById('bgpv')).backgroundColor==css&&document.querySelector('[data-pv='+k+']').getAttribute('aria-pressed')=='true',[k,css]))}
 ok('preview background does not change the pixels (corner still alpha 0)',(await px(pg,'#bgafter',.01,.01))[3]==0);
 await pg.click('[data-pv=checker]');
 // tolerance on a noisy JPEG
 await pg.click('#bgnew');ok('"Another image" returns to the empty state',!!(await pg.$('#bgdrop')));
 await load(pg,'bg_noisy.jpg');
 await setRange(pg,'bgtol',0);await pg.waitForTimeout(150);const p0=await pct();
 await setRange(pg,'bgtol',25);await pg.waitForTimeout(150);const p25=await pct();
 const expN=(1-150*150/(400*300))*100;ok('tolerance 0 removes little of a noisy background, 25 removes it all (~'+expN.toFixed(0)+'%)',p0<20&&Math.abs(p25-expN)<3,[p0,p25]);
 ok('tolerance slider value label updates',(await pg.innerText('#bgtolv'))=='25');
 ok('noisy background: all corners transparent at tolerance 25, blue subject opaque',(await Promise.all([[.01,.01],[.99,.01],[.01,.99],[.99,.99]].map(p=>px(pg,'#bgafter',...p)))).every(p=>p[3]==0)&&(await px(pg,'#bgafter',.5,.5))[3]==255);
 await setRange(pg,'bgtol',100);await pg.waitForTimeout(150);ok('tolerance 100 still keeps the strongly different (blue) subject',(await px(pg,'#bgafter',.5,.5))[3]==255);
 await setRange(pg,'bgtol',25);
 // soft edges on anti-aliased disc
 await pg.click('#bgnew');await load(pg,'bg_aa.png');
 await setRange(pg,'bgtol',8);await setRange(pg,'bgsoft',0);await pg.waitForTimeout(150);const hard=await partial(pg);
 await setRange(pg,'bgsoft',10);await pg.waitForTimeout(150);const soft=await partial(pg);
 ok('edge softness 0 gives only fully transparent/opaque pixels; 10 adds semi-transparent edge pixels',hard==0&&soft>20,[hard,soft]);
 // export: exact result in the downloaded PNG
 await pg.click('#bgnew');await load(pg,'bg_green.png');await setRange(pg,'bgsoft',0);
 let d=await dl(pg);const r=insp(d.file,[.01,.01],[.99,.99],[.38,.5],[.5,.5]);
 ok('download name is "<original>-no-bg.png"',d.name=='bg_green-no-bg.png',d.name);
 ok('downloaded file is a real PNG with alpha at the original size 400×300',r.format=='PNG'&&r.mode=='RGBA'&&r.size[0]==400&&r.size[1]==300,r);
 ok('PNG pixels: corners alpha 0, subject alpha 255 with original red, hole alpha 255',r.points[0][3]==0&&r.points[1][3]==0&&r.points[2][3]==255&&r.points[2][0]==208&&r.points[3][3]==255,r.points);
 ok('PNG transparent fraction equals the on-screen "Removed %"',Math.abs(r.transparent*100-await pct())<1.5,[r.transparent*100,await pct()]);
 ok('success message shows size and dimensions',/Download started \(400×300/.test(await msg(pg)));
 // changed settings are used for the export
 await pg.uncheck('#bgcont');await pg.waitForTimeout(100);d=await dl(pg,'global.png');const g=insp(d.file,[.5,.5],[.01,.01]);ok('export uses the current settings (hole removed when "connected" is off)',g.points[0][3]==0&&g.points[1][3]==0,g.points);
 await pg.check('#bgcont');
 // anti-aliased export keeps partial alpha
 await pg.click('#bgnew');await load(pg,'bg_aa.png');await setRange(pg,'bgtol',8);await setRange(pg,'bgsoft',10);await pg.waitForTimeout(100);d=await dl(pg,'aa.png');ok('soft export contains semi-transparent edge pixels',insp(d.file).partial>20);
 // big image scaled on export
 await pg.click('#bgnew');await load(pg,'bg_wide.png');
 ok('large image: scaling notice shown',/scaled down/.test(await msg(pg)),await msg(pg));
 d=await dl(pg,'wide.png');const w=insp(d.file,[.01,.5],[.5,.5]);ok('5000×200 exports at 4096×164 (longest side capped), bar opaque, background transparent',w.size[0]==4096&&w.size[1]==164&&w.points[0][3]==0&&w.points[1][3]==255,w);
 // transparent border / busy border / 1px
 await pg.click('#bgnew');await load(pg,'bg_alpha.png');ok('image whose border is already transparent: "no solid background colour" guidance',/No solid background colour/.test(await msg(pg)),await msg(pg));
 await pg.click('#bgdl');await pg.waitForTimeout(200);ok('export blocked with the same guidance (no empty/garbage file)',/No solid background colour/.test(await msg(pg)));
 await pg.click('#bgnew');await load(pg,'bg_busy.png');const bp=await pct();ok('busy random-colour border: almost nothing removed (<5%) instead of a wrong cut-out',bp<5,bp);
 await pg.click('#bgnew');await load(pg,'bg_1px.png');d=await dl(pg,'one.png');ok('1×1 image loads and exports a valid PNG',insp(d.file).size.join()=='1,1');
 // loading + busy + encode error
 await pg.click('#bgnew');await pg.evaluate(()=>{window.__cib=window.createImageBitmap;window.createImageBitmap=function(){const a=arguments;return new Promise(r=>setTimeout(r,500)).then(()=>window.__cib.apply(window,a))}});
 await pg.setInputFiles('#bgfile',F('bg_green.png'));await pg.waitForTimeout(150);ok('loading state: "Reading image…" shown',/Reading image/.test(await pg.innerText('.p2')));
 await pg.waitForSelector('#bgafter');await pg.evaluate(()=>{window.createImageBitmap=window.__cib});
 await pg.evaluate(()=>{window.__tb=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(cb,t,q){const self=this;setTimeout(()=>window.__tb.call(self,cb,t,q),600)}});
 const dlp=pg.waitForEvent('download');await pg.click('#bgdl');await pg.waitForTimeout(200);ok('export busy state: button disabled with "Preparing PNG…"',await pg.isDisabled('#bgdl')&&/Preparing PNG/.test(await pg.innerText('#bgdl')));await dlp;await pg.waitForTimeout(300);
 await pg.evaluate(()=>{HTMLCanvasElement.prototype.toBlob=function(cb){setTimeout(()=>cb(null),10)}});await pg.click('#bgdl');await pg.waitForTimeout(300);
 ok('encode failure -> clear error, button usable again',/Could not create the PNG/.test(await msg(pg))&&!(await pg.isDisabled('#bgdl')));
 await pg.evaluate(()=>{HTMLCanvasElement.prototype.toBlob=window.__tb});
 // keyboard + drag and drop
 await pg.click('#bgnew');const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.focus('#bgdrop').then(()=>pg.keyboard.press('Enter'))]);ok('drop zone opens the file chooser from the keyboard (Enter)',!!fc);await fc.setFiles(F('bg_green.png'));await pg.waitForSelector('#bgafter');
 await pg.click('#bgnew');const b64=fs.readFileSync(F('bg_green.png')).toString('base64');
 await pg.evaluate(async b=>{const bin=atob(b),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const dt=new DataTransfer();dt.items.add(new File([u],'dropped.png',{type:'image/png'}));document.getElementById('bgdrop').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}))},b64);
 await pg.waitForSelector('#bgafter');d=await dl(pg,'dropped.png');ok('drag-and-drop loads the dropped file (export is named after it)',d.name=='dropped-no-bg.png',d.name);
 // demo provider contract
 const pr=await pg.evaluate(async b=>{const r=await TN_API.run('bgremove',{imageBase64:b,mime:'image/png'});return{mode:r.mode,live:r.live,fell:r.fellBack,mime:r.data.mime,len:r.data.imageBase64.length,b:r.data.imageBase64}},b64);
 fs.writeFileSync(path.join(TMP,'prov.png'),Buffer.from(pr.b,'base64'));const pi=insp(path.join(TMP,'prov.png'),[.01,.01],[.38,.5]);
 ok('provider contract: TN_API.run("bgremove") in demo mode returns a transparent PNG, live=false',pr.mode=='demo'&&pr.live===false&&pr.mime=='image/png'&&pi.mode=='RGBA'&&pi.points[0][3]==0&&pi.points[1][3]==255,[pr.mode,pi]);
 const bad=await pg.evaluate(async()=>{try{await TN_API.run('bgremove',{imageBase64:'AAAA',mime:'image/png'});return 'no error'}catch(e){return e.code}});ok('provider rejects undecodable input with bad_request (no crash)',bad=='bad_request',bad);
 // privacy / network
 ok('demo mode: no network requests at all (image never uploaded)',s.net.length==0,s.net);
 await s.ctx.setOffline(true);await pg.click('#bgnew');await load(pg,'bg_green.png');ok('works fully offline',(await px(pg,'#bgafter',.01,.01))[3]==0);d=await dl(pg,'off.png');ok('offline export works',insp(d.file).format=='PNG');await s.ctx.setOffline(false);
 // Bengali + state kept
 await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(300);
 const bt=await pg.innerText('.p2');ok('Bengali interface: title, labels, buttons, notes in Bengali; DEMO label kept',/ব্যাকগ্রাউন্ড রিমুভার/.test(await pg.innerText('h1'))&&/ব্যাকগ্রাউন্ডের রঙ/.test(bt)&&/স্বচ্ছ PNG ডাউনলোড/.test(bt)&&/সহনশীলতা/.test(bt)&&/ডেমো মোড/.test(await pg.innerText('#aibar'))&&(await pg.$$('h1 .p2demo')).length==1,bt.slice(0,200));
 ok('language switch keeps the loaded image and the result',(await px(pg,'#bgafter',.01,.01))[3]==0&&(await px(pg,'#bgafter',.38,.5))[3]==255);
 await pg.evaluate(()=>setLang('en'));
 // mobile + themes
 await pg.setViewportSize({width:390,height:844});await go('cat-image');await go('bgremove');await load(pg,'bg_green.png');
 ok('mobile 390px: no horizontal overflow, canvases fit',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('canvas')].every(c=>c.getBoundingClientRect().width<=innerWidth)));
 ok('mobile: panes stack, controls ≥40px tall',await pg.evaluate(()=>{const a=document.querySelectorAll('.p2-pane');return a[0].getBoundingClientRect().top<a[1].getBoundingClientRect().top&&[...document.querySelectorAll('#bgdl,#bgnew,#bgauto')].every(b=>b.getBoundingClientRect().height>=40)}));
 await pg.setViewportSize({width:320,height:700});await pg.waitForTimeout(150);ok('320px: no horizontal overflow',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 for(const th of ['light','dark']){await setTheme(pg,th);await pg.waitForTimeout(100);const c=[await contrast(pg,'h1'),await contrast(pg,'#aibar'),await contrast(pg,'.p2-pane h3'),await contrast(pg,'#bginfo span'),await contrast(pg,'.p2-l2')];ok(th+' theme: text contrast ≥ 4.5:1',c.every(x=>x>=4.5),c)}
 ok('no page errors so far',errs.length==0,errs);await s.b.close();
 // ---- API mode ----
 const apiPng=fs.readFileSync(F('bg_alpha.png'));let body;
 s=await session('bgremove','api',{'/api/image/remove-background':async r=>{body=JSON.parse(r.request().postData());return J(200,{ok:true,data:{imageBase64:apiPng.toString('base64'),mime:'image/png'},provider:'bgremove'})(r)}});await s.go('bgremove');pg=s.pg;
 ok('API mode (empty): no DEMO label, demo note hidden',(await pg.$$('h1 .p2demo')).length==0&&await pg.evaluate(()=>document.getElementById('aibar').hidden));
 await pg.setInputFiles('#bgfile',F('bg_green.png'));await pg.waitForSelector('#bgapi');
 ok('API mode: privacy notice (image is sent), no colour/tolerance controls, no DEMO label',/sent through our server to ClearBackdrop/.test(await pg.innerText('#bgprivacy'))&&!(await pg.$('#bgtol'))&&(await pg.$$('h1 .p2demo')).length==0);
 ok('API mode: download disabled until a result exists',await pg.isDisabled('#bgdl'));
 await pg.click('#bgapi');await pg.waitForSelector('#bgout');
 ok('API request schema: {feature:"bgremove", input:{imageBase64, mime:"image/png", options}}',body.feature=='bgremove'&&body.input.mime=='image/png'&&Buffer.from(body.input.imageBase64,'base64').equals(fs.readFileSync(F('bg_green.png'))),Object.keys(body.input));
 ok('API mode: result image shown, DEMO label absent, live-provider note shown',(await pg.$$('h1 .p2demo')).length==0&&/live API provider/.test(await pg.innerText('#aibar')));
 d=await dl(pg,'api.png');ok('API mode: download is exactly the backend PNG',fs.readFileSync(d.file).equals(apiPng)&&d.name=='bg_green-no-bg.png',d.name);
 await s.b.close();
 for(const [n,rt] of [['503 not_configured',{'/api/image/remove-background':J(503,{ok:false,error:{code:'not_configured'}})}],['404 no backend',{}],['network failure',{'/api/image/remove-background':r=>r.abort()}]]){
  s=await session('bgremove','api',rt);await s.go('bgremove');pg=s.pg;await pg.setInputFiles('#bgfile',F('bg_green.png'));await pg.waitForSelector('#bgapi');await pg.click('#bgapi');await pg.waitForSelector('#bgafter',{timeout:6000});
  ok('API mode, '+n+': switches to the local demo tool, DEMO label returns, notice shown, preview works',(await pg.$$('h1 .p2demo')).length==1&&/could not be reached/.test(await pg.innerText('#aibar'))&&(await px(pg,'#bgafter',.01,.01))[3]==0);await s.b.close()}
 s=await session('bgremove','api',{'/api/image/remove-background':J(429,{ok:false,error:{code:'rate_limited'}},{'Retry-After':'6'})});await s.go('bgremove');pg=s.pg;await pg.setInputFiles('#bgfile',F('bg_green.png'));await pg.waitForSelector('#bgapi');await pg.click('#bgapi');await pg.waitForTimeout(400);
 ok('429 surfaced with wait time; stays in API mode (no silent demo)',/Too many requests/.test(await msg(pg))&&/6 seconds/.test(await msg(pg))&&!!(await pg.$('#bgapi')));await s.b.close();
 s=await session('bgremove','api',{});await s.go('bgremove');pg=s.pg;await pg.evaluate(()=>{TN_API.config.bgremove.maxInputBytes=1000});await pg.setInputFiles('#bgfile',F('bg_green.png'));await pg.waitForSelector('#bgapi');await pg.click('#bgapi');await pg.waitForTimeout(200);
 ok('API mode: file over the configured limit is rejected locally, nothing sent',/up to/.test(await msg(pg))&&!s.net.some(x=>/ROUTED POST/.test(x)),s.net);await s.b.close();
 s=await session('bgremove','auto',{'/api/status':J(200,{ok:true,features:{bgremove:true}}),'/api/image/remove-background':J(200,{ok:true,data:{imageBase64:apiPng.toString('base64'),mime:'image/png'},provider:'bgremove'})});await s.go('bgremove');pg=s.pg;await pg.setInputFiles('#bgfile',F('bg_green.png'));await pg.waitForSelector('#bgapi');await pg.click('#bgapi');await pg.waitForSelector('#bgout');
 ok('auto mode: status live → API result, no DEMO label',(await pg.$$('h1 .p2demo')).length==0);await s.b.close();
 s=await session('bgremove','auto',{'/api/status':J(200,{ok:true,features:{bgremove:false}})});await s.go('bgremove');pg=s.pg;await pg.setInputFiles('#bgfile',F('bg_green.png'));await pg.waitForSelector('#bgafter');
 ok('auto mode: status not live → local demo tool, DEMO label, remove endpoint never called',(await pg.$$('h1 .p2demo')).length==1&&!s.net.some(x=>/ROUTED POST \/api\/image/.test(x)));
 done(s.errs);
})().catch(e=>{console.error(e);process.exit(1)});
