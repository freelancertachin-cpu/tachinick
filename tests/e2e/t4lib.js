// Shared harness for the four local tools: real page over a local server, every request recorded.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'../../public');
module.exports=async function(run){let fails=0;const ok=(n,c,x)=>{console.log((c?'PASS ':'FAIL ')+n+(c||x===undefined?'':' '+JSON.stringify(x)));if(!c)fails++};
 const srv=http.createServer((q,r)=>{let f=path.join(root,q.url.split('?')[0]);if(!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(root,'index.html');r.setHeader('content-type',f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':'application/octet-stream');r.end(fs.readFileSync(f))}).listen(0);
 const base='http://localhost:'+srv.address().port+'/',b=await chromium.launch();
 const open=async(hash,o={})=>{const ctx=await b.newContext({viewport:o.viewport||{width:390,height:844},acceptDownloads:true,permissions:['clipboard-read','clipboard-write']}),pg=await ctx.newPage(),errs=[],req=[],logs=[];
  pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>logs.push(m.text()));ctx.on('request',r=>req.push(r.url()+' '+(r.postData()||'')));
  await ctx.route(u=>!u.href.startsWith('http://localhost'),r=>r.abort());
  await pg.addInitScript(l=>{if(!sessionStorage.getItem('t4i')){localStorage.setItem('tn_l',l);sessionStorage.setItem('t4i','1')}},o.lang||'bn');
  await pg.goto(base+'#'+hash);await pg.waitForSelector('.t4main');await pg.waitForTimeout(250);req.length=0;return{ctx,pg,errs,req,logs}};
 const dl=async(pg,sel)=>{const[d]=await Promise.all([pg.waitForEvent('download'),pg.click(sel)]);return{name:d.suggestedFilename(),buf:fs.readFileSync(await d.path())}};
 const common=async(t,secret)=>{ok('no page errors',t.errs.length===0,t.errs);
  const store=await t.pg.evaluate(()=>JSON.stringify([{...localStorage},{...sessionStorage}]));
  ok('typed data not in storage, console or any request',![store,t.logs.join(),t.req.join()].some(x=>x.includes(secret)));
  ok('no request leaves the site',t.req.every(u=>u.startsWith(base)||/^(blob|data):/.test(u)||/fonts\.g|gstatic/.test(u)),t.req);
  ok('no horizontal overflow',await t.pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))};
 try{await run({ok,open,dl,common,base})}catch(e){console.log('FAIL crashed: '+e.message);fails++}
 await b.close();srv.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)};
