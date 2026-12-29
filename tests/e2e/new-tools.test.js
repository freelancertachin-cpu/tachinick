// Checklist, colour palette, font pairing and backup: all local.
require('./t4lib')(async({ok,open,dl,common})=>{const fs=require('fs');
 for(const lang of ['bn','en']){const t=await open('checklist',{lang}),pg=t.pg;
  await pg.check('[data-k="photo"]');await pg.check('[data-k="bio"]');ok(lang+' checklist: score counts ticks',/2\/10/.test(await pg.innerText('.t4main [role="status"]')));
  await pg.click('[data-a="p"][data-v="youtube"]');ok(lang+' checklist: platforms are separate',/0\/10/.test(await pg.innerText('.t4main [role="status"]')));
  await pg.click('[data-a="p"][data-v="facebook"]');await pg.reload();await pg.waitForSelector('[data-k="photo"]');ok(lang+' checklist: saved across reload',await pg.isChecked('[data-k="photo"]'));
  await pg.click('[data-a="rs"]');ok(lang+' checklist: reset',/0\/10/.test(await pg.innerText('.t4main [role="status"]')));await common(t,'no-secret-here');await t.ctx.close()}
 {const t=await open('palette'),pg=t.pg;ok('palette: groups shown',await pg.locator('#t4pal .t4sw').count()==4);
  await pg.fill('#t4-hex','#ff0000');ok('palette: hex updates the colours and picker',(await pg.inputValue('#t4-pc'))=='#ff0000'&&/#00FFFF/.test(await pg.innerText('#t4pal')));
  await pg.fill('#t4-hex','zzz');ok('palette: invalid hex shows a message',/HEX/.test(await pg.innerText('.t4msg.bad')));
  const g=await pg.evaluate(()=>[T4.palette.best('#FFFFFF'),T4.palette.best('#000000')]);ok('palette: contrast maths',g[0][0]=='#000000'&&Math.round(g[0][1])==21&&g[1][0]=='#FFFFFF',g);
  await pg.click('#t4pal button');ok('palette: swatch copies its hex',/^#[0-9A-F]{6}$/.test(await pg.evaluate(()=>navigator.clipboard.readText())));
  await pg.click('[data-a="css"]');await pg.waitForTimeout(150);ok('palette: CSS export',/--brand-600: #/.test(await pg.evaluate(()=>navigator.clipboard.readText())));await common(t,'no-secret-here');await t.ctx.close()}
 {const t=await open('fonts'),pg=t.pg;ok('fonts: six pairs',await pg.locator('.t4pair').count()==6);
  await pg.fill('#t4-h','নতুন <b>শিরোনাম</b>');ok('fonts: preview updates as text, not HTML',(await pg.innerText('.ph >> nth=0')).includes('<b>'));
  await pg.click('[data-a="css"] >> nth=1');await pg.waitForTimeout(150);const c=await pg.evaluate(()=>navigator.clipboard.readText());ok('fonts: CSS copy has import and both families',/@import/.test(c)&&/Baloo Da 2/.test(c)&&/Hind Siliguri/.test(c),c);
  ok('fonts: typed text is not sent',!t.req.join().includes('শিরোনাম</b>'));ok('no page errors',t.errs.length==0,t.errs);await t.ctx.close()}
 {const t=await open('backup'),pg=t.pg;await pg.evaluate(()=>{localStorage.tn_f=JSON.stringify(['qr']);localStorage.tn_check=JSON.stringify({facebook:['photo']})});
  const f=await dl(pg,'[data-a="ex"]');const j=JSON.parse(f.buf.toString());ok('backup: file holds saved data only',f.name=='tachinick-backup.json'&&j.app=='TachiNick'&&j.data.tn_f[0]=='qr'&&!('tn_l' in j.data),j);
  const up=(name,str)=>pg.setInputFiles('#t4-imp',{name,mimeType:'application/json',buffer:Buffer.from(str)});
  for(const [n,s] of [['not json','hello'],['other app','{"app":"x","v":1,"data":{}}'],['bad list','{"app":"TachiNick","v":1,"data":{"tn_f":[1]}}']]){await up('a.json',s);await pg.waitForTimeout(150);ok('backup: rejects '+n,/not a valid|সঠিক/.test(await pg.innerText('.t4msg'))&&!(await pg.$('[data-a="yes"]')))}
  await pg.evaluate(()=>localStorage.clear());await up('b.json',f.buf.toString());await pg.click('[data-a="no"]');ok('backup: cancel restores nothing',await pg.evaluate(()=>localStorage.getItem('tn_f'))===null);
  await up('c.json',f.buf.toString());await pg.click('[data-a="yes"]');ok('backup: restore round trip',await pg.evaluate(()=>localStorage.getItem('tn_f')=='["qr"]'&&JSON.parse(localStorage.getItem('tn_check')).facebook[0]=='photo'));
  ok('no page errors',t.errs.length==0,t.errs);await t.ctx.close()}
});
