// Copy tick and toast, single download per double tap, and the upload card.
const {open,ok,done}=require('./h');
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
(async()=>{const {b,pg,errs,go}=await open({ctx:{viewport:{width:390,height:800}}});
 await go('translator');
 await pg.click('[data-trtab=image]');await pg.waitForTimeout(300);
 const card=await pg.$('.tnup');ok('the image upload is shown as a card',!!card);
 if(card){ok('card lists formats and size',/PNG, JPG, WEBP · up to 8 MB/.test(await card.innerText()),await card.innerText());
  await pg.setInputFiles('#imfile',{name:'shop sign.png',mimeType:'image/png',buffer:PNG});await pg.waitForTimeout(300);
  const t=await card.innerText();ok('selected name and size are shown with a preview',/shop sign\.png · 1 KB/.test(t)&&/Change file/.test(t)&&await pg.$eval('.tnup-th',i=>!i.hidden),t);
  ok('the app still receives the file',await pg.$eval('#imgo',x=>!x.disabled))}
 await go('home');
 const r=await pg.evaluate(async()=>{const btn=document.createElement('button');btn.id='zz';btn.textContent='Copy';btn.onclick=()=>toast('কপি হয়েছে');document.body.appendChild(btn);btn.click();
  const a={tick:btn.classList.contains('tn-ticked'),ok:$('#ts').classList.contains('ok')};toast('কপি করা যায়নি');a.bad=$('#ts').classList.contains('bad');
  await new Promise(x=>setTimeout(x,1500));a.back=!btn.classList.contains('tn-ticked');a.once=[tnOnce('a.png',5),tnOnce('a.png',5),tnOnce('b.png',5)];return a});
 ok('a successful copy ticks the button and the toast',r.tick&&r.ok,r);ok('the tick goes away again',r.back);ok('a failed copy is shown as a failure',r.bad);ok('the same file is not saved twice in a row',r.once.join()==='true,false,true',r.once);
 await b.close();done(errs)})();
