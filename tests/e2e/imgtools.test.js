const {open,ok,done}=require('./h');const path=require('path'),fs=require('fs'),cp=require('child_process'),crypto=require('crypto');
const FX=path.resolve(__dirname,'../fixtures'),OUT=fs.mkdtempSync('/tmp/tn-img-');
const insp=f=>JSON.parse(cp.execSync(`python3 -I ${path.resolve(__dirname,'../inspect_img.py')} ${f}`).toString());
const md5=f=>crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
(async()=>{const {b,pg,errs,go}=await open();
const reqs=[];pg.on('request',r=>{const u=r.url();if(!u.startsWith('file:')&&!u.startsWith('data:')&&!u.startsWith('blob:')&&!/fonts\.g/.test(u))reqs.push(u)});
const up=async f=>{await pg.setInputFiles('#imfile',path.join(FX,f))};
const ready=async()=>{await pg.waitForSelector('#imdl:not([disabled])',{timeout:20000})};
const alertText=async()=>{await pg.waitForSelector('[role=alert]',{timeout:10000});return pg.innerText('[role=alert]')};
const save=async name=>{const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('#imdl')]);const p=path.join(OUT,name);await d.saveAs(p);return{p,name:d.suggestedFilename()}};
const stat=()=>pg.innerText('#imres');
// ================= COMPRESSOR =================
await go('compressor');
ok('compressor heading',(await pg.innerText('h1'))=='Image Compressor');
ok('compressor registry ready, category image',await pg.evaluate(()=>{const t=TN_TOOLS.find(t=>t.id=='compressor');return t.availability=='ready'&&t.category=='image'&&t.route=='compressor'}));
ok('empty state: drop zone visible',await pg.isVisible('#imdrop'));
// errors
for(const [f,re,label] of [['fake.heic',/not supported/i,'HEIC'],['icon.svg',/not supported/i,'SVG'],['doc.pdf',/not supported/i,'PDF'],['big.png',/larger than 25 MB/i,'>25MB'],['huge.png',/exceed the safe/i,'81MP'],['corrupt.png',/could not be read/i,'corrupt']]){await up(f);const m=await alertText();ok('error shown for '+label,re.test(m),m);}
// happy path JPEG
await up('photo.jpg');await ready();
let s=await stat();ok('shows sizes and reduction',/Original/.test(s)&&/Result/.test(s)&&/smaller/.test(s),s);
const origHash=md5(path.join(FX,'photo.jpg'));
let r=await save('c80');let i=insp(r.p);
ok('download is valid JPEG, same dims',i.format=='JPEG'&&i.size[0]==1600&&i.size[1]==1200,i);
ok('filename ends -compressed.jpg',/photo-compressed\.jpg$/.test(r.name),r.name);
ok('compressed smaller than original',fs.statSync(r.p).size<fs.statSync(path.join(FX,'photo.jpg')).size);
ok('displayed size equals downloaded size',s.includes(((fs.statSync(r.p).size/1024)).toFixed(1)+' KB')||s.includes((fs.statSync(r.p).size/1048576).toFixed(2)+' MB'),[s,fs.statSync(r.p).size]);
ok('original file untouched',md5(path.join(FX,'photo.jpg'))==origHash);
// quality monotonic
await pg.fill('#imq','30');await pg.dispatchEvent('#imq','input');await pg.waitForTimeout(600);await ready();let r30=await save('c30');
await pg.fill('#imq','95');await pg.dispatchEvent('#imq','input');await pg.waitForTimeout(600);await ready();let r95=await save('c95');
ok('quality 30 < 80 < 95 (bytes)',fs.statSync(r30.p).size<fs.statSync(r.p).size&&fs.statSync(r.p).size<fs.statSync(r95.p).size,[fs.statSync(r30.p).size,fs.statSync(r.p).size,fs.statSync(r95.p).size]);
// max dim
await pg.fill('#immax','800');await pg.waitForTimeout(700);await ready();let rd=await save('d800');i=insp(rd.p);ok('max 800 keeps aspect (800x600)',i.size[0]==800&&i.size[1]==600,i);
// formats
await pg.selectOption('#imfmt','webp');await pg.waitForTimeout(700);await ready();let rw=await save('w');i=insp(rw.p);ok('WebP output valid',i.format=='WEBP'&&/\.webp$/.test(rw.name),[i,rw.name]);
await pg.selectOption('#imfmt','png');await pg.waitForTimeout(700);await ready();ok('PNG disables quality slider',await pg.isDisabled('#imq'));let rp=await save('p');i=insp(rp.p);ok('PNG output valid',i.format=='PNG',i);
// language switch keeps result
await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(400);ok('bn UI after switch',(await pg.innerText('h1'))=='ইমেজ কম্প্রেসার'&&await pg.isEnabled('#imdl'));
ok('Bengali mode: no English UI leak',!/Download|Original|Choose another/.test(await pg.innerText('.p2')));await pg.evaluate(()=>setLang('en'));await pg.waitForTimeout(300);
// responsive with image loaded
for(const w of [320,390,768]){await pg.setViewportSize({width:w,height:800});await pg.waitForTimeout(150);ok('no overflow at '+w,!(await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth)))}
await pg.setViewportSize({width:1100,height:900});
// transparency -> JPG
await pg.click('#imnewf');await up('alpha.png');await ready();await pg.selectOption('#imfmt','jpeg');await pg.waitForTimeout(300);
ok('alpha warning shown for JPG',/transparency/i.test(await pg.innerText('.p2')));
await pg.fill('#imbg','#00ff00');await pg.dispatchEvent('#imbg','input');await pg.waitForTimeout(700);await ready();r=await save('alpha_jpg');i=insp(r.p);
ok('transparent area filled with chosen bg (green) in JPEG',i.format=='JPEG'&&i.px.bl[1]>200&&i.px.bl[0]<60,i.px);
// EXIF orientation
await pg.click('#imnewf');await up('exif6.jpg');await ready();r=await save('exif');i=insp(r.p);
ok('EXIF orientation applied (200x100 -> 100x200) and EXIF stripped',i.size[0]==100&&i.size[1]==200&&(i.orient==null||i.orient==1),i);
// GIF note
await pg.click('#imnewf');await up('anim.gif');await ready();ok('GIF first-frame note',/first frame/i.test(await pg.innerText('.p2')));
// BMP + webp input
await pg.click('#imnewf');await up('pic.bmp');await ready();ok('BMP input works',/smaller|larger/.test(await stat()));
await pg.click('#imnewf');await up('pic.webp');await ready();ok('WebP input works',/Result/.test(await stat()));
// ================= CONVERTER =================
await go('converter');ok('converter heading',(await pg.innerText('h1'))=='Image Format Converter');
ok('converter registry ready',await pg.evaluate(()=>TN_TOOLS.find(t=>t.id=='converter').availability=='ready'));
await up('alpha.png');await ready();
await pg.selectOption('#imfmt','jpeg');await pg.waitForTimeout(600);await ready();
ok('converter: transparency->JPG warning',/transparency/i.test(await pg.innerText('.p2')));
r=await save('conv_jpg');i=insp(r.p);ok('PNG->JPG valid, same dims 600x400',i.format=='JPEG'&&i.size[0]==600&&i.size[1]==400,i);ok('converter filename .jpg',/alpha\.jpg$/.test(r.name),r.name);
await pg.selectOption('#imfmt','webp');await pg.waitForTimeout(600);await ready();r=await save('conv_webp');i=insp(r.p);ok('PNG->WebP keeps alpha (transparent corner)',i.format=='WEBP'&&i.px.bl[3]==0,i.px);
await pg.selectOption('#imfmt','png');await pg.waitForTimeout(600);await ready();r=await save('conv_png');ok('PNG->PNG gets -converted suffix',/alpha-converted\.png$/.test(r.name),r.name);
// resize with lock
await pg.fill('#imcw','300');await pg.waitForTimeout(700);await ready();ok('aspect lock fills height 200',(await pg.inputValue('#imch'))=='200');r=await save('conv_300');i=insp(r.p);ok('resized output 300x200',i.size[0]==300&&i.size[1]==200,i);
await pg.uncheck('#imlock');await pg.fill('#imch','100');await pg.waitForTimeout(700);await ready();r=await save('conv_free');i=insp(r.p);ok('unlocked: 300x100',i.size[0]==300&&i.size[1]==100,i);
await pg.fill('#imcw','20000');await pg.waitForTimeout(700);ok('oversize target shows error, no crash',/exceed|safe/i.test(await alertText()));
// jpg -> png
await pg.click('#imnewf');await up('photo.jpg');await ready();await pg.selectOption('#imfmt','png');await pg.waitForTimeout(1200);await ready();r=await save('j2p');i=insp(r.p);ok('JPG->PNG valid 1600x1200',i.format=='PNG'&&i.size[0]==1600,i);
// WebP unavailable fallback
await pg.evaluate(()=>{IK._enc['image/webp']=false});await pg.click('#imnewf');await up('opaque.png');await ready();
ok('WebP option disabled when browser cannot encode',await pg.evaluate(()=>document.querySelector('#imfmt option[value=webp]').disabled));
ok('no uploads: no network requests during all image processing',reqs.length==0,reqs);
await b.close();done(errs)})();
