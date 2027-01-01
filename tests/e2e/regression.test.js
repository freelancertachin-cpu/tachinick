// Phase 2 regression: registry integrity, ready/soon honesty, search, category pages, old routes, Firebase/favorites/history intact.
const {open,ok,done}=require('./h');const fs=require('fs');
const HTML=process.env.TN_HTML||require('path').resolve(__dirname,'../../public/index.html');
const OLD=['home','nick','ideas','social','gaming','clan','bio','biopack','idcard','pubpage','check','fancy','symbols','symlib','qr','brand','fav','history','account','privacy','tools','cat-create','cat-text','cat-image','cat-social','cat-brand','cat-utility','cat-workspace','cat-account'];
const NEW_READY={textkit:'text',compressor:'image',converter:'image',qr:'image',sizeguide:'social',translator:'text',writer:'text',hashtags:'social',bgremove:'image'};
const API_TOOLS=['translator','writer','hashtags','bgremove'];
(async()=>{
 const s=await open();const {pg,go,errs}=s;
 const reg=await pg.evaluate(()=>TN_TOOLS.map(t=>({id:t.id,cat:t.category,av:t.availability,api:t.requiresApi,route:t.route,bn:t.bn,en:t.en,dbn:t.dbn,den:t.den})));
 const cats=await pg.evaluate(()=>TN_CATS.map(c=>c.id));
 ok('registry: unique ids',new Set(reg.map(t=>t.id)).size==reg.length);
 ok('registry: every tool has a valid category',reg.every(t=>cats.includes(t.cat)),reg.filter(t=>!cats.includes(t.cat)));
 ok('registry: every tool has Bengali and English name+description',reg.every(t=>t.bn&&t.en&&t.dbn&&t.den),reg.filter(t=>!(t.bn&&t.en&&t.dbn&&t.den)).map(t=>t.id));
 for(const [id,cat] of Object.entries(NEW_READY)){const t=reg.find(x=>x.id==id);ok(`${id}: ready, category ${cat}, has route`,t&&t.av=='ready'&&t.cat==cat&&!!t.route,t)}
 for(const id of API_TOOLS){const t=reg.find(x=>x.id==id);ok(`${id}: Ready (working Demo Mode), no 'AI required' badge`,t&&t.av=='ready'&&t.api===false&&t.route==id,t)}
 ok('no API tool is still Coming Soon',reg.filter(t=>t.av=='soon').every(t=>!API_TOOLS.includes(t.id)),reg.filter(t=>t.av=='soon').map(t=>t.id))
 {const blank=[];for(const t of reg.filter(x=>x.av=='ready'&&x.route)){await go(t.route);const n=await pg.evaluate(()=>{const m=document.querySelector('main')||document.body;return (m.innerText||'').trim().length});if(n<40)blank.push(t.id+':'+n)}
 ok('every ready tool has a route that renders (no blank page)',blank.length==0,blank)}
 for(const t of reg.filter(t=>t.av=='ready'&&t.route)){await go(t.route);const n=await pg.evaluate(()=>document.querySelector('#app,main,body').innerText.length);const h=await pg.evaluate(()=>(document.querySelector('h1')||{}).textContent||'');ok('route #'+t.route+' renders content (h1: '+h.slice(0,30)+')',n>80&&h.length>0,[n,h])}
 for(const h of OLD){await go(h);const hh=await pg.evaluate(()=>(document.querySelector('h1')||{}).textContent||'');ok('old route #'+h+' still renders',hh.length>0,hh)}
 // category pages list the right tools with the right status
 for(const c of cats){await go('cat-'+c);const txt=await pg.evaluate(()=>document.body.innerText);const mine=reg.filter(t=>t.cat==c);
  const missing=mine.filter(t=>!txt.includes(t.en));ok('category '+c+' lists all its tools',!missing.length,missing.map(t=>t.id))}
 await go('cat-image');let txt=await pg.evaluate(()=>document.body.innerText);ok('cat-image lists Background Remover',/Background Remover/i.test(txt));
 // search finds new tools (English and Bengali)
 const sr=await pg.evaluate(()=>({a:tnSearch('compress').map(t=>t.id),b:tnSearch('qr').map(t=>t.id),c:tnSearch('instagram size').map(t=>t.id),d:tnSearch('word count').map(t=>t.id),e:tnSearch('png jpg').map(t=>t.id),f:tnSearch('ছবি').map(t=>t.id),g:tnSearch('টেক্সট').map(t=>t.id),h:tnSearch('zzzzqqq').length,tr:tnSearch('translate').map(t=>t.id),trb:tnSearch('অনুবাদ').map(t=>t.id),wr:tnSearch('caption').map(t=>t.id),hs:tnSearch('hashtag').map(t=>t.id),hsb:tnSearch('হ্যাশট্যাগ').map(t=>t.id),bg:tnSearch('background').map(t=>t.id),bgb:tnSearch('ব্যাকগ্রাউন্ড').map(t=>t.id),tp:tnSearch('transparent').map(t=>t.id)}));
 ok('search "compress" -> compressor',sr.a.includes('compressor'),sr.a);ok('search "qr" -> qr',sr.b.includes('qr'),sr.b);ok('search "instagram size" -> sizeguide',sr.c.includes('sizeguide'),sr.c);
 ok('search "word count" -> textkit',sr.d.includes('textkit'),sr.d);ok('search "png jpg" -> converter',sr.e.includes('converter'),sr.e);ok('Bengali search "ছবি" finds image tools',sr.f.includes('compressor')||sr.f.includes('converter'),sr.f);ok('Bengali search "টেক্সট" finds textkit',sr.g.includes('textkit'),sr.g);ok('search nonsense -> empty',sr.h==0);
 ok('search "translate" and Bengali "অনুবাদ" -> translator',sr.tr.includes('translator')&&sr.trb.includes('translator'),[sr.tr,sr.trb]);ok('search "caption" -> writer',sr.wr.includes('writer'),sr.wr);ok('search "hashtag" and Bengali "হ্যাশট্যাগ" -> hashtags',sr.hs.includes('hashtags')&&sr.hsb.includes('hashtags'),[sr.hs,sr.hsb]);ok('search "background", "transparent", Bengali "ব্যাকগ্রাউন্ড" -> bgremove',sr.bg.includes('bgremove')&&sr.tp.includes('bgremove')&&sr.bgb.includes('bgremove'),[sr.bg,sr.tp,sr.bgb]);
 // Firebase / favorites / history / sync code paths untouched (compare against accepted Phase 1 baseline)
 const p1=fs.readFileSync(require('path').resolve(__dirname,'../../docs/backup/index.phase1.html'),'utf8'),raw=fs.readFileSync(HTML,'utf8');
 /* the head script only reads the saved theme and language before first paint; it is checked on its own, then left out of the comparison */
 const early=(raw.match(/<script>\/\* before first paint[\s\S]*?<\/script>/)||[''])[0];
 ok('first-paint script only reads tn_t and tn_l',early.length>0&&!/setItem|removeItem/.test(early)&&(early.match(/getItem\('[^']+'\)/g)||[]).join()==="getItem('tn_t'),getItem('tn_l')");
 const now=raw.replace(early,'');
 const grab=(t,re)=>(t.match(re)||[]).join('|');
 for(const [n,re] of [['Firebase config',/const FB_CFG=\{[^}]*\}/],['Firebase version/base',/const FB_VER=[^\n]*/],['auth/firestore imports',/firebase-(app|auth|firestore)\.js/g],['Firestore paths (users/{uid}/...)',/users\/\{uid\}[A-Za-z\/-]*/g],['storage keys tn_f / tn_h / tn_t / tn_l',/localStorage\.(?:get|set)Item\('tn_[a-z]/g]]){const a=grab(p1,re),b=grab(now,re);if(n.startsWith('storage keys')){const A=a.split('|'),B=b.split('|'),cnt=x=>x.reduce((m,k)=>(m[k]=(m[k]||0)+1,m),{}),ca=cnt(A),cb=cnt(B);const lost=Object.keys(ca).filter(k=>(cb[k]||0)<ca[k]),extra=Object.keys(cb).filter(k=>(cb[k]||0)>(ca[k]||0));ok('Phase 1 storage-key accesses all still present (nothing removed)',A.length>0&&lost.length==0,lost);ok('Phase 3 only ADDS tn_f writes (favorites from the handle finder); no other new direct storage keys',extra.every(k=>/setItem\('tn_f/.test(k)),extra)}else ok('unchanged vs Phase 1: '+n,a.length>0&&a===b,[a.slice(0,80),b.slice(0,80)])}
 const fnNames=t=>[...t.matchAll(/(?:async )?function (fb[A-Za-z]*|sync[A-Za-z]*|fav[A-Za-z]*|hist[A-Za-z]*|signIn[A-Za-z]*|signOut[A-Za-z]*|acct[A-Za-z]*)\(/g)].map(m=>m[1]).sort().join(',');
 ok('unchanged vs Phase 1: Firebase/sync/favorites/history/account function set',fnNames(p1)===fnNames(now)&&fnNames(p1).length>20,[fnNames(p1).length,fnNames(now).length]);
 // favorites + history still work in the browser
 const fh=await pg.evaluate(()=>{const o={};for(const k of Object.keys(localStorage))if(/fav|hist/.test(k))o[k]=1;return Object.keys(o)});
 await go('textkit');await pg.waitForTimeout(300);
 ok('visiting a new tool does not corrupt favorites/history storage',await pg.evaluate(()=>{try{for(const k of Object.keys(localStorage))if(/fav|hist/.test(k)&&localStorage[k][0]=='['||localStorage[k][0]=='{')JSON.parse(localStorage[k]);return true}catch(e){return false}}),fh);
 // language switch
 await go('cat-image');await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(400);txt=await pg.evaluate(()=>document.body.innerText);
 ok('Bengali category page shows Bengali tool names',/ছবি|কমপ্রেস|কনভার্টার|QR/.test(txt)&&!/Image Compressor/.test(txt),txt.slice(0,200));
 done(errs);
})().catch(e=>{console.error(e);process.exit(1)});
