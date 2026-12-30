// Shared helpers for TachiNick e2e tests (Playwright). Usage: TN_HTML=/path/to/public/index.html node textkit.test.js
const {chromium}=require('playwright');
const path=require('path');
const HTML=process.env.TN_HTML||path.resolve(__dirname,'../../public/index.html');
const res=[];let fails=0;
const ok=(name,cond,extra)=>{const p=!!cond;if(!p)fails++;res.push((p?'PASS ':'FAIL ')+name+(extra!==undefined&&!p?'  -> '+JSON.stringify(extra):''));};
async function open(opts={}){const b=await chromium.launch({args:opts.args||[]});const ctx=await b.newContext(Object.assign({viewport:{width:1100,height:900},permissions:['clipboard-read','clipboard-write'],acceptDownloads:true},opts.ctx||{}));
 const errs=[];const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));
 await pg.addInitScript(()=>{try{localStorage.setItem('tn_l','en');localStorage.setItem('tn_p_bio','1');localStorage.setItem('tn_p_account','1')}catch(e){}});
 /* hermetic: the real Worker is never contacted by browser tests (status checks get a 503 and the page falls back to the labelled demo) */
 await ctx.route('https://tachinick-api.begumsohida446.workers.dev/**',r=>r.fulfill({status:503,contentType:'application/json',body:'{}'}));
 await ctx.route('https://tachinick-api.onrender.com/**',r=>r.fulfill({status:503,contentType:'application/json',body:'{}'}));
 await pg.goto('file://'+HTML);await pg.waitForTimeout(500);
 const go=async h=>{await pg.evaluate(h=>{location.hash=h},h);await pg.waitForTimeout(250)};
 return{b,ctx,pg,errs,go}}
function done(errs){if(errs&&errs.length){fails++;res.push('FAIL page errors: '+JSON.stringify(errs))}else res.push('PASS no page errors');console.log(res.join('\n'));console.log(fails?`\n${fails} FAILED`:'\nALL PASSED');process.exit(fails?1:0)}
module.exports={open,ok,done,res};
