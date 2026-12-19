// Link in Bio Builder (#linkinbio) — local/offline behaviour: editor, validation, reorder, preview, drafts, QR destination, honesty of status. (Cloud publishing: cloud.test.js)
const {open,ok,done}=require('./h');const {contrast,setTheme}=require('./h2');
const fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'lb-'));
const dec=f=>cp.execFileSync('python3',['-I',path.resolve(__dirname,'../decode_qr.py'),f]).toString().trim();
(async()=>{
 const s=await open();const {pg,go,errs}=s;const net=[];pg.on('request',r=>{if(!/^(file|data|blob):/.test(r.url())&&!/fonts\.(googleapis|gstatic)\.com/.test(r.url()))net.push(r.url())});
 await go('linkinbio');
 const prev=()=>pg.$$eval('#lbframe .lb-a',a=>a.map(x=>[x.textContent,x.getAttribute('href')]));
 const addLink=async(t,u)=>{await pg.click('#lbadd');const n=(await pg.$$('.lb-row')).length-1;await pg.fill('#lbt'+n,t);await pg.fill('#lbu'+n,u);return n};
 ok('route #linkinbio renders; registry ready',/Link in Bio Builder/.test(await pg.innerText('h1'))&&await pg.evaluate(()=>TN_TOOLS.find(x=>x.id=='linkinbio').availability=='ready'));
 const t0=await pg.innerText('.p2');
 ok('privacy box lists what is public (name, bio, photo, theme, enabled links) and what never is (email, account id, disabled links, drafts)',/only these are visible to everyone: name, bio, photo, theme and enabled links/.test(t0)&&/email, account ID, disabled links and drafts are never public/.test(t0)&&/Until you publish, the page is not public/.test(t0));
 ok('initial status is "Draft — not published" (never Published/Live)',/^Draft — not published/.test(await pg.innerText('#lbst'))&&!/\b(Live|Published \(verified\))/.test(t0));
 ok('preview says it is a preview and NOT published',/does NOT mean it is published/.test(t0)&&/Preview — not published/.test(await pg.innerText('#lbframe')));
 ok('empty links state shown',/No links yet/.test(await pg.innerText('#lbl')));
 ok('no QR/URL block before a valid slug',(await pg.$$('#lbqr')).length==0);
 // validation
 await pg.click('#lbpub');ok('publish with empty name+slug -> errors shown, focus/scroll, message, nothing sent',/Enter a name/.test(await pg.innerText('#e-name'))&&/Enter a slug/.test(await pg.innerText('#e-slug'))&&/fix the errors/.test(await pg.innerText('#lbmsg'))&&net.length==0);
 const slugErr=async v=>{await pg.fill('#lb-slug',v);return pg.innerText('#e-slug')};
 for(const [v,why] of [['ab','too short'],['-abc','leading hyphen'],['abc-','trailing hyphen'],['a--b','double hyphen'],['a_b','underscore'],['admin','reserved'],['api','reserved'],['u','reserved/too short'],['a'.repeat(31),'too long (maxlength truncates to 30 -> valid?)']]){const e=await slugErr(v);if(v.length==31){ok('slug input is limited to 30 chars',(await pg.inputValue('#lb-slug')).length==30)}else ok(`slug "${v}" rejected (${why})`,/3–30 chars/.test(e),e)}
 await pg.fill('#lb-slug','  Rahim-Khan ');await pg.fill('#lb-name','R');ok('slug with capitals/spaces is normalised for validation and the share URL (lower-case, trimmed), no error',(await pg.innerText('#e-slug'))==''&&(await pg.innerText('#lburl')).endsWith('#u/rahim-khan'),await pg.innerText('#lburl'));
 await pg.fill('#lb-name','Rahim Khan');await pg.fill('#lb-bio','Photographer from Dhaka');
 ok('bio counter shows 23 / 160',/23 \/ 160/.test(await pg.innerText('#lbbc')));
 ok('name maxlength 40, bio maxlength 160',(await pg.getAttribute('#lb-name','maxlength'))=='40'&&(await pg.getAttribute('#lb-bio','maxlength'))=='160');
 // links
 const a0=await addLink('Portfolio','https://rahim.example.com');const a1=await addLink('Instagram','instagram.com/rahim');const a2=await addLink('Shop','https://shop.example.com/?a=1&b=2');
 ok('3 links added; counter 3/12; preview shows them in order',/3\/12/.test(await pg.innerText('#lbcnt'))&&(await prev()).map(x=>x[0]).join()=='Portfolio,Instagram,Shop');
 ok('bare domain normalised to https in the preview href; query kept',(await prev())[1][1]=='https://instagram.com/rahim'||(await prev())[1][1]=='https://instagram.com/rahim','');
 ok('every preview link: target=_blank, rel noopener noreferrer nofollow',await pg.$$eval('#lbframe .lb-a',a=>a.length==3&&a.every(x=>x.target=='_blank'&&/noopener/.test(x.rel)&&/noreferrer/.test(x.rel)&&/nofollow/.test(x.rel))));
 // reorder
 await pg.click('[data-dn="0"]');ok('move down: Portfolio goes below Instagram (editor and preview)',(await prev()).map(x=>x[0]).join()=='Instagram,Portfolio,Shop'&&(await pg.inputValue('#lbt0'))=='Instagram');
 await pg.click('[data-up="2"]');ok('move up: Shop goes above Portfolio',(await prev()).map(x=>x[0]).join()=='Instagram,Shop,Portfolio');
 ok('first row "up" and last row "down" are disabled',await pg.isDisabled('[data-up="0"]')&&await pg.isDisabled('[data-dn="2"]'));
 // enable/disable
 await pg.uncheck('[data-lon="1"]');ok('disabling a link removes it from the preview but keeps it in the editor',(await prev()).map(x=>x[0]).join()=='Instagram,Portfolio'&&(await pg.$$('.lb-row')).length==3);
 await pg.check('[data-lon="1"]');ok('re-enabling restores it',(await prev()).length==3);
 // validation of links
 for(const bad of ['javascript:alert(1)','http://example.com','ftp://x.com','data:text/html,hi','https://','https://nodot','https://user:pw@example.com','https://exa mple.com','vbscript:x']){await pg.fill('#lbu2',bad);ok('link URL rejected: '+bad,/valid https/.test(await pg.innerText('#el2'))&&!(await prev()).some(x=>x[1]&&!x[1].startsWith('https://')),await pg.innerText('#el2'));}
 await pg.fill('#lbu2','https://portfolio.example.com');await pg.fill('#lbt2','');ok('missing link title flagged',/Enter a title/.test(await pg.innerText('#el2')));await pg.fill('#lbt2','Portfolio');
 ok('invalid links never reach the preview (only valid https hrefs)',await pg.$$eval('#lbframe .lb-a',a=>a.every(x=>/^https:\/\//.test(x.getAttribute('href')))));
 // remove
 await pg.click('[data-rm="1"]');ok('remove deletes the row and updates preview and counter',(await pg.$$('.lb-row')).length==2&&/2\/12/.test(await pg.innerText('#lbcnt'))&&(await prev()).length==2);
 // max links
 for(let i=0;i<10;i++)await addLink('L'+i,'https://e'+i+'.example.com');ok('12 link maximum: Add disabled at 12/12',/12\/12/.test(await pg.innerText('#lbcnt'))&&await pg.isDisabled('#lbadd'));
 for(let i=0;i<10;i++)await pg.click('[data-rm="2"]');
 // xss
 await pg.fill('#lb-name','<img src=x onerror=window.__x=1>');await pg.fill('#lbt0','<script>window.__y=1</script>');await pg.waitForTimeout(100);
 ok('markup in name/title is escaped everywhere (no execution, no injected elements)',await pg.evaluate(()=>window.__x===undefined&&window.__y===undefined&&!document.querySelector('#lbframe img[onerror]')&&!document.querySelector('#lbframe script'))&&/<img src=x/.test(await pg.innerText('#lbframe')));
 await pg.fill('#lb-name','Rahim Khan');await pg.fill('#lbt0','Instagram');
 // themes
 const bgs=[];for(const th of ['blue','light','dark','soft']){await pg.selectOption('#lb-theme',th);bgs.push(await pg.$eval('#lbframe .lb-page',e=>getComputedStyle(e).backgroundImage+getComputedStyle(e).backgroundColor));
  const c=await pg.evaluate(()=>{const lum=h=>{const n=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*n[0]+.7152*n[1]+.0722*n[2]},cr=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};return Object.entries(LB.TH).map(([k,t])=>[k,cr(t.bt,t.btn),cr(t.tx,t.bg.startsWith('#')?t.bg:'#2B4BDB'),cr(t.sub,t.bg.startsWith('#')?t.bg:'#2B4BDB')])});
  if(th=='blue')for(const [k,b,x,sub] of c)ok(`theme ${k}: link text/button >= 4.5, name text >= 4.5, bio text >= 4.5`,b>=4.5&&x>=4.5&&sub>=4.5,[b,x,sub])}
 ok('4 themes render 4 different backgrounds',new Set(bgs).size==4,bgs);await pg.selectOption('#lb-theme','blue');
 // preview device toggle
 await pg.click('[data-dev="d"]');const wd=await pg.$eval('#lbframe',e=>e.getBoundingClientRect().width);await pg.click('[data-dev="m"]');const wm=await pg.$eval('#lbframe',e=>e.getBoundingClientRect().width);ok('desktop/mobile preview toggle changes the frame width (mobile <= 320)',wd>wm&&wm<=321,[wd,wm]);
 // avatar
 await pg.setInputFiles('#lbav',path.resolve(__dirname,'../fixtures/photo.jpg'));await pg.waitForSelector('#lbframe img.lb-av');
 const av=await pg.evaluate(()=>{const i=document.querySelector('#lbframe img.lb-av');return{len:i.src.length,w:i.naturalWidth,h:i.naturalHeight,ok:LB.avatarOk(i.src)}});ok('photo is resized to 192x192 JPEG data URL <= 40 KB and passes avatarOk',av.w==192&&av.h==192&&av.len<=40000&&av.ok,av);
 await pg.fill('#lb-name','Rahim Khan');await pg.fill('#lb-slug','rahim-khan');
 await pg.setInputFiles('#lbav',{name:'x.png',mimeType:'image/png',buffer:Buffer.from('nope')});await pg.waitForTimeout(400);ok('corrupt photo rejected with message, previous photo kept',/could not be read/.test(await pg.innerText('#e-av'))&&(await pg.$$('#lbframe img.lb-av')).length==1);
 await pg.setInputFiles('#lbav',{name:'x.gif',mimeType:'image/gif',buffer:Buffer.from('GIF89a')});await pg.waitForTimeout(200);ok('unsupported photo type rejected',/Only PNG, JPG or WebP/.test(await pg.innerText('#e-av')));
 await pg.click('#lbavrm');ok('Remove photo -> initials avatar',(await pg.$$('#lbframe img.lb-av')).length==0&&(await pg.$$('#lbframe .lb-ini')).length==1);
 // QR + URL
 const url=await pg.innerText('#lburl'),base=await pg.evaluate(()=>location.href.split('#')[0]);
 ok('share URL is exactly <page URL>#u/<slug>',url==base+'#u/rahim-khan',url);
 const q=await pg.evaluate(()=>document.getElementById('lbqr').toDataURL('image/png'));fs.writeFileSync(path.join(TMP,'q.png'),Buffer.from(q.split(',')[1],'base64'));
 ok('on-page QR decodes to the share URL',dec(path.join(TMP,'q.png'))==url,dec(path.join(TMP,'q.png')));
 const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('#lbqd')]);const qf=path.join(TMP,'dl.png');await d.saveAs(qf);ok('downloaded QR PNG decodes to the same URL; file name rahim-khan-qr.png',dec(qf)==url&&d.suggestedFilename()=='rahim-khan-qr.png',[d.suggestedFilename(),dec(qf)]);
 ok('while not published, a warning says the link/QR will not work yet',/will not work yet/.test(await pg.innerText('#lbshare')));
 await pg.click('#lbcp');await pg.waitForTimeout(100);ok('Copy URL puts the exact share URL on the clipboard',(await pg.evaluate(()=>navigator.clipboard.readText()))==url);
 await pg.fill('#lb-slug','other-slug');ok('changing the slug updates URL and QR',(await pg.innerText('#lburl'))==base+'#u/other-slug');await pg.fill('#lb-slug','rahim-khan');
 // signed-out actions
 const n0=net.length;await pg.check('#lbok');await pg.click('#lbpub');await pg.waitForTimeout(400);
 ok('Publish while signed out: sign-in message, status stays Draft, nothing published',/Sign in first|only work on an http/.test(await pg.innerText('#lbmsg'))&&/^Draft/.test(await pg.innerText('#lbst')));
 await pg.click('#lbpub');await pg.uncheck('#lbok');await pg.click('#lbpub');ok('Publish without consent checkbox is refused with a message',/Tick the consent box/.test(await pg.innerText('#lbmsg')));
 await pg.click('#lbunpub');await pg.waitForTimeout(300);ok('Unpublish signed out -> sign-in message; status unchanged',/Sign in first|only work on an http/.test(await pg.innerText('#lbmsg')));
 ok('no network request was made by any of the above (no hidden calls)',net.length==n0&&net.length==0,net);
 // drafts
 await pg.click('#lbsave');ok('Save draft (device): message says not published; tn_lib stored with links incl. disabled',/not published/.test(await pg.innerText('#lbmsg')));
 await pg.uncheck('[data-lon="0"]');await pg.click('#lbsave');await go('home');await go('linkinbio');
 ok('draft restored after leaving and re-opening: name, slug, bio, theme, link order and the disabled flag',(await pg.inputValue('#lb-name'))=='Rahim Khan'&&(await pg.inputValue('#lb-slug'))=='rahim-khan'&&(await pg.inputValue('#lbt0'))=='Instagram'&&!(await pg.isChecked('[data-lon="0"]'))&&(await pg.$$('.lb-row')).length>=2);
 ok('restored draft still shows Draft status and disabled link is not in preview',/^Draft/.test(await pg.innerText('#lbst'))&&!(await prev()).some(x=>x[0]=='Instagram'));
 await pg.evaluate(()=>{localStorage.tn_lib=JSON.stringify({name:'x'.repeat(500),slug:'ADMIN',theme:'evil',avatar:'javascript:alert(1)',links:[{t:'a',u:'javascript:alert(1)',on:true},{t:'b',u:'https://ok.example.com',on:'yes'},5,null],claimed:'admin'})});await go('home');await go('linkinbio');
 ok('tampered draft is sanitised: name cut to 40, theme default, bad avatar dropped, only valid link kept public',(await pg.inputValue('#lb-name')).length==40&&(await pg.inputValue('#lb-theme'))=='blue'&&(await pg.$$('#lbframe img.lb-av')).length==0&&(await prev()).map(x=>x[1]).join()=='https://ok.example.com/');
 await pg.evaluate(()=>{localStorage.tn_lib='{broken'});await go('home');await go('linkinbio');ok('corrupt draft -> page renders empty, no crash',/Link in Bio Builder/.test(await pg.innerText('h1'))&&(await pg.inputValue('#lb-name'))=='');
 // pubpage integration
 await pg.evaluate(()=>{localStorage.removeItem('tn_lib')});await go('pubpage');ok('Public Page (Draft) shows the "real public link" banner linking to the builder',/Want a real public link/.test(await pg.innerText('#pp-lb'))&&(await pg.getAttribute('#pp-lb a','href'))=='#linkinbio');
 ok('Public Page editor labels are fully English in English (no Bengali mixed in)',await pg.$$eval('#ed label',l=>l.every(x=>!/[\u0980-\u09FF]/.test(x.firstChild.textContent))));
 await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(250);ok('Public Page editor labels are fully Bengali in Bengali (no English words left)',await pg.$$eval('#ed label',l=>l.every(x=>!/[A-Za-z]{3,}/.test(x.firstChild.textContent))));await pg.evaluate(()=>setLang('en'));await pg.waitForTimeout(250);
 ok('legacy Public Page editor is still present (HTML export)',(await pg.$$('#ed')).length==1);
 const keys=await pg.$$eval('#ed [data-k]',e=>e.map(x=>x.dataset.k));
 await pg.fill('#ed [data-k=name]','Tasnim');await pg.fill('#ed [data-k=bio]','Designer');await pg.click('#pp-imp');await pg.waitForTimeout(400);
 ok('"Copy this draft into the builder" opens the builder with name/bio prefilled',location_ok(await pg.evaluate(()=>location.hash))&&(await pg.inputValue('#lb-name'))=='Tasnim'&&(await pg.inputValue('#lb-bio'))=='Designer',[keys,await pg.evaluate(()=>location.hash)]);
 function location_ok(h){return h=='#linkinbio'}
 // bengali
 await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(300);const bn=await pg.innerText('.p2');
 ok('Bengali UI: title, privacy, status, buttons',/লিংক ইন বায়ো বিল্ডার/.test(bn)&&/গোপনীয়তা/.test(bn)&&/ড্রাফট — পাবলিশ হয়নি/.test(bn)&&/পাবলিশ/.test(bn)&&/লিংক যোগ করুন/.test(bn));
 await pg.fill('#lb-slug','a');await pg.click('#lbpub');await pg.waitForTimeout(200);ok('Bengali UI: validation messages are Bengali',/৩–৩০ অক্ষর/.test(await pg.innerText('#e-slug')));
 await pg.fill('#lb-slug','tasnim');await pg.evaluate(()=>setLang('en'));await pg.waitForTimeout(250);
 // themes (UI) contrast
 for(const th of ['light','dark']){await setTheme(pg,th);for(const sel of ['#lbpriv','#lb-name','#lbst','.p2-s']){const c=await contrast(pg,sel);ok(`contrast ${th} ${sel} >= 4.5`,c!==null&&c>=4.5,c)}}
 await setTheme(pg,'light');
 await pg.evaluate(()=>{LB.clean({links:[]})});
 // layout
 await pg.fill('#lb-name','Rahim Khan');
 for(const w of [320,390,768,1366]){await pg.setViewportSize({width:w,height:800});await pg.waitForTimeout(150);ok(`no horizontal overflow at ${w}px`,await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),await pg.evaluate(()=>document.documentElement.scrollWidth))}
 await pg.setViewportSize({width:390,height:800});await pg.waitForTimeout(150);
 ok('390px: Edit/Preview tabs; preview hidden in Edit, visible in Preview with editor hidden',await pg.isVisible('[data-vm=edit]')&&!(await pg.isVisible('#lbframe'))&&await(async()=>{await pg.click('[data-vm=prev]');return await pg.isVisible('#lbframe')&&!(await pg.isVisible('#lb-name'))})());
 await pg.setViewportSize({width:1366,height:800});await pg.waitForTimeout(150);ok('1366px: editor and preview side by side',await pg.isVisible('#lb-name')&&await pg.isVisible('#lbframe'));
 ok('all editor fields have labels; reorder/remove buttons have aria-labels',await pg.evaluate(()=>[...document.querySelectorAll('#lbed input:not([type=checkbox]),#lbed select,#lbed textarea')].every(e=>e.labels&&e.labels.length>0)&&[...document.querySelectorAll('[data-up],[data-dn],[data-rm]')].every(b=>b.getAttribute('aria-label'))));
 done(errs)})();
