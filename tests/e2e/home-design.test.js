// Guards the original homepage design (commit 45213bd): hero art, marquee, rotating slider, scroll reveal.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'../../public');
let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
(async()=>{const srv=http.createServer((q,r)=>{let f=path.join(root,q.url.split('?')[0]);if(!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(root,'index.html');r.setHeader('content-type',f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':'image/webp');r.end(fs.readFileSync(f))}).listen(0);
const b=await chromium.launch(),url='http://localhost:'+srv.address().port+'/#home';
for(const reduce of [false,true]){const pg=await b.newPage({viewport:{width:1280,height:800},reducedMotion:reduce?'reduce':'no-preference'}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await pg.route(u=>!u.href.startsWith('http://localhost'),r=>r.abort());await pg.goto(url);await pg.waitForSelector('#sl .bn.on');
 const tag=reduce?'[reduced motion] ':'';
 const on=()=>pg.evaluate(()=>[...document.querySelectorAll('#sl .bn')].findIndex(x=>x.classList.contains('on')));
 const anim=s=>pg.$eval(s,e=>getComputedStyle(e).animationName);
 ok(tag+'hero art and three floating labels',await pg.locator('.hero svg.sw path').count()==3&&await pg.locator('.hero .fc').count()==3);
 ok(tag+'seven banners with seven dots',await pg.locator('#sl .bn').count()==7&&await pg.locator('.dots button').count()==7);
 ok(tag+'marquee animation',(await anim('.mt'))===(reduce?'none':'mq'));
 ok(tag+'floating logo animation',(await anim('.hero .big')).includes('fl')!==reduce);
 const a=await on();await pg.waitForTimeout(5600);ok(tag+(reduce?'slider does not auto-rotate':'slider auto-rotates'),((await on())!==a)!==reduce);
 await pg.click('.dots button[data-sl="4"]');ok(tag+'dot selects banner',(await on())===4);
 const last=pg.locator('#app>section.rv').last();await last.scrollIntoViewIfNeeded();await pg.waitForTimeout(1200);
 ok(tag+'scroll reveal shows section',await last.evaluate(e=>getComputedStyle(e).opacity)==='1');
 await pg.evaluate(()=>location.hash='tools');await pg.waitForTimeout(400);await pg.evaluate(()=>location.hash='home');await pg.waitForSelector('#sl');
 ok(tag+'returning home rebuilds one slider and marquee',await pg.locator('#sl').count()==1&&await pg.locator('.mq').count()==1);
 ok(tag+'no page errors',errs.length===0);await pg.close()}
await b.close();srv.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})();
