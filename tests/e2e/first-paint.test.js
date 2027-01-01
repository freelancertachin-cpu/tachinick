// What a visitor sees before the app script has run: the page is served with the large script held back.
const fs=require('fs'),path=require('path'),{chromium}=require('playwright');
let bad=0;const ok=(n,c,x)=>{console.log((c?'PASS ':'FAIL ')+n+(!c&&x!==undefined?' -> '+JSON.stringify(x):''));if(!c)bad++};
const html=fs.readFileSync(path.join(__dirname,'../../public/index.html'),'utf8');
const early=html.slice(0,html.indexOf('<script src="feature-config.js">'))+'</body></html>';
(async()=>{const b=await chromium.launch();
 const at=async(body,{js=true,store={},hash=''}={})=>{const ctx=await b.newContext({viewport:{width:1100,height:800},javaScriptEnabled:js});const pg=await ctx.newPage();
  await pg.route('**/*',r=>r.request().url().startsWith('https://tn.test/')?r.fulfill({contentType:'text/html;charset=utf-8',body}):r.abort());
  if(js)await pg.addInitScript(s=>{for(const k in s)localStorage.setItem(k,s[k])},store);
  await pg.goto('https://tn.test/'+hash);const v=await pg.evaluate(()=>{const s=document.querySelector('#app>.seo');return{seo:!!s&&getComputedStyle(s).display!=='none',theme:document.documentElement.getAttribute('data-theme'),on:document.querySelector('[data-lg].on').dataset.lg,nav:getComputedStyle(document.querySelector('.nl a')).visibility,h:document.querySelector('#app').offsetHeight}}).catch(e=>({err:e.message}));await ctx.close();return v};
 /* the load event fires at once for the cut page, so strip the fallback reveal to look at the loading state */
 const loading=early.replace("if(document.querySelector('#app>.seo'))h.classList.remove('js')","");
 let v=await at(loading);ok('plain fallback text is not painted while loading',v.seo===false,v);ok('space is reserved',v.h>=800,v);ok('default language is English with no Bangla menu flash',v.on==='en'&&v.nav==='hidden',v);
 v=await at(loading,{store:{tn_t:'dark',tn_l:'bn'}});ok('saved dark theme and Bangla apply before the app',v.theme==='dark'&&v.on==='bn'&&v.nav==='visible',v);
 v=await at(early);ok('if the app never starts the text comes back',v.seo===true,v);
 v=await at(html,{js:false});ok('without JavaScript the text is shown',v.seo===true,v);
 await b.close();console.log(bad?'FAILED '+bad:'ALL PASSED');process.exit(bad?1:0)})();
