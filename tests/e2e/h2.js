// Extra helpers for the four demo/API tools' tests.
const {open}=require('./h');
const ORIGIN='https://tn.test';
const ROUTES={translator:'/api/ai/translate',writer:'/api/ai/write',hashtags:'/api/ai/hashtags',bgremove:'/api/image/remove-background',application:'/api/ai/application'};
/* session with feature config forced (wins over feature-config.js) and routed fake backend; counts non-file network requests */
async function session(feature,mode,routes,viewport){
 const s=await open(viewport?{ctx:{viewport}}:{});const pg=s.pg;s.net=[];
 pg.on('request',r=>{if(!/^(file|data|blob):/.test(r.url())&&!/fonts\.(googleapis|gstatic)\.com/.test(r.url()))s.net.push(r.method()+' '+r.url())});
 const cfg={settings:{statusEndpoint:ORIGIN+'/api/status',statusTtlMs:0},features:{[feature]:{mode,endpoint:ORIGIN+ROUTES[feature],timeoutMs:1500}}};
 await pg.addInitScript(c=>{Object.defineProperty(window,'TN_FEATURE_CONFIG',{get:()=>c,set:()=>{},configurable:true})},cfg);
 await s.ctx.route(ORIGIN+'/**',async r=>{const u=new URL(r.request().url());s.net.push('ROUTED '+r.request().method()+' '+u.pathname);const h=(routes||{})[u.pathname];if(!h)return r.fulfill({status:404,body:'{}'});return h(r)});
 await pg.reload();await pg.waitForTimeout(400);
 /* signed-in user: the live path needs a Firebase ID token; tests inject a fixed one through the documented TN_API.auth hook */
 await pg.evaluate(()=>{TN_API.auth.token=async()=>'test-token'});return s}
const J=(status,obj,h)=>r=>r.fulfill({status,contentType:'application/json',headers:Object.assign({'Access-Control-Expose-Headers':'Retry-After'},h||{}),body:JSON.stringify(obj)});
/* WCAG contrast ratio of an element's text colour against its effective (first non-transparent ancestor) background */
async function contrast(pg,sel){return pg.evaluate(sel=>{const el=document.querySelector(sel);if(!el)return null;const P=c=>{const m=c.match(/[\d.]+/g).map(Number);return{r:m[0],g:m[1],b:m[2],a:m[3]===undefined?1:m[3]}};
 const L=({r,g,b})=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
 let bg={r:255,g:255,b:255,a:1},n=el;const stack=[];while(n){const c=P(getComputedStyle(n).backgroundColor);if(c.a>0){stack.push(c);if(c.a>=1)break}n=n.parentElement}
 for(const c of stack.reverse()){bg={r:c.r*c.a+bg.r*(1-c.a),g:c.g*c.a+bg.g*(1-c.a),b:c.b*c.a+bg.b*(1-c.a),a:1}}
 const fg=P(getComputedStyle(el).color);const l1=L(fg),l2=L(bg);return(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)},sel)}
const setTheme=(pg,t)=>pg.evaluate(t=>{document.documentElement.setAttribute('data-theme',t)},t);
module.exports={session,J,contrast,setTheme,ORIGIN};
