// Layout/a11y for the 4 Phase 3 routes (+ public view via simulated Firebase): 320/390/768/1366, light/dark, en/bn.
const {open,ok,done}=require('./h');const {contrast,setTheme}=require('./h2');
(async()=>{const s=await open();const {pg,go,errs}=s;
 const MARK={social:'#hdname',visitcard:'#vc-name',linkinbio:'#lb-name',pubpage:'#ed'};for(const route of ['social','visitcard','linkinbio','pubpage']){await go(route);ok(route+': page really rendered (tool marker element present)',(await pg.$$(MARK[route])).length==1);
  for(const lang of ['en','bn']){await pg.evaluate(l=>setLang(l),lang);await pg.waitForTimeout(200);
   for(const th of ['light','dark']){await setTheme(pg,th);
    for(const w of [320,390,768,1366]){await pg.setViewportSize({width:w,height:800});await pg.waitForTimeout(80);
     const o=await pg.evaluate(()=>{const sw=document.documentElement.scrollWidth;const bad=[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1&&!e.closest('[style*="overflow"],.p2-sc,canvas,pre,.mq,svg')}).length;return[sw<=innerWidth,bad]});
     ok(`${route} ${lang} ${th} ${w}px: no horizontal overflow`,o[0]&&o[1]==0,o)}}}
  await setTheme(pg,'light');await pg.evaluate(()=>setLang('en'));await pg.setViewportSize({width:390,height:800});
  const tiny=await pg.evaluate(()=>[...document.querySelectorAll('.p2 button,.p2 a.btn,.p2 input:not([type=hidden]),.p2 select')].filter(e=>e.offsetParent&&(e.getBoundingClientRect().height<30)&&!/checkbox|radio|file/.test(e.type||'')).length);ok(`${route}: interactive controls >= 30px tall at 390px`,tiny==0,tiny);
  await pg.keyboard.press('Tab');await pg.keyboard.press('Tab');await pg.keyboard.press('Tab');const fo=await pg.evaluate(()=>{const e=document.activeElement;if(!e||e==document.body)return null;const c=getComputedStyle(e);return(c.outlineStyle!='none'&&parseFloat(c.outlineWidth)>0)||c.boxShadow!='none'});ok(`${route}: keyboard focus indicator visible`,!!fo,fo)}
 await pg.emulateMedia({reducedMotion:'reduce'});for(const route of ['social','visitcard','linkinbio']){await go(route);ok(`${route}: reduced-motion disables long animations/transitions`,await pg.evaluate(()=>[...document.querySelectorAll('main *')].every(e=>{const c=getComputedStyle(e);return parseFloat(c.animationDuration)<=.011||c.animationName=='none'})&&true))}
 ok('lang attribute follows UI language',await pg.evaluate(()=>{setLang('bn');return document.documentElement.lang=='bn'}));
 done(errs)})();
