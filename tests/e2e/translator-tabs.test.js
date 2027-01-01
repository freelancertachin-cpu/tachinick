// Image and website translation in the browser, against a MOCKED backend (no real Gemini call).
const {ok,done}=require('./h');const {session,J}=require('./h2');
(async()=>{const sent=[];let webReply=null;
 const s=await session('translator','api',{
  '/api/ai/translate-image':async r=>{sent.push(JSON.parse(r.request().postData()).input);return J(200,{ok:true,data:{blocks:[{box:[350,100,650,900],text:'HELLO',translation:'হ্যালো বাংলা',align:'center',bold:true,angle:0,lines:1}]}})(r)},
  '/api/ai/translate-website':async r=>{const i=JSON.parse(r.request().postData()).input;sent.push(i);if(webReply)return webReply(r);return J(200,{ok:true,data:i.mode=='fetch'?{html:'<html><head><title>Shop</title></head><body><h1 id="a" class="b">Welcome</h1></body></html>',url:'https://example.com/x/'}:{translations:i.segments.map(x=>'BN '+x)}})(r)}});
 const {pg}=s;await pg.evaluate(()=>{for(const [f,p] of [['imagetext','translate-image'],['website','translate-website']])TN_API.config[f]={endpoint:'https://tn.test/api/ai/'+p,timeoutMs:3000,maxInputBytes:8000000}});await s.go('translator');
 const w=ms=>pg.waitForTimeout(ms||600);
 ok('three tabs',(await pg.locator('.tr-tab').count())==3);
 await pg.click('[data-trtab=image]');
 const png=await pg.evaluate(()=>{const c=document.createElement('canvas');c.width=600;c.height=300;const x=c.getContext('2d');x.fillStyle='#1a7f37';x.fillRect(0,0,600,300);x.fillStyle='#fff';x.font='bold 70px sans-serif';x.textAlign='center';x.fillText('HELLO',300,175);return c.toDataURL('image/png').split(',')[1]});
 await pg.setInputFiles('#imfile',{name:'bad.gif',mimeType:'image/gif',buffer:Buffer.from('GIF89a')});ok('wrong file type rejected',/PNG/.test(await pg.innerText('#immsg'))&&await pg.isDisabled('#imgo'));
 await pg.setInputFiles('#imfile',{name:'big.png',mimeType:'image/png',buffer:Buffer.alloc(8000001)});ok('large file rejected',/8 MB/.test(await pg.innerText('#immsg')));
 await pg.setInputFiles('#imfile',{name:'sign.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await w();await pg.click('#imgo');await w(1500);
 ok('image sent once, to Bengali',sent.length==1&&sent[0].to=='bn'&&sent[0].mime=='image/jpeg');
 const px=await pg.evaluate(()=>{const c=document.getElementById('imout'),x=c.getContext('2d'),a=document.getElementById('imsrc').getContext('2d').getImageData(0,0,600,300).data,b=x.getImageData(0,0,600,300).data;let diff=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>40)diff++;return{w:c.width,h:c.height,diff,corner:[...x.getImageData(5,5,1,1).data],edge:[...x.getImageData(80,150,1,1).data]}});
 ok('result keeps the original size',px.w==600&&px.h==300,px);ok('text area was redrawn, background kept',px.diff>500&&px.corner[1]==127&&Math.abs(px.edge[1]-127)<6,px);
 if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT+'-img.png',fullPage:true});
 const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('#imdl')]);ok('download is a PNG',d.suggestedFilename()=='sign-bn.png');
 await pg.click('#imcmp');ok('compare shows the original',/Original/.test(await pg.innerText('#imcap')));await pg.click('#imsrc');ok('original opens large',await pg.isVisible('.tr-zoom'));await pg.click('.tr-zoom button');
 await pg.click('#imcmp');
 const geo=()=>pg.evaluate(()=>{const s=document.getElementById('imstage').getBoundingClientRect(),d=document.querySelector('.tr-blk'),r=d.getBoundingClientRect();return{x:(r.x-s.x)/s.width,w:r.width/s.width,y:(r.y-s.y)/s.height,f:parseFloat(getComputedStyle(d).fontSize)/s.width,text:d.innerText.replace(/\n/g,' ')}});
 const g=await geo();ok('translation is real text over the picture',g.text==='হ্যালো বাংলা'&&g.x>0.05&&g.x<0.12&&g.w>0.75&&g.y>0.25&&g.y<0.45,g);
 await pg.click('#imzi');await pg.click('#imzi');const g2=await geo();ok('text stays in place when zoomed',await pg.innerText('#imzv')==='200%'&&Math.abs(g2.x-g.x)<0.01&&Math.abs(g2.w-g.w)<0.01&&Math.abs(g2.f-g.f)<0.002,[g,g2]);await pg.click('#imzo');await pg.click('#imzo');
 ok('words can be selected',await pg.evaluate(()=>{const s=getSelection();s.selectAllChildren(document.querySelector('.tr-blk span'));const t=String(s);s.removeAllRanges();return t.includes('হ্যালো')}));
 ok('no picked-text button before picking',!(await pg.isVisible('#imcs')));await pg.click('.tr-blk');await pg.click('#imcs');ok('a tapped block can be copied',(await pg.evaluate(()=>navigator.clipboard.readText().catch(()=>'')))==='হ্যালো বাংলা'||await pg.evaluate(()=>document.getElementById('ts').classList.contains('ok')));
 await pg.click('#imreset');ok('reset clears',!(await pg.isVisible('#imf2'))&&!(await pg.isVisible('#imact')));
 await pg.click('[data-trtab=web]');sent.length=0;
 await pg.fill('#wbsrc','<html><head><title>My page</title><script>window.parent.x=1</script></head><body><h1 id="h" class="k" onclick="x()">Hello <a href="/about">About us</a></h1><img src="p.png"><a href="javascript:x()">Run</a><code>npm i</code><style>.k{color:red}</style></body></html>');
 await pg.click('#wbgo');await w(1200);const segs=sent.flatMap(i=>i.segments||[]);
 ok('only visible text is sent',JSON.stringify(segs)==JSON.stringify(['My page','Hello','About us','Run']),segs);
 ok('preview is sandboxed',(await pg.getAttribute('#wbfr','sandbox'))==='');
 const [h]=await Promise.all([pg.waitForEvent('download'),pg.click('#wbdl')]);const out=require('fs').readFileSync(await h.path(),'utf8');
 ok('export keeps structure, links, images and CSS',/<h1 id="h" class="k">BN Hello <a href="\/about">BN About us<\/a>/.test(out)&&/src="p.png"/.test(out)&&/\.k\{color:red\}/.test(out)&&/<code>npm i/.test(out),out);
 ok('export has no active content',!/<script|onclick|javascript:/i.test(out),out);
 await pg.fill('#wbsrc','');await pg.fill('#wburl','https://example.com/x/');sent.length=0;await pg.click('#wbgo');await w(1200);ok('URL is fetched then translated',sent[0].mode=='fetch'&&sent[1].segments[1]=='Welcome',sent);
 if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT+'-web.png',fullPage:true});
 webReply=J(404,{ok:false});await pg.click('#wbgo');await w(900);ok('old server is explained',/not been updated/.test(await pg.innerText('#wbmsg')));
 await pg.setViewportSize({width:360,height:700});for(const k of ['text','image','web']){await pg.click(`[data-trtab=${k}]`);await w(200);ok('no horizontal overflow: '+k,await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(process.env.SHOT){await pg.fill('#tri','আমি তোমাকে').catch(()=>{});await pg.screenshot({path:process.env.SHOT+'-m-'+k+'.png'})}}
 await pg.setViewportSize({width:1100,height:900});await pg.click('[data-trtab=text]');await pg.fill('#tri','hello');if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT+'-desk.png'});
 await s.b.close();done(s.errs)})().catch(e=>{console.error(e);process.exit(1)});
