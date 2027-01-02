// Select text on a translated image, tap Translate, land on the text translator. The backend is MOCKED.
const {ok,done}=require('./h');const {session,J}=require('./h2');
(async()=>{const sent=[];let fail=false;const LONG='আমাদের দোকান প্রতিদিন সকাল নয়টা থেকে রাত দশটা পর্যন্ত খোলা থাকে';
 const s=await session('translator','api',{
  '/api/ai/translate-image':r=>J(200,{ok:true,data:{blocks:[{box:[100,100,400,600],text:'open',translation:LONG,color:null,align:'left',bold:false,angle:0,lines:3},{box:[600,100,800,900],text:'hi',translation:'হ্যালো বাংলা',color:null,align:'center',bold:true,angle:0,lines:1}]}})(r),
  '/api/ai/translate':r=>{const i=JSON.parse(r.request().postData()).input;sent.push(i);return fail?J(500,{ok:false,error:{code:'server'}})(r):J(200,{ok:true,data:{text:'EN: '+i.text}})(r)}},{width:390,height:800});
 const {pg}=s,w=ms=>pg.waitForTimeout(ms);
 await pg.route(/\/assets\/icon-192\.png/,r=>r.fulfill({path:require('path').join(__dirname,'../../public/assets/icon-192.png'),contentType:'image/png'}));
 await pg.evaluate(()=>{TN_API.config.imagetext={endpoint:'https://tn.test/api/ai/translate-image',timeoutMs:3000,maxInputBytes:8000000};TN_API.config.translator.endpoint='https://tn.test/api/ai/translate'});
 await s.go('translator');await pg.click('[data-trtab=image]');
 const png=await pg.evaluate(()=>{const c=document.createElement('canvas');c.width=600;c.height=400;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,600,400);return c.toDataURL().split(',')[1]});
 await pg.setInputFiles('#imfile',{name:'sign.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await w(300);await pg.click('#imgo');await w(1200);
 const select=(i,a,b)=>pg.evaluate(([i,a,b])=>{const n=document.querySelectorAll('.tr-blk span')[i].firstChild,r=document.createRange();r.setStart(n,a);r.setEnd(n,b??n.length);const s=getSelection();s.removeAllRanges();s.addRange(r);return n.data},[i,a,b]);
 ok('no button before anything is selected',!(await pg.$('.tr-sel:not([hidden])')));
 const shown=await select(0,0);await w(500);ok('the long line really is wrapped on the picture',shown.includes('\n'),shown);
 const btn=await pg.$('.tr-sel');ok('selecting shows Translate with the TachiNick icon',!!btn&&await btn.isVisible()&&/Translate/.test(await btn.innerText())&&/icon-192/.test(await pg.getAttribute('.tr-sel img','src')));
 ok('the button is on screen',await pg.evaluate(()=>{const r=document.querySelector('.tr-sel').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}));
 ok('the icon loads',await pg.$eval('.tr-sel img',i=>i.naturalWidth>0));
 if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT+'-sel.png'});
 await pg.click('.tr-sel');await w(1200);
 ok('the translator opens with the exact sentence, no layout breaks',await pg.inputValue('#tri')===LONG,await pg.inputValue('#tri'));
 ok('translation starts by itself, once, with detection',sent.length===1&&sent[0].from==='auto'&&sent[0].to==='en'&&sent[0].text===LONG,sent);
 ok('the result is shown',(await pg.inputValue('#tro'))==='EN: '+LONG);ok('the button is gone',!(await pg.$('.tr-sel:not([hidden])')));
 ok('nothing is put in the address',!pg.url().includes('%E0')&&!decodeURI(pg.url()).includes('দোকান'));
 if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT+'-out.png'});
 await pg.click('#trback');await w(500);ok('the translated image is still there',await pg.isVisible('#imlayer')&&(await pg.$$('.tr-blk')).length===2);
 await select(1,0,6);await w(500);await pg.click('.tr-sel');await w(1200);
 ok('part of a line is passed as selected',await pg.inputValue('#tri')==='হ্যালো'&&sent.length===2&&sent[1].text==='হ্যালো',[await pg.inputValue('#tri'),sent.length]);
 await pg.fill('#tri','হ্যালো বন্ধু');await w(1500);ok('edited text is translated again',sent.length===3&&sent[2].text==='হ্যালো বন্ধু',sent.length);
 await pg.selectOption('#trt','hi');await w(1200);ok('changing the language translates again',sent.length===4&&sent[3].to==='hi',sent.length);
 await pg.click('[data-trtab=image]');await w(400);fail=true;await pg.click('.tr-blk >> nth=1');await w(500);ok('tapping a line also offers Translate',await pg.isVisible('.tr-sel'));
 await pg.click('.tr-sel');await w(1500);ok('a server error is shown and the text is kept',await pg.inputValue('#tri')==='হ্যালো বাংলা'&&await pg.isVisible('#trmsg.err'),await pg.innerText('#trmsg'));
 ok('the chosen target language is kept',await pg.inputValue('#trt')==='hi');
 await pg.click('[data-trtab=image]');await w(400);await pg.click('#imgo');await w(1000);ok('the image tool still works after coming back',(await pg.$$('.tr-blk')).length===2&&await pg.isEnabled('#imgo'));
 await s.go('home');await w(400);ok('the button does not follow to other pages',!(await pg.$('.tr-sel:not([hidden])')));
 await s.b.close();done(s.errs)})();
