// Manifest and icon references, repeated-text cache and the single retry. The AI reply is mocked.
const fs=require('fs'),path=require('path');
const {session,J}=require('./h2');
let bad=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)bad++};
(async()=>{
 const pub=path.join(__dirname,'../../public'),html=fs.readFileSync(pub+'/index.html','utf8'),man=JSON.parse(fs.readFileSync(pub+'/manifest.webmanifest'));
 const refs=[...html.slice(0,4000).matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*href="([^"?]+)/g)].map(m=>m[1]).concat(man.icons.map(i=>i.src.split('?')[0]));
 ok('every icon and manifest reference exists',refs.length>=7&&refs.every(r=>fs.existsSync(pub+r)));
 for(const i of man.icons){const b=fs.readFileSync(pub+i.src.split('?')[0]);ok('icon size '+i.src,b.readUInt32BE(16)+'x'+b.readUInt32BE(20)===i.sizes)}
 let n=0;const s=await session('translator','api',{'/api/ai/translate':r=>{n++;return n==1?r.abort('failed'):J(200,{ok:true,data:{text:'R'+n}})(r)}},{width:390,height:800});
 const {pg}=s,w=ms=>pg.waitForTimeout(ms),out=()=>pg.inputValue('#tro');await s.go('translator');
 await pg.fill('#tri','ami jabo');await w(3500);ok('a dropped connection is retried once, quietly',n==2&&(await out())==='R2');
 await pg.fill('#tri','tumi jabe');await w(1600);await pg.fill('#tri','ami jabo');await w(1600);ok('same text again uses the cache',n==3&&(await out())==='R2');
 await s.b.close();console.log(bad?'FAILED '+bad:'ALL PASSED');process.exit(bad?1:0)})();
