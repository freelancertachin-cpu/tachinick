const {open,ok,done}=require('./h');const path=require('path'),fs=require('fs'),cp=require('child_process');
const FX=path.resolve(__dirname,'../fixtures'),OUT=fs.mkdtempSync('/tmp/tn-sz-');
const insp=f=>JSON.parse(cp.execSync(`python3 -I ${path.resolve(__dirname,'../inspect_img.py')} ${f}`).toString());
(async()=>{const {b,pg,errs,go}=await open();const lst=async()=>{if(await pg.isVisible('#cvback'))await pg.click('#cvback')};
await go('sizeguide');
ok('heading',(await pg.innerText('h1'))=='Social Size Guide & Canvas');
ok('registry ready in social category',await pg.evaluate(()=>{const t=TN_TOOLS.find(t=>t.id=='sizeguide');return t.availability=='ready'&&t.category=='social'}));
const data=await pg.evaluate(()=>TN_SIZES.map(e=>({id:e.id,w:e.w,h:e.h,p:e.p,max:e.max,ratio:SZ.ratio(e.w,e.h)})));
ok('data has 6 platforms and >=25 formats',new Set(data.map(d=>d.p)).size==6&&data.length>=25,data.length);
ok('ratio labels',data.find(d=>d.id=='yt-thumb').ratio=='16:9'&&data.find(d=>d.id=='ig-story').ratio=='9:16'&&data.find(d=>d.id=='ig-landscape').ratio=='1.91:1'&&data.find(d=>d.id=='li-cover').ratio=='4:1'&&data.find(d=>d.id=='ig-portrait').ratio=='4:5');
ok('every card shows W × H and Create canvas',(await pg.locator('[data-mk]').count())==data.length);
ok('max file size shown separately and labelled',/Platform max file size: 2 MB/.test(await pg.innerText('#szl')));
// search
await pg.fill('#szq','story');ok('search "story"',await pg.locator('[data-mk]').count()==1);
await pg.fill('#szq','1080x1920');ok('search by dimensions 1080x1920',await pg.locator('[data-mk]').count()==4,await pg.locator('[data-mk]').count());
await pg.fill('#szq','1080 × 1920');ok('search tolerates × and spaces',await pg.locator('[data-mk]').count()==4);
await pg.fill('#szq','9:16');ok('search by ratio',await pg.locator('[data-mk]').count()>=4);
await pg.fill('#szq','thumbnail youtube');ok('multi-word search',await pg.locator('[data-mk]').count()==1);
await pg.fill('#szq','pinterest');const nf=await pg.innerText('#szl');ok('unknown format: no silent preset, helpful message',/No format found/.test(nf)&&await pg.locator('[data-mk]').count()==0);
await pg.fill('#szq','');await pg.click('[data-pf=youtube]');ok('platform filter',await pg.locator('[data-mk]').count()==4);await pg.click('[data-pf=all]');
// custom size validation
for(const [w,h,re,l] of [['','','whole numbers','empty'],['0','100','between','zero'],['5000','100','between','too wide'],['12.5','100','whole numbers','decimal']]){await pg.fill('#szw',w);await pg.fill('#szh',h);await pg.click('#szcust');ok('custom size rejects '+l,re&&new RegExp(re).test(await pg.innerText('#szce')),await pg.innerText('#szce'))}
// EVERY format: canvas dims + export dims (PNG) verified with PIL
let bad=[];
for(const d of data){await lst();await pg.click(`[data-mk=${d.id}]`);const dim=await pg.evaluate(()=>{const c=document.querySelector('#cv2');return[c.width,c.height]});
 const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#cvex')]);const p=path.join(OUT,d.id+'.png');await dl.saveAs(p);const i=insp(p);
 if(!(dim[0]==d.w&&dim[1]==d.h&&i.format=='PNG'&&i.size[0]==d.w&&i.size[1]==d.h&&dl.suggestedFilename()==`${d.id}-${d.w}x${d.h}.png`))bad.push([d.id,dim,i.size,dl.suggestedFilename()])}
ok('all '+data.length+' formats: canvas AND exported PNG match exact dimensions',bad.length==0,bad);
// JPG export of a few
for(const id of ['yt-thumb','ig-story','x-header']){await lst();await pg.click(`[data-mk=${id}]`);await pg.selectOption('#cvfm','jpg');const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#cvex')]);const p=path.join(OUT,id+'.jpg');await dl.saveAs(p);const i=insp(p),e=data.find(x=>x.id==id);ok('JPG export '+id+' exact size',i.format=='JPEG'&&i.size[0]==e.w&&i.size[1]==e.h,i)}
// custom export
await lst();await pg.fill('#szw','500');await pg.fill('#szh','300');await pg.click('#szcust');{const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#cvex')]);const p=path.join(OUT,'cust.png');await dl.saveAs(p);const i=insp(p);ok('custom 500x300 export',i.size[0]==500&&i.size[1]==300&&dl.suggestedFilename()=='custom-500x300.png',i)}
// layers: text (Bengali), drag, image, delete, bg none
await lst();await pg.click('[data-mk=ig-square]');
await pg.click('#cvat');ok('text layer added & selected',await pg.isVisible('#lytx'));
await pg.fill('#lytx','বাংলা লেখা 😀\nline two');await pg.waitForTimeout(100);
const snap=()=>pg.evaluate(()=>{const c=document.querySelector('#cv2'),x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>240&&d[i+1]>240&&d[i+2]>240)n++;return n});
ok('Bengali white text pixels are drawn on canvas',(await snap())>500,await snap());
const cen=()=>pg.evaluate(()=>{const c=document.querySelector('#cv2'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let sx=0,sy=0,n=0;for(let i=0;i<d.length;i+=4)if(d[i]>240&&d[i+1]>240&&d[i+2]>240){const p=i/4;sx+=p%c.width;sy+=Math.floor(p/c.width);n++}return n?[sx/n/c.width,sy/n/c.height]:null});
const c0=await cen();ok('text starts centred',c0&&Math.abs(c0[0]-.5)<.05&&Math.abs(c0[1]-.5)<.05,c0);
// drag with mouse by +25% x
const r=await pg.locator('#cv2').boundingBox();await pg.mouse.move(r.x+r.width*.5,r.y+r.height*.5);await pg.mouse.down();await pg.mouse.move(r.x+r.width*.75,r.y+r.height*.5,{steps:6});await pg.mouse.up();
const c1=await cen();ok('dragging moves the layer right ~25%',c1&&c1[0]-c0[0]>.18&&c1[0]-c0[0]<.32,[c0,c1]);
// keyboard nudge
await pg.focus('#cvw');await pg.keyboard.press('ArrowLeft');await pg.keyboard.press('Shift+ArrowLeft');const c2=await cen();ok('arrow keys nudge (1% + 5%)',c1[0]-c2[0]>.04&&c1[0]-c2[0]<.09,[c1,c2]);
await pg.click('#lyctr');const c3=await cen();ok('Center button recentres',Math.abs(c3[0]-.5)<.05);
// size slider changes pixel count
const n1=await snap();await pg.fill('#lysz','40');await pg.dispatchEvent('#lysz','input');ok('size slider shrinks text',(await snap())<n1);
// image layer
await pg.setInputFiles('#cvif',path.join(FX,'opaque.png'));await pg.waitForSelector('#lysc',{timeout:8000});ok('image layer added',await pg.locator('[data-ly]').count()==2);
await pg.fill('#lysc','100');await pg.dispatchEvent('#lysc','input');
await pg.setInputFiles('#cvif',path.join(FX,'doc.pdf'));await pg.waitForTimeout(500);ok('unsupported image rejected with message',/not supported/i.test(await pg.innerText('#cvmsg')));
// export with layers: still exact size
{const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#cvex')]);const p=path.join(OUT,'layers.png');await dl.saveAs(p);const i=insp(p);ok('export with text+image layers exact 1080x1080',i.size[0]==1080&&i.size[1]==1080,i)}
// delete layer
await pg.click('#lydel');ok('delete layer',await pg.locator('[data-ly]').count()==1);
// transparent background
await pg.selectOption('#cvbt','none');{const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#cvex')]);const p=path.join(OUT,'tr.png');await dl.saveAs(p);const i=insp(p);ok('transparent bg PNG has alpha=0 corner',i.px.tl[3]==0,i.px)}
await pg.selectOption('#cvfm','jpg');ok('JPG+transparent shows warning',/white/i.test(await pg.innerText('.p2')));
{const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#cvex')]);const p=path.join(OUT,'trj.jpg');await dl.saveAs(p);const i=insp(p);ok('JPG of transparent bg is white',i.px.tl[0]>245&&i.px.tl[1]>245,i.px)}
// guides
await lst();await pg.click('[data-mk=ig-story]');ok('safe-area guide overlay present for Story',(await pg.locator('#cvg div').count())==1);await pg.uncheck('#cvgd');ok('guide toggles off',(await pg.locator('#cvg div').count())==0);
await lst();await pg.click('[data-mk=yt-banner]');ok('YouTube banner safe rect guide',(await pg.locator('#cvg div').count())==1);
await lst();await pg.click('[data-mk=ig-profile]');ok('profile circle guide',await pg.evaluate(()=>document.querySelector('#cvg div').style.borderRadius=='50%'));
await lst();await pg.click('[data-mk=tt-video]');ok('no guide overlay where no sourced safe zone',(await pg.locator('#cvg div').count())==0&&!(await pg.isVisible('#cvgd')));
// language switch keeps canvas state
await pg.click('#cvat');await pg.fill('#lytx','keep me');await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(300);
ok('bn UI in canvas view, layer kept',/ক্যানভাস/.test(await pg.innerText('.p2'))&&(await pg.inputValue('#lytx'))=='keep me');
ok('no English UI leak in Bengali canvas view',!/Delete layer|Background|Layers|Export|Bring forward|Center|Colour|Align|Bold/.test(await pg.innerText('.p2')),(await pg.innerText('.p2')).slice(0,400));
await pg.evaluate(()=>setLang('en'));await pg.waitForTimeout(200);
// responsive
for(const w of [320,360,390,768,1024,1366]){await pg.setViewportSize({width:w,height:800});await pg.waitForTimeout(150);ok('canvas view no overflow at '+w,!(await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));await lst();ok('list view no overflow at '+w,!(await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));await pg.click('[data-mk=yt-banner]')}
await b.close();done(errs)})();
