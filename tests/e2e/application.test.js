require('./t4lib')(async({ok,open,dl,common})=>{const t=await open('application'),pg=t.pg;
 ok('five categories',await pg.locator('[data-a="cat"]').count()==5);
 // every template renders its own form and both languages, with only the supplied facts
 const all=await pg.evaluate(()=>Object.entries(T4.application.T).flatMap(([c,o])=>Object.keys(o).map(k=>{const f=o[k][2].fields,v={date:'01/12/2026'};f.forEach(x=>v[x]=/^(start|end|idate)$/.test(x)?'2026-12-05':x=='cv'?'':'F_'+x);
   const bn=T4.application.generate(c,k,v,'bn'),en=T4.application.generate(c,k,v,'en');const min={date:'01/12/2026'};f.forEach(x=>{if(['name','inst','reason','start','end','bank','branch','correction','station','idate','place','item','incident','detail','post','employer','school','klass','period'].includes(x))min[x]=v[x]});
   const m=T4.application.generate(c,k,min,'en')+T4.application.generate(c,k,min,'bn');return{id:c+'/'+k,bad:/undefined|null|NaN/.test(bn+en+m),name:bn.includes('F_name')&&en.includes('F_name'),bnok:/বিষয়:/.test(bn),enok:/Subject:/.test(en)&&!/[\u0980-\u09FF]/.test(en),extra:/Education:|Experience:|Skills:|CV/.test(T4.application.generate(c,k,min,'en'))}})));
 ok('all 22 templates in the brief',all.length==22,all.length);
 for(const [n,f] of [['no undefined values',x=>!x.bad],['name kept in both languages',x=>x.name],['Bengali draft has subject',x=>x.bnok],['English draft has no Bengali',x=>x.enok],['no invented education, experience, skills or CV',x=>!x.extra]])ok(n,all.every(f),all.filter(x=>!f(x)).map(x=>x.id));
 for(const [c,k] of await pg.evaluate(()=>Object.entries(T4.application.T).flatMap(([c,o])=>Object.keys(o).map(k=>[c,k])))){await pg.click(`[data-a="cat"][data-v="${c}"]`);await pg.click(`[data-a="tpl"][data-v="${k}"]`);const n=await pg.locator('.t4main form [data-k]').count();if(n<4)ok('form opens '+c+'/'+k,false,n);await pg.click('[data-a="pick"]')}
 ok('every template form opens',await pg.locator('[data-a="tpl"]').count()>0&&t.errs.length==0);
 await pg.click('[data-a="cat"][data-v="leave"]');await pg.click('[data-a="tpl"][data-v="ill"]');await pg.click('.t4go');
 ok('required validation',await pg.locator('.t4err').count()>=4&&await pg.locator('#t4-out').count()==0);
 const secret='রহিম-SECRET<b>7</b>';await pg.fill('#t4-name',secret);await pg.fill('#t4-inst','ABC Ltd');await pg.fill('#t4-recipient','ম্যানেজার');await pg.fill('#t4-reason','জ্বর');await pg.fill('#t4-start','2026-12-10');await pg.fill('#t4-end','2026-12-09');await pg.click('.t4go');
 ok('end before start rejected',/শুরুর তারিখের আগে/.test(await pg.innerText('.t4main')));
 await pg.fill('#t4-end','2026-12-11');await pg.click('.t4go');let v=await pg.inputValue('#t4-out');
 ok('optional blank allowed; facts and dates unchanged',v.includes(secret)&&v.includes('10/12/2026')&&v.includes('11/12/2026')&&v.includes('ABC Ltd'),v);
 await pg.fill('#t4-out',v+'\nমানুয়াল');await pg.click('[data-a="doc"][data-v="en"]');ok('language change after edit asks first',await pg.locator('[data-a="askyes"]').count()==1&&(await pg.inputValue('#t4-out')).includes('মানুয়াল'));
 await pg.click('[data-a="askno"]');await pg.click('[data-lg="en"]');await pg.waitForTimeout(400);ok('UI language switch keeps the edited document',(await pg.inputValue('#t4-out')).endsWith('মানুয়াল'));
 await pg.click('[data-a="copy"]');await pg.waitForTimeout(200);ok('copy works',(await pg.evaluate(()=>navigator.clipboard.readText())).includes('মানুয়াল'));
 const f=await dl(pg,'[data-a="txt"]');ok('TXT is UTF-8 Bengali',f.name=='application.txt'&&f.buf.toString('utf8').includes('রহিম'));
 await pg.evaluate(()=>window.print=()=>{window.__p=1});await pg.click('[data-a="print"]');await pg.emulateMedia({media:'print'});
 ok('print shows only the document',await pg.evaluate(()=>window.__p==1&&getComputedStyle(document.querySelector('#app')).display=='none'&&getComputedStyle(document.querySelector('#t4print')).display=='block'&&document.querySelector('#t4print').textContent.includes('রহিম')&&!document.querySelector('#t4print b')));await pg.emulateMedia({media:'screen'});
 await pg.click('[data-a="back"]');ok('form values unchanged by output edits',(await pg.inputValue('#t4-reason'))=='জ্বর');
 await pg.click('.t4go');await pg.click('[data-a="reset"]');ok('reset clears',await pg.locator('#t4-out').count()==0&&await pg.locator('#t4print').count()==0);
 await pg.click('[data-a="cat"][data-v="gdc"]');await pg.click('[data-a="tpl"][data-v="nid"]');ok('GD disclaimer on form',/not an official GD/.test(await pg.innerText('.t4main')));
 await common(t,'SECRET')});
