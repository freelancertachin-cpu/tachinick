// JS MODEL of firestore.rules.proposed, used by the fake-Firestore tests. It is a hand-written mirror, NOT the real rules engine.
// A server timestamp is represented as the sentinel string 'TS' (see h3.js). In the model, `createdAt === 'TS'` stands for the rules' `createdAt == request.time`;
// the model cannot tell a real server timestamp from a client that literally sends the string 'TS' - only the Firebase Emulator can.
// Passing tests against this model show the client behaves correctly IF the real rules behave like the model; they do not prove the real rules.
const RES=['admin','api','settings','login','studio','u','help','about','privacy','terms','developer','projects'];
const slugOk=s=>/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(s)&&!/--/.test(s)&&!RES.includes(s);
const hasOnly=(o,k)=>Object.keys(o).every(x=>k.includes(x));
const linkOk=l=>l&&typeof l=='object'&&!Array.isArray(l)&&hasOnly(l,['t','u'])&&typeof l.t=='string'&&l.t.length>=1&&l.t.length<=40&&typeof l.u=='string'&&l.u.length<=2048&&/^https:\/\/[^\/@?#\s]+[.][^\/@?#\s]+([\/?#]\S*)?$/.test(l.u);
const validPage=(d,slug)=>d&&typeof d=='object'&&!Array.isArray(d)&&hasOnly(d,['v','slug','name','bio','avatar','theme','links','publishedAt'])&&['v','slug','name','bio','avatar','theme','links','publishedAt'].every(k=>k in d)&&d.v===1&&d.slug===slug&&typeof d.name=='string'&&d.name.length>=1&&d.name.length<=160&&typeof d.bio=='string'&&d.bio.length<=640&&typeof d.avatar=='string'&&d.avatar.length<=60000&&(d.avatar==''||/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(d.avatar))&&['blue','light','dark','soft'].includes(d.theme)&&d.publishedAt==='TS'&&Array.isArray(d.links)&&d.links.length<=12&&d.links.every(linkOk);
/* op: {k:'get'|'set'|'del',path,data}; pre/post = Map path->data; returns true if allowed */
function allow(uid,op,pre,post){const p=op.path.split('/');
 if(p[0]=='users'&&p.length>=3)return !!uid&&uid===p[1];
 if(p[0]=='slugs'&&p.length==2){const s=p[1],ex=pre.get(op.path);if(op.k=='get')return false;if(op.k=='set')return !!uid&&!ex&&slugOk(s)&&!!op.data&&typeof op.data=='object'&&!Array.isArray(op.data)&&hasOnly(op.data,['uid','createdAt'])&&['uid','createdAt'].every(k=>k in op.data)&&op.data.uid===uid&&op.data.createdAt==='TS';if(op.k=='del')return !!uid&&!!ex&&ex.uid===uid&&!post.has('publicPages/'+s);return false}
 if(p[0]=='publicPages'&&p.length==2){const s=p[1];if(op.k=='get')return true;if(op.k=='set'){const o=post.get('slugs/'+s);return !!uid&&slugOk(s)&&!!o&&o.uid===uid&&validPage(op.data,s)}if(op.k=='del'){const o=pre.get('slugs/'+s);return !!uid&&!!o&&o.uid===uid}return false}
 return false}
module.exports={allow,slugOk,validPage,linkOk};
