// Finding pages on a site and translating them, against a MOCKED backend (no real fetch or Gemini call).
const fs=require('fs');const {ok,done}=require('./h');const {session,J}=require('./h2');
const page=(t,b)=>`<html><head><title>${t}</title></head><body><h1>${t}</h1>${b}</body></html>`;
const SITE={'https://shop.example/':page('Home','<a href="/about?utm_source=x">About</a><a href="/about#team">About again</a><a href="/broken">Broken</a><a href="/private/x">Secret</a><a href="https://other.example/">Other</a><a href="/file.pdf">PDF</a><a href="javascript:alert(1)">bad</a><a href="/logout">Out</a>'),
 'https://shop.example/robots.txt':'User-agent: *\nDisallow: /private/\nSitemap: https://shop.example/sitemap.xml','https://shop.example/sitemap.xml':'<urlset><url><loc>https://shop.example/contact</loc></url><url><loc>https://evil.example/x</loc></url></urlset>',
 'https://shop.example/about':page('About','<p>We sell tea</p><script>window.parent.hacked=1</script>'),'https://shop.example/contact':page('Contact','<p>Call us</p>')};
(async()=>{let brokenOk=false;const asked=[];
 const s=await session('translator','api',{'/api/ai/translate-website':async r=>{const i=JSON.parse(r.request().postData()).input;
   if(i.mode=='fetch'){asked.push(i.url);const html=SITE[i.url]||(brokenOk&&i.url.endsWith('/broken')?page('Fixed','<p>Back again</p>'):null);return html?J(200,{ok:true,data:{html,url:i.url}})(r):J(422,{ok:false,error:{code:'blocked',message:'The page could not be fetched.'}})(r)}
   return J(200,{ok:true,data:{translations:i.segments.map(x=>'বাং '+x)}})(r)}},{width:390,height:800});
 const {pg}=s,w=ms=>pg.waitForTimeout(ms);
 await pg.evaluate(()=>{TN_API.config.website={endpoint:'https://tn.test/api/ai/translate-website',timeoutMs:3000}});await s.go('translator');await pg.click('[data-trtab=web]');
 await pg.fill('#wburl','https://shop.example/');await pg.click('#wbfind');await w(1500);
 const urls=await pg.$$eval('.tr-page small',e=>e.map(x=>x.textContent));
 ok('only allowed same-site pages are listed, once each',urls.join()==='/,/about,/broken,/contact',urls);
 ok('nothing outside the site is requested',asked.every(u=>u.startsWith('https://shop.example/')),asked);
 await pg.click('#wbsel');await w(2500);const states=await pg.$$eval('.tr-page em',e=>e.map(x=>x.textContent.split(' ·')[0]));
 ok('one failed page does not stop the others',states.join()==='Completed,Completed,Failed,Completed',states);ok('progress is reported',/3 of 4/.test(await pg.innerText('#wbprog')));
 ok('retry is offered',await pg.isVisible('#wbretry'));brokenOk=true;const before=asked.length;await pg.click('#wbretry');await w(1500);
 ok('retry fetches only the failed page and keeps the rest',asked.length==before+1&&/4 of 4|1 of 4/.test(await pg.innerText('#wbprog'))&&(await pg.$$('[data-view]')).length==4,[asked.slice(before),await pg.innerText('#wbprog')]);
 await pg.click('[data-view="1"]');await w(300);ok('a page can be previewed with a link to the original',/বাং We sell tea/.test(await pg.getAttribute('#wbfr','srcdoc'))&&(await pg.getAttribute('#wbopen','href'))==='https://shop.example/about');
 ok('scripts are removed from the preview',!/<script/i.test(await pg.getAttribute('#wbfr','srcdoc'))&&await pg.evaluate(()=>!window.hacked));
 const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('#wbzip')]);const z=fs.readFileSync(await d.path());
 const zp=require('os').tmpdir()+'/tn-site.zip';fs.writeFileSync(zp,z);const names=require('child_process').execFileSync('python3',['-I','-c','import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(",".join(z.namelist()))',zp]).toString().trim();
 ok('all pages download as one valid ZIP',d.suggestedFilename()==='translated-site-bn.zip'&&names==='home.html,about.html,broken.html,contact.html',names);
 ok('the list fits a phone screen',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT+'-site.png'});
 await s.b.close();done(s.errs)})();
