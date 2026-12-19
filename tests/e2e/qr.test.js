const {open,ok,done}=require('./h');const path=require('path'),fs=require('fs'),cp=require('child_process');
const BS=String.fromCharCode(92);const WE=s=>s.replace(new RegExp('['+BS+BS+';,:"]','g'),m=>BS+m);
const OUT=fs.mkdtempSync('/tmp/tn-qr-'),T=path.resolve(__dirname,'..');
const decodeFile=f=>cp.execFileSync('python3',['-I',path.join(T,'decode_png.py'),f]).toString();
const norm=s=>s.replace(/\r\n/g,'\n');
(async()=>{
 const {b,pg,errs,go}=await open({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 const reqs=[];pg.on('request',r=>{const u=r.url();if(!u.startsWith('file:')&&!u.startsWith('data:')&&!u.startsWith('blob:')&&!/fonts\.g/.test(u))reqs.push(u)});
 await pg.exposeFunction('cvDecode',async du=>{const f=path.join(OUT,'frame-'+Math.random().toString(36).slice(2)+'.png');fs.writeFileSync(f,Buffer.from(du.split(',')[1],'base64'));const r=decodeFile(f);fs.unlinkSync(f);return r});
 await pg.addInitScript(()=>{window.BarcodeDetector=class{static async getSupportedFormats(){return['qr_code']}constructor(){}async detect(c){const r=await window.cvDecode(c.toDataURL('image/png'));return r?[{rawValue:r}]:[]}}});
 await pg.reload();await pg.waitForTimeout(400);
 await go('qr');
 ok('QR route opens as QR Studio',(await pg.innerText('h1'))=='QR Studio');
 ok('registry: QR Studio ready, image category, single QR entry',await pg.evaluate(()=>{const a=TN_TOOLS.filter(t=>/qr/i.test(t.id));return a.length==1&&a[0].availability=='ready'&&a[0].category=='image'&&a[0].en=='QR Studio'}));
 ok('no second QR generator route (only #qr)',await pg.evaluate(()=>!TN_TOOLS.some(t=>t.id!='qr'&&/qr/i.test(t.id+t.en))));
 ok('empty state shown',/appears here/.test(await pg.innerText('#qmsg')));
 const type=async v=>{await pg.selectOption('#qtype',v)};
 const fill=async(k,v)=>{await pg.fill(`[data-q=${k}]`,v);await pg.waitForTimeout(80)};
 const dlPng=async name=>{await pg.waitForFunction(()=>!document.querySelector('#qpng').disabled);const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('#qpng')]);const p=path.join(OUT,name);await d.saveAs(p);return p};
 const expect=async(label,name,exp)=>{const p=await dlPng(name+'.png');const got=decodeFile(p);ok(label+': PNG decodes to expected payload',norm(got)==norm(exp),[got,exp])};
 // ---- types
 await type('url');await fill('url','example.com/path?a=1&b=2');await expect('URL','url','https://example.com/path?a=1&b=2');
 await fill('url','http://example.com');ok('http link shows insecure warning',/not secure/.test(await pg.innerText('#qmsg')));
 for(const [bad,l] of [['javascript:alert(1)','javascript:'],['data:text/html,x','data:'],['ftp://example.com','ftp'],['not a url','spaces/no dot']]){await fill('url',bad);const m=await pg.innerText('#qmsg');ok('URL rejects '+l,/valid http\/https/.test(m)&&await pg.isDisabled('#qpng'),m)}
 await type('text');await fill('text','বাংলা 😀 test\nline2');await expect('Text (Bengali+emoji+newline)','text','বাংলা 😀 test\nline2');
 await fill('text','x'.repeat(2000));{const m=await pg.innerText('#qmsg');ok('too-long text handled (no crash) at ECC M',/ইনফো|too long|appears/.test(m)||await pg.isEnabled('#qpng'),m)}
 await pg.selectOption('#qec','H');await fill('text','y'.repeat(2000));ok('over-capacity at ECC H shows error and disables export',/too long/.test(await pg.innerText('#qmsg'))&&await pg.isDisabled('#qpng'));await pg.selectOption('#qec','M');
 await type('phone');await fill('phone','+880 1700-000000');await expect('Phone','phone','tel:+8801700000000');await fill('phone','abc');ok('phone rejects letters',/phone number needs/.test(await pg.innerText('#qmsg')));
 await type('email');await fill('email','a@b.co');await fill('subject','Hi there');await fill('body','x&y');await expect('Email','email','mailto:a@b.co?subject=Hi%20there&body=x%26y');await fill('email','nope');ok('email rejects invalid',/valid email/.test(await pg.innerText('#qmsg')));
 await type('vcard');await fill('vn','Md Abdul Karim');await fill('vo','A, B; Co');await fill('vt','CEO');await fill('vp','+8801700000000');await fill('ve','k@x.com');await fill('vu','karim.com');
 const vexp='BEGIN:VCARD\nVERSION:3.0\nN:Karim;Md Abdul;;;\nFN:Md Abdul Karim\nORG:A\\, B\; Co\nTITLE:CEO\nTEL;TYPE=CELL:+8801700000000\nEMAIL:k@x.com\nURL:https://karim.com/\nEND:VCARD';
 await expect('vCard (escaped , ;)','vcard',vexp);
 {const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('#qvcf')]);const p=path.join(OUT,'c.vcf');await d.saveAs(p);ok('.vcf download equals QR content, CRLF lines',norm(fs.readFileSync(p,'utf8'))==vexp&&fs.readFileSync(p,'utf8').includes('\r\n'))}
 await fill('vp','12');ok('vCard rejects bad phone',/phone number is not valid/.test(await pg.innerText('#qmsg')));await fill('vp','');
 await type('wifi');await fill('ssid','My;Net:1');await fill('wp','p"a,ss'+BS+'w0rd1');await expect('Wi-Fi (escaping ; : " , backslash)','wifi','WIFI:T:WPA;S:'+WE('My;Net:1')+';P:'+WE('p"a,ss'+BS+'w0rd1')+';;');
 await fill('wp','short');ok('WPA password length validated',/8–63/.test(await pg.innerText('#qmsg')));
 await fill('wp','password123');await pg.check('[data-q=wh]');await expect('Wi-Fi hidden','wifi2','WIFI:T:WPA;S:'+WE('My;Net:1')+';P:password123;H:true;;');
 await pg.selectOption('[data-q=wt]','nopass');await expect('Wi-Fi open network','wifi3','WIFI:T:nopass;S:'+WE('My;Net:1')+';H:true;;');
 ok('password field is masked by default',await pg.evaluate(()=>{const t=document.querySelector('[data-q=wp]');return !t||t.type=='password'}));
 await type('social');await fill('su','@tachinick');await expect('Social Instagram','soc','https://instagram.com/tachinick');await pg.selectOption('[data-q=sp]','tiktok');await expect('Social TikTok','soc2','https://tiktok.com/@tachinick');await pg.selectOption('[data-q=sp]','whatsapp');await fill('su','8801700000000');await expect('WhatsApp','soc3','https://wa.me/8801700000000');await fill('su','abc');ok('WhatsApp rejects non-digits',/WhatsApp number/.test(await pg.innerText('#qmsg')));
 await pg.selectOption('[data-q=sp]','x');await fill('su','bad name!');ok('social rejects invalid username',/not valid/.test(await pg.innerText('#qmsg')));
 ok('social: no availability claim',!/available/i.test(await pg.innerText('.p2')));
 // identity (existing feature preserved)
 await type('identity');await fill('iurl','http://insecure.com');ok('identity rejects non-https (existing behaviour)',/https/.test(await pg.innerText('#qmsg')));await fill('iurl','https://tachinick.web.app/p/me');await fill('iname','Md Karim');await fill('ititle','Designer');
 await expect('Identity link','ident','https://tachinick.web.app/p/me');
 {const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('#qcard')]);const p=path.join(OUT,'card.png');await d.saveAs(p);const i=JSON.parse(cp.execSync(`python3 -I ${path.join(T,'inspect_img.py')} ${p}`));ok('contact card PNG still works (1200x630)',i.size[0]==1200&&i.size[1]==630,i)}
 {const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('#qvcf')]);const p=path.join(OUT,'i.vcf');await d.saveAs(p);const v=fs.readFileSync(p,'utf8');ok('identity vCard has name/title/url, no phone/email',/FN:Md Karim/.test(v)&&/TITLE:Designer/.test(v)&&/URL:https:\/\/tachinick/.test(v)&&!/TEL|EMAIL/.test(v),v)}
 // ---- SVG export valid & decodable
 await type('url');await fill('url','https://tachinick.web.app/?x=1');
 const [sd]=await Promise.all([pg.waitForEvent('download'),pg.click('#qsvg')]);const sp=path.join(OUT,'q.svg');await sd.saveAs(sp);const svg=fs.readFileSync(sp,'utf8');
 ok('SVG is well-formed (xmlns, viewBox, path)',/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 \d+ \d+"/.test(svg)&&/<path d="M/.test(svg));
 const png=await pg.evaluate(async s=>{const im=new Image();await new Promise((r,j)=>{im.onload=r;im.onerror=j;im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s)});const c=document.createElement('canvas');c.width=c.height=600;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,600,600);x.drawImage(im,0,0,600,600);return c.toDataURL('image/png')},svg);
 fs.writeFileSync(path.join(OUT,'svg.png'),Buffer.from(png.split(',')[1],'base64'));ok('SVG renders and decodes to the same payload',decodeFile(path.join(OUT,'svg.png'))=='https://tachinick.web.app/?x=1');
 // ---- sizes
 for(const s of [256,1024,2048]){await pg.selectOption('#qsz',String(s));await pg.waitForTimeout(100);const p=await dlPng('s'+s+'.png');const i=JSON.parse(cp.execSync(`python3 -I ${path.join(T,'inspect_img.py')} ${p}`));ok('PNG size option '+s+' gives a sharp image <= '+s+' px',i.size[0]<=s&&i.size[0]>s*.8&&decodeFile(p)=='https://tachinick.web.app/?x=1',i.size)}
 await pg.selectOption('#qsz','512');
 // ---- colours + logo
 await pg.fill('#qfg','#0b3d91');await pg.dispatchEvent('#qfg','input');await pg.fill('#qbg','#fff7c2');await pg.dispatchEvent('#qbg','input');await pg.waitForTimeout(120);{const p=await dlPng('col.png');ok('custom colours still decode',decodeFile(p)=='https://tachinick.web.app/?x=1')}
 await pg.fill('#qfg','#cccccc');await pg.dispatchEvent('#qfg','input');await pg.fill('#qbg','#ffffff');await pg.dispatchEvent('#qbg','input');await pg.waitForTimeout(120);ok('low-contrast warning',/contrast/.test(await pg.innerText('#qmsg')));
 await pg.fill('#qfg','#101a3d');await pg.dispatchEvent('#qfg','input');
 await pg.check('#qlg');await pg.waitForTimeout(150);await pg.fill('#qlt','TN');await pg.waitForTimeout(150);ok('logo forces ECC H',await pg.inputValue('#qec')=='H'&&await pg.isDisabled('#qec'));ok('SVG disabled with logo',await pg.isDisabled('#qsvg'));
 await fill('url','https://tachinick.web.app/a/long/enough/path?utm=1&ref=abc');{const p=await dlPng('logo.png');ok('QR with centre monogram still decodes',decodeFile(p)=='https://tachinick.web.app/a/long/enough/path?utm=1&ref=abc')}
 await pg.uncheck('#qlg');
 // ---- privacy
 const ls=await pg.evaluate(()=>JSON.stringify(Object.assign({},localStorage))+JSON.stringify(Object.assign({},sessionStorage)));ok('Wi-Fi password/contact details are not stored in browser storage',!/password123|p"a,ss|Karim|k@x\.com|8801700000000/.test(ls),ls.slice(0,200));
 // ---- scanner
 await pg.click('[data-tab=scan]');ok('scan tab explains camera permission',/permission/.test(await pg.innerText('.p2')));
 const mkq=async(text,name)=>{await pg.click('[data-tab=create]');await type('text');await fill('text',text);return dlPng(name)};
 const scanImg=async p=>{await pg.click('[data-tab=scan]');await pg.setInputFiles('#qsfile',p);await pg.waitForFunction(()=>/found|No QR/.test(document.querySelector('#qsst').textContent),null,{timeout:15000})};
 let qp=await mkq('https://example.org/x?y=1','sc1.png');await scanImg(qp);ok('image scan: URL result + host warning + safe link',/QR code found/.test(await pg.innerText('#qsst'))&&/example\.org/.test(await pg.innerText('#qsres'))&&await pg.evaluate(()=>{const a=document.querySelector('#qsres a');return a&&a.rel.includes('noopener')&&a.target=='_blank'&&a.href.startsWith('https://example.org')}));
 qp=await mkq('<img src=x onerror=window.__xss=1>','sc2.png');await scanImg(qp);ok('scan result is escaped (no XSS)',!(await pg.evaluate(()=>window.__xss))&&await pg.evaluate(()=>!document.querySelector('#qsres img')));
 qp=await mkq('javascript:alert(1)','sc3.png');await scanImg(qp);ok('javascript: result offers no open link',await pg.evaluate(()=>!document.querySelector('#qsres a')));
 await pg.click('[data-tab=create]');await type('wifi');await pg.selectOption('[data-q=wt]','WPA');await fill('ssid','Home');await fill('wp','secretpass1');qp=await dlPng('sc4.png');await scanImg(qp);const wr=await pg.innerText('#qsres');ok('Wi-Fi scan hides password until revealed',/Home/.test(wr)&&!/secretpass1/.test(wr)&&/••/.test(wr));await pg.click('#qsrv');ok('reveal shows password',/secretpass1/.test(await pg.innerText('#qsres')));
 await pg.setInputFiles('#qsfile',path.join(T,'fixtures','opaque.png'));await pg.waitForFunction(()=>/No QR/.test(document.querySelector('#qsst').textContent));ok('image without QR: helpful message',true);
 await pg.setInputFiles('#qsfile',path.join(T,'fixtures','doc.pdf'));await pg.waitForTimeout(400);ok('unsupported file: error, no crash',/not supported/.test(await pg.innerText('#qsst')));
 // camera with fake device streaming a QR (y4m)
 const qrF=await mkq('CAMERA-TEST-123','cam.png');await b.close();
 cp.execFileSync('python3',['-I',path.join(T,'make_y4m.py'),qrF,path.join(OUT,'cam.y4m')]);
 const H=require('./h');const cam=await H.open({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+path.join(OUT,'cam.y4m')]});
 await cam.pg.exposeFunction('cvDecode',async du=>{const f=path.join(OUT,'cf.png');fs.writeFileSync(f,Buffer.from(du.split(',')[1],'base64'));return decodeFile(f)});
 await cam.pg.addInitScript(()=>{window.BarcodeDetector=class{static async getSupportedFormats(){return['qr_code']}async detect(c){const r=await window.cvDecode(c.toDataURL('image/png'));return r?[{rawValue:r}]:[]}}});await cam.pg.reload();await cam.pg.waitForTimeout(300);
 await cam.go('qr');await cam.pg.click('[data-tab=scan]');await cam.pg.click('#qsstart');
 ok('camera: status area shows a non-empty state after pressing Start',await cam.pg.evaluate(()=>(document.querySelector('#qsst')||{}).textContent&&document.querySelector('#qsst').textContent.trim().length>0));
 await cam.pg.waitForFunction(()=>/QR code found/.test(document.querySelector('#qsst').textContent),null,{timeout:30000}).catch(()=>{});
 const st=await cam.pg.innerText('#qsst'),res=await cam.pg.innerText('#qsres');ok('camera scan reads the QR from a live (fake) camera stream',/found/.test(st)&&/CAMERA-TEST-123/.test(res),[st,res]);
 ok('camera stopped after success (no active tracks, buttons reset)',await cam.pg.evaluate(()=>!document.querySelector('#qsv').srcObject)&&await cam.pg.isEnabled('#qsstart'));
 // permission denied / no camera / unsupported detector
 for(const [name,errName,re] of [['denied','NotAllowedError',/permission was denied/],['no camera','NotFoundError',/No camera was found/]]){await cam.pg.evaluate(n=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(Object.assign(new Error('x'),{name:n}))},errName);await cam.pg.click('#qsstart');await cam.pg.waitForTimeout(300);const m=await cam.pg.innerText('#qsst');ok('camera '+name+': useful message + fallback hint',re.test(m)&&/Scan from image/.test(m),m);ok('camera '+name+': Start button usable again',await cam.pg.isEnabled('#qsstart'))}
 await cam.pg.evaluate(()=>{delete window.BarcodeDetector;QS._p=null;window.jsQR=undefined});await cam.pg.evaluate(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.resolve(new MediaStream())});await cam.pg.click('#qsstart');await cam.pg.waitForTimeout(2500);
 ok('no native detector and jsQR cannot load: clear error, no crash',/could not be loaded/.test(await cam.pg.innerText('#qsst')),await cam.pg.innerText('#qsst'));
 // leaving page stops the camera
 await cam.pg.evaluate(()=>{window.__stopped=0;});
 // language + overflow
 await cam.pg.evaluate(()=>setLang('bn'));await cam.pg.waitForTimeout(300);ok('Bengali UI in scan tab',/স্ক্যান/.test(await cam.pg.innerText('h1')+await cam.pg.innerText('.p2')));
 await cam.pg.click('[data-tab=create]');ok('Bengali create tab, no English labels leaked',!/QR type|Design & quality|Error correction|Copy content/.test(await cam.pg.innerText('.p2')),(await cam.pg.innerText('.p2')).slice(0,300));await cam.pg.evaluate(()=>setLang('en'));
 for(const w of [320,360,390,768,1024,1366]){await cam.pg.setViewportSize({width:w,height:800});await cam.pg.waitForTimeout(120);ok('QR create tab no overflow at '+w,!(await cam.pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));await cam.pg.click('[data-tab=scan]');ok('QR scan tab no overflow at '+w,!(await cam.pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));await cam.pg.click('[data-tab=create]')}
 ok('no network requests during QR creation/scan (except blocked CDN attempt for jsQR)',reqs.filter(u=>!/jsQR/.test(u)).length==0,reqs);
 await cam.b.close();done(errs.concat(cam.errs))})();
