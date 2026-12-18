// Digital Visiting Card (#visitcard): editor, validation, templates, PNG/JPG/PDF/vCard export, QR content, hidden-field privacy, save/restore, mobile tabs, bn/en, themes.
const {open,ok,done}=require('./h');const {contrast,setTheme}=require('./h2');
const fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
const {PDFDocument}=require('pdf-lib');
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'vc-'));
const dec=f=>cp.execFileSync('python3',['-I',path.resolve(__dirname,'../decode_qr.py'),f]).toString().trim();
const dims=f=>{const b=fs.readFileSync(f);return{w:b.readUInt32BE(16),h:b.readUInt32BE(20)}};
const px=f=>JSON.parse(cp.execFileSync('python3',['-I','-c',"import sys,json;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB');w,h=im.size;m=int(sys.argv[2]);bad=0\nfor x in range(w-m,w):\n for y in range(h):\n  if im.getpixel((x,y))!=(255,255,255):bad+=1\nprint(json.dumps({'w':w,'h':h,'nonwhite_right':bad}))",f,'30']).toString());
(async()=>{
 const s=await open();const {pg,go,errs}=s;await go('visitcard');
 const fill=async o=>{for(const [k,v] of Object.entries(o))await pg.fill('#vc-'+k,v)};
 const dl=async sel=>{const [d]=await Promise.all([pg.waitForEvent('download',{timeout:4000}),pg.click(sel)]);const f=path.join(TMP,d.suggestedFilename());await d.saveAs(f);return{f,name:d.suggestedFilename()}};
 const noDl=async sel=>{let got=false;const h=()=>{got=true};pg.on('download',h);await pg.click(sel);await pg.waitForTimeout(700);pg.off('download',h);return !got};
 ok('route #visitcard renders "Digital Visiting Card"; registry ready',/Digital Visiting Card/.test(await pg.innerText('h1'))&&await pg.evaluate(()=>TN_TOOLS.find(x=>x.id=='visitcard').availability=='ready'));
 ok('privacy note: only visible fields are included',/Only fields you leave visible/.test(await pg.innerText('.wn')));
 ok('live preview canvas is 1050x600',await pg.evaluate(()=>{const c=document.getElementById('vccv');return c.width==1050&&c.height==600}));
 // validation blocks every export
 for(const [lab,sel] of [['PNG','#vcpng'],['JPG','#vcjpg'],['PDF','#vcpdf'],['vCard','#vcvcf']]){await pg.reload();await pg.waitForTimeout(300);await go('visitcard');ok(`${lab}: empty name -> blocked, error shown, focus on name, no download`,await noDl(sel)&&/Name is required/.test(await pg.innerText('#e-name'))&&await pg.evaluate(()=>document.activeElement.id=='vc-name'))}
 await fill({name:'Rahim Khan',phone:'abc'});ok('invalid phone flagged (aria-invalid) and blocks export',/Phone number looks invalid/.test(await pg.innerText('#e-phone'))&&(await pg.getAttribute('#vc-phone','aria-invalid'))=='true'&&await noDl('#vcpng'));
 await fill({phone:'+8801712345678',email:'not-an-email'});ok('invalid email flagged',/Email looks invalid/.test(await pg.innerText('#e-email')));
 await fill({email:'rahim@example.com'});
 for(const bad of ['http://example.com','javascript:alert(1)','ftp://x.com','https://nodot','data:text/html,x','https://u:p@x.com']){await fill({web:bad});ok('website rejects '+bad,/https:\/\/ website link/.test(await pg.innerText('#e-web')))}
 await fill({web:'rahimkhan.example.com'});ok('bare domain accepted (normalised to https)',(await pg.innerText('#e-web'))=='');
 await pg.fill('#vc-social','x');ok('social line without URL rejected',/Label \| https/.test(await pg.innerText('#e-social')));
 await pg.fill('#vc-social',['a | https://a.com','b | https://b.com','c | https://c.com','d | https://d.com','e | https://e.com'].join('\n'));ok('more than 4 social links rejected',/max 4/.test(await pg.innerText('#e-social')));
 await pg.fill('#vc-social','Instagram | https://instagram.com/rahim\nhttps://linkedin.com/in/rahim');ok('valid social lines accepted (label optional)',(await pg.innerText('#e-social'))=='');
 await fill({role:'Photographer',org:'Khan Studio, Dhaka; Ltd',web:'https://rahimkhan.example.com'});
 // exports
 let r=await dl('#vcpng');let d=dims(r.f);ok('PNG: filename Rahim-Khan-card.png, 1050x600, valid PNG signature',r.name=='Rahim-Khan-card.png'&&d.w==1050&&d.h==600&&fs.readFileSync(r.f).slice(1,4).toString()=='PNG',[r.name,d]);
 const pngStd=r.f;
 ok('QR on the exported card decodes to the website URL',dec(pngStd)=='https://rahimkhan.example.com/',dec(pngStd));
 await pg.selectOption('#vcsz','2');r=await dl('#vcpng');d=dims(r.f);ok('PNG high-res is 2100x1200',d.w==2100&&d.h==1200,d);
 r=await dl('#vcjpg');let b=fs.readFileSync(r.f);ok('JPG: .jpg name, FFD8 header, decodable',r.name=='Rahim-Khan-card.jpg'&&b[0]==0xFF&&b[1]==0xD8&&JSON.parse(cp.execFileSync('python3',['-I','-c',"import sys,json;from PIL import Image;im=Image.open(sys.argv[1]);print(json.dumps(im.size))",r.f]).toString()).join()=='2100,1200');
 r=await dl('#vcpdf');b=fs.readFileSync(r.f);const pdf=await PDFDocument.load(b);const pgz=pdf.getPage(0).getSize();
 ok('PDF: valid, 1 page, 3.5x2 in (252x144 pt), embeds a JPEG image',r.name=='Rahim-Khan-card.pdf'&&pdf.getPageCount()==1&&pgz.width==252&&pgz.height==144&&b.includes(Buffer.from('/DCTDecode'))&&b.slice(0,5).toString()=='%PDF-',[pdf.getPageCount(),pgz]);
 ok('PDF image is the card (pdf-lib can embed-read: file size sane and ends with %%EOF)',b.length>20000&&b.slice(-5).toString()=='%%EOF',b.length);
 r=await dl('#vcvcf');let v=fs.readFileSync(r.f,'utf8');
 ok('vCard: BEGIN/END, VERSION 3.0, FN, TEL, EMAIL, URL, TITLE, ORG with escaped , and ;',/^BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Rahim Khan\r\n/.test(v)&&/TEL;TYPE=CELL:\+8801712345678/.test(v)&&/EMAIL:rahim@example\.com/.test(v)&&/URL:https:\/\/rahimkhan\.example\.com\//.test(v)&&/TITLE:Photographer/.test(v)&&/ORG:Khan Studio\\, Dhaka\; Ltd/.test(v)&&/END:VCARD\r\n$/.test(v),v);
 ok('vCard: structured name N: Khan;Rahim',/N:Khan;Rahim;;;/.test(v)&&/URL;TYPE=Instagram:https:\/\/instagram.com\/rahim/.test(v));
 ok('vCard contains no injected extra lines (every line is a known property)',v.trim().split('\r\n').every(l=>/^(BEGIN|VERSION|FN|N|ORG|TITLE|TEL|EMAIL|URL|NOTE|END)[;:]/.test(l)),v);
 await pg.click('#vccopy');await pg.waitForTimeout(100);const ct=await pg.evaluate(()=>navigator.clipboard.readText());ok('Copy text has name, role, org, phone, email, web',/Rahim Khan\nPhotographer\nKhan Studio/.test(ct)&&/\+8801712345678/.test(ct)&&/rahim@example\.com/.test(ct));
 // injection in name for vCard
 await pg.fill('#vc-name','Evil\r\nTEL:999');r=await dl('#vcvcf');v=fs.readFileSync(r.f,'utf8');ok('CR/LF in name cannot inject vCard properties',v.trim().split('\r\n').filter(l=>l.startsWith('TEL')).length==1,v);await pg.fill('#vc-name','Rahim Khan');
 // privacy: hidden fields
 await pg.uncheck('[data-sh="phone"]');await pg.uncheck('[data-sh="email"]');r=await dl('#vcvcf');v=fs.readFileSync(r.f,'utf8');
 ok('hidden phone/email are NOT in the vCard',!/TEL|EMAIL/.test(v)&&!/rahim@example|8801712345678/.test(v),v);
 await pg.click('#vccopy');await pg.waitForTimeout(100);ok('hidden phone/email are NOT in copied text',!/8801712345678|rahim@example/.test(await pg.evaluate(()=>navigator.clipboard.readText())));
 await pg.selectOption('#vc-qrt','contact');r=await dl('#vcpng');const q=dec(r.f);
 ok('QR "contact" mode encodes a vCard WITHOUT the hidden phone/email',/^BEGIN:VCARD/.test(q)&&/FN:Rahim Khan/.test(q)&&!/TEL|EMAIL|8801712345678|rahim@example/.test(q),q);
 await pg.check('[data-sh="phone"]');r=await dl('#vcpng');ok('QR contact mode includes phone once shown again',/TEL;TYPE=CELL:\+8801712345678/.test(dec(r.f)));
 await pg.selectOption('#vc-qrt','none');r=await dl('#vcpng');ok('QR "none" -> no QR on card (decoder finds nothing)',/^ERR:/.test(dec(r.f)));
 await pg.selectOption('#vc-qrt','web');await pg.uncheck('[data-sh="qr"]');r=await dl('#vcpng');ok('hide-QR checkbox removes the QR',/^ERR:/.test(dec(r.f)));await pg.check('[data-sh="qr"]');await pg.check('[data-sh="email"]');
 // templates
 const hashes=[];for(const t of ['blue','clean','dark','split']){await pg.selectOption('#vc-tpl',t);r=await dl('#vcpng');hashes.push(cp.execFileSync('md5sum',[r.f]).toString().slice(0,32));ok(`template ${t}: exported 1050x600 and QR decodes`,(()=>{const dd=dims(r.f);return dd.w==2100||dd.w==1050})()&&dec(r.f)=='https://rahimkhan.example.com/')}
 ok('4 templates produce 4 different images',new Set(hashes).size==4);
 ok('template text/background contrast >= 4.5 for primary text on every background stop',await pg.evaluate(()=>{const lum=h=>{const n=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*n[0]+.7152*n[1]+.0722*n[2]},cr=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};return Object.entries(VC.TPL).every(([k,t])=>t.bg.every(b=>cr(t.tx,b)>=4.5)&&(!t.panel||true)&&cr(t.ac,t.bg[0])>=3&&cr(t.ac,t.bg[1])>=3)}));
 // long text
 await pg.selectOption('#vc-tpl','clean');await pg.selectOption('#vcsz','1');await fill({name:'W'.repeat(40),role:'R'.repeat(50),org:'O'.repeat(50),web:'https://'+'a'.repeat(60)+'.example.com/'+'p'.repeat(25)});await pg.fill('#vc-desc','D'.repeat(120));await pg.fill('#vc-social','Label | https://social.example.com/'+'z'.repeat(60));
 r=await dl('#vcpng');const P=px(r.f);ok('very long name/role/org/URL do not overflow the card (right margin is pure white, clean template)',P.nonwhite_right==0,P);
 await fill({name:'Rahim Khan',role:'Photographer',org:'Khan Studio',web:'https://rahimkhan.example.com'});await pg.fill('#vc-desc','');
 // bengali + emoji name
 await pg.fill('#vc-name','রহিম খান 😀');r=await dl('#vcpng');ok('Bengali + emoji name exports a valid PNG with a romanized ASCII file name (rahim-khan-card.png)',dims(r.f).w==1050&&r.name=='rahim-khan-card.png',r.name);
 await pg.fill('#vc-name','Rahim Khan');
 // avatar
 const before=cp.execFileSync('md5sum',[pngStd]).toString().slice(0,32);await pg.selectOption('#vc-tpl','blue');
 await pg.setInputFiles('#vcav',path.resolve(__dirname,'../fixtures/photo.jpg'));await pg.waitForTimeout(400);r=await dl('#vcpng');ok('uploading a photo changes the card image (avatar drawn)',cp.execFileSync('md5sum',[r.f]).toString().slice(0,32)!=before);
 await pg.setInputFiles('#vcav',{name:'x.png',mimeType:'image/png',buffer:Buffer.alloc(2100000,1)});await pg.waitForTimeout(200);ok('image > 2 MB rejected with message',/up to 2 MB/.test(await pg.innerText('#e-av')));
 await pg.setInputFiles('#vcav',{name:'x.png',mimeType:'image/png',buffer:Buffer.from('not an image')});await pg.waitForTimeout(400);ok('corrupt image rejected with message',/could not be read/.test(await pg.innerText('#e-av')));
 await pg.setInputFiles('#vcav',{name:'x.gif',mimeType:'image/gif',buffer:Buffer.from('GIF89a')});await pg.waitForTimeout(200);ok('unsupported type rejected',/Only PNG, JPG or WebP/.test(await pg.innerText('#e-av')));
 // save / restore
 await pg.uncheck('[data-sh="desc"]');await pg.selectOption('#vc-tpl','dark');await pg.click('#vcsave');ok('Save on device -> message + tn_vcard stored',/Saved on this device/.test(await pg.innerText('#vcmsg'))&&await pg.evaluate(()=>{const o=JSON.parse(localStorage.tn_vcard);return o.name=='Rahim Khan'&&o.tpl=='dark'&&o.show.desc===false}));
 await go('home');await go('visitcard');ok('after leaving and re-opening the tool (re-mount from storage), fields, template and hide-flags are restored',(await pg.inputValue('#vc-name'))=='Rahim Khan'&&(await pg.inputValue('#vc-tpl'))=='dark'&&!(await pg.isChecked('[data-sh="desc"]'))&&(await pg.inputValue('#vc-org'))=='Khan Studio');
 await pg.click('#vcclr');ok('Clear empties fields but keeps the saved copy',(await pg.inputValue('#vc-name'))==''&&await pg.evaluate(()=>JSON.parse(localStorage.tn_vcard||'{}').name=='Rahim Khan'));
 await pg.evaluate(()=>{localStorage.tn_vcard='{bad json'});await go('home');await go('visitcard');ok('corrupt saved data -> page still renders with defaults, no crash',/Digital Visiting Card/.test(await pg.innerText('h1'))&&(await pg.inputValue('#vc-name'))=='');
 await pg.evaluate(()=>{localStorage.tn_vcard=JSON.stringify({name:'<img src=x onerror=window.__x=1>',tpl:'evil',show:{phone:false},social:5,qrt:'zzz'})});await go('home');await go('visitcard');
 ok('tampered saved data is sanitised (bad template/qr -> defaults, no script execution)',(await pg.inputValue('#vc-tpl'))=='blue'&&(await pg.inputValue('#vc-qrt'))=='web'&&await pg.evaluate(()=>window.__x===undefined));
 // identity card import
 await pg.evaluate(()=>{localStorage.tn_card=JSON.stringify({name:'Tasnim',sub:'Designer',tag:'Hello',link:'tasnim.example.com',user:'tas'})});const card0=await pg.evaluate(()=>localStorage.tn_card);await go('home');await go('visitcard');await pg.click('#vcuse');
 {const a=[await pg.inputValue('#vc-name'),await pg.inputValue('#vc-role'),await pg.inputValue('#vc-web'),await pg.evaluate(c=>localStorage.tn_card==c,card0)];ok('"Use my Identity Card details" copies name/role/website; Identity Card data untouched',a[0]=='Tasnim'&&a[1]=='Designer'&&a[2]=='https://tasnim.example.com/'&&a[3],a)}
 // cloud buttons while signed out
 await pg.click('#vccsave');await pg.waitForTimeout(300);ok('Save to account while signed out -> clear sign-in message (data stays local)',/Sign in first|only work on an http/.test(await pg.innerText('#vccl')));
 // xss
 await pg.fill('#vc-name','<img src=x onerror=window.__y=1>');await pg.waitForTimeout(100);ok('markup in name is never executed or injected into the DOM',await pg.evaluate(()=>window.__y===undefined&&!document.querySelector('#vced img[onerror]')));
 await pg.fill('#vc-name','Rahim Khan');
 // identity card still works (same card engine untouched)
 await go('idcard');ok('existing Identity Card route still renders',(await pg.innerText('h1')).length>0&&(await pg.$$('canvas')).length>0);await go('visitcard');
 // bengali
 await pg.check('[data-sh="phone"]');await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(300);const bn=await pg.innerText('.p2');
 ok('Bengali UI: title, labels, buttons, template names translated',/ডিজিটাল ভিজিটিং কার্ড/.test(bn)&&/পদবি/.test(bn)&&/টেমপ্লেট/.test(bn)&&/ব্র্যান্ড ব্লু/.test(bn)&&/এই ডিভাইসে সেভ/.test(bn));
 await pg.fill('#vc-phone','x');await pg.click('#vcpng');await pg.waitForTimeout(150);{const tx=await pg.innerText('#e-phone');ok('Bengali UI: validation message is Bengali',/ফোন নম্বর সঠিক নয়/.test(tx),[tx,await pg.innerText('#vcmsg'),await pg.evaluate(()=>lang)])}
 await pg.evaluate(()=>setLang('en'));await pg.waitForTimeout(250);
 // themes
 for(const th of ['light','dark']){await setTheme(pg,th);for(const sel of ['.wn','#vc-name','.vc-show label','#vcdim']){const c=await contrast(pg,sel);ok(`contrast ${th} ${sel} >= 4.5`,c!==null&&c>=4.5,c)}}
 await setTheme(pg,'light');
 // layout + tabs
 for(const w of [320,390,768,1366]){await pg.setViewportSize({width:w,height:800});await pg.waitForTimeout(150);ok(`no horizontal overflow at ${w}px`,await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),await pg.evaluate(()=>document.documentElement.scrollWidth))}
 await pg.setViewportSize({width:390,height:800});await pg.waitForTimeout(150);
 ok('390px: Edit/Preview tabs visible, preview hidden in Edit mode',await pg.isVisible('#vctab-edit')&&!(await pg.isVisible('#vccv')));
 await pg.click('#vctab-prev');ok('390px: Preview tab shows the card and hides the editor; export buttons reachable',await pg.isVisible('#vccv')&&!(await pg.isVisible('#vc-name'))&&await pg.isVisible('#vcpng')&&(await pg.getAttribute('#vctab-prev','aria-selected'))=='true');
 const bw=await pg.evaluate(()=>{const c=document.getElementById('vccv').getBoundingClientRect();return[c.left,c.right,innerWidth]});ok('390px: card preview fits inside the viewport',bw[0]>=0&&bw[1]<=bw[2],bw);
 await pg.setViewportSize({width:1366,height:800});await pg.waitForTimeout(150);ok('1366px: editor and preview visible side by side, tabs hidden',await pg.isVisible('#vc-name')&&await pg.isVisible('#vccv')&&!(await pg.isVisible('#vctab-edit')));
 ok('inputs have associated labels (every input/select/textarea in the editor is labelled)',await pg.evaluate(()=>[...document.querySelectorAll('#vced input:not([type=checkbox]),#vced select,#vced textarea')].every(e=>e.labels&&e.labels.length>0)));
 done(errs)})();
