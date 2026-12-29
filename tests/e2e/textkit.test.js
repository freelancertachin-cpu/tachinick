const {open,ok,done}=require('./h');
(async()=>{const {b,pg,errs,go}=await open();
await go('textkit');
ok('route renders heading',await pg.evaluate(()=>document.querySelector('h1').innerText)=='Smart Text Toolkit');
ok('registry says ready',await pg.evaluate(()=>TN_TOOLS.find(t=>t.id=='textkit').availability)=='ready');
// ---- counting rules
const S=await pg.evaluate(()=>{const o={};for(const [k,v] of Object.entries({bn:'আমি বাংলায় গান গাই',conj:'ক্ষ',fam:'👨‍👩‍👧‍👦',flag:'🇧🇩',skin:'👍🏽',ab:'a b',empty:'',mixed:'Hello বাংলা 😀!',zwj:'র‍্য'}))o[k]=TK.stats(v);return o});
ok('empty -> zeros',S.empty.chars==0&&S.empty.words==0&&S.empty.lines==0&&S.empty.bytes==0,S.empty);
ok('bengali words=4',S.bn.words==4,S.bn);
ok('bengali chars (graphemes) = 12, no-space 9',S.bn.chars==12&&S.bn.nosp==9,S.bn);
ok('bengali conjunct ক্ষ counts as 1 char',S.conj.chars==1&&S.conj.cps==3,S.conj);
ok('family emoji = 1 char, 7 code points, 11 UTF-16',S.fam.chars==1&&S.fam.cps==7&&S.fam.units==11,S.fam);
ok('flag emoji = 1 char, 2 cps',S.flag.chars==1&&S.flag.cps==2,S.flag);
ok('skin tone emoji = 1 char',S.skin.chars==1&&S.skin.cps==2,S.skin);
ok('"a b" = 3 chars, 2 w/o spaces, 2 words',S.ab.chars==3&&S.ab.nosp==2&&S.ab.words==2,S.ab);
ok('UTF-8 bytes of "র‍্য" = 12 (ZWJ kept)',S.zwj.bytes==12&&S.zwj.cps==4,S.zwj);
// ---- operations
const O=await pg.evaluate(()=>({
 upper:TK.ops.upper('abc ß'),lower:TK.ops.lower('ABC'),title:TK.ops.title("hello wORLD don't stop-me"),
 sent:TK.ops.sentence('hELLO. hOW are you? i am fine।\nnext line. ok'),
 spaces:TK.ops.spaces('  a   b  \n c    d '),trim:TK.ops.trim('  a  \n  b  '),
 dd:TK.dedupe('a\nb\nA\na\n\n\nc',false,true),ddCs:TK.dedupe('a\nA\na',true,false),
 sort:TK.sort('b10\nb2\nআম\nকলা\na','az'),sortZ:TK.sort('a\nc\nb','za'),
 affix:TK.affix('a\n\nb','-','!'),
 j:TK.breaks('a\nb\n\nc','join'),col:TK.breaks('a\n\n\n\nb','collapse'),nb:TK.breaks('a\n\n b\n','noblank'),dbl:TK.breaks('a\nb','double'),sn:TK.breaks('One. Two! Three?','sentences'),
 clean:TK.ops.clean('  a​b  c  \n\n\n\n d\u0000 '),zw:TK.ops.clean('র‍্য ক‌খ'),
 crlf:TK.ops.trim(' a \r\n b '),crlfSort:TK.sort('b\r\na','az'),
 cnt:TK.count('a.b axb A.B','a.b',false),cntCs:TK.count('a.b axb A.B','a.b',true),rep:TK.replace('a.b axb A.B','a.b','$&',false)}));
ok('uppercase',O.upper=='ABC SS');ok('lowercase',O.lower=='abc');
ok('title case incl. apostrophe',O.title=="Hello World Don't Stop-Me",O.title);
ok('sentence case',O.sent=='Hello. How are you? I am fine।\nNext line. Ok',O.sent);
ok('remove extra spaces',O.spaces=='a b\nc d',O.spaces);ok('trim lines',O.trim=='a\nb');
ok('dedupe case-insens keeps blank lines',O.dd=='a\nb\n\n\nc',O.dd);ok('dedupe case-sensitive',O.ddCs=='a\nA',O.ddCs);
ok('sort numeric + Bengali does not crash',O.sort.split('\n').length==5&&O.sort.indexOf('b2')<O.sort.indexOf('b10'),O.sort);
ok('sort Z-A',O.sortZ=='c\nb\na');ok('prefix/suffix skips blank lines',O.affix=='-a!\n\n-b!',O.affix);
ok('join breaks',O.j=='a b c',O.j);ok('collapse blank lines',O.col=='a\n\nb',O.col);ok('remove blank lines',O.nb=='a\n b',O.nb);ok('double spacing',O.dbl=='a\n\nb');ok('one sentence per line',O.sn=='One.\nTwo!\nThree?',O.sn);
ok('cleaner removes ZWSP/NBSP/control, collapses blanks',O.clean=='ab c\n\nd',JSON.stringify(O.clean));
ok('cleaner KEEPS Bengali ZWJ/ZWNJ',O.zw=='র‍্য ক‌খ',JSON.stringify(O.zw));
ok('CRLF preserved by line tools',O.crlf=='a\r\nb'&&O.crlfSort=='a\r\nb',JSON.stringify([O.crlf,O.crlfSort]));
ok('find/replace is literal (dot not wildcard) and honours case',O.cnt==2&&O.cntCs==1&&O.rep=='$& axb $&',O);
// ---- perf / large paste
const perf=await pg.evaluate(()=>{const big=('শব্দ word 😀 ক্ষ.\n').repeat(20000);const t0=performance.now();const s=TK.stats(big);const t1=performance.now();const huge=('x ').repeat(1200000);const s2=TK.stats(huge);return{n:big.length,ms:Math.round(t1-t0),chars:s.chars,approx:s.approx,hugeApprox:s2.approx,hugeMs:Math.round(performance.now()-t1)}});
ok('large text (360k chars) counted <3s',perf.ms<3000&&perf.chars>0,perf);ok('huge text switches to fast approx path <3s',perf.hugeApprox&&perf.hugeMs<3000,perf);
// ---- UI flow
await pg.fill('#tkt','hello   world\nhello   world\nবাংলা টেক্সট 😀');await pg.waitForTimeout(150);
ok('live counters update',(await pg.innerText('#tkst')).includes('Words'));
await pg.click('[data-op=spaces]');ok('op applied in textarea',(await pg.inputValue('#tkt')).startsWith('hello world\nhello world'));
await pg.click('[data-op=dedupe]');ok('dedupe in UI',(await pg.inputValue('#tkt')).split('\n').length==2);
ok('success message shown',(await pg.innerText('#tkmsg')).includes('removed'));
await pg.click('#tkundo');ok('undo restores',(await pg.inputValue('#tkt')).split('\n').length==3);
await pg.click('[data-op=upper]');await pg.click('#tkreset');ok('reset restores original',(await pg.inputValue('#tkt')).startsWith('hello   world'));
await pg.fill('#tkf','hello');await pg.fill('#tkr','bye');await pg.waitForTimeout(100);ok('live match count',(await pg.innerText('#tkfc')).includes('2'));
await pg.click('[data-op=repl]');ok('replace all',(await pg.inputValue('#tkt')).startsWith('bye'));
await pg.click('#tkcopy');await pg.waitForTimeout(150);ok('copy to clipboard',(await pg.evaluate(()=>navigator.clipboard.readText())).startsWith('bye'));
// language switch keeps text
await pg.evaluate(()=>setLang('bn'));await pg.waitForTimeout(250);ok('bn UI',(await pg.innerText('h1'))=='স্মার্ট টেক্সট টুলকিট');ok('text kept after language switch',(await pg.inputValue('#tkt')).startsWith('bye'));
ok('no English UI leakage in Bengali mode (buttons)',!(/Remove extra spaces|Select all/.test(await pg.innerText('.p2'))));
await pg.evaluate(()=>setLang('en'));await pg.waitForTimeout(250);
// clear with confirm + undo
let dlg=null;pg.once('dialog',d=>{dlg=d.message();d.dismiss()});await pg.click('#tkclear');ok('clear asks confirmation; cancel keeps text',dlg&&(await pg.inputValue('#tkt')).length>0,dlg);
pg.once('dialog',d=>d.accept());await pg.click('#tkclear');ok('clear after confirm',(await pg.inputValue('#tkt'))=='');
await pg.click('#tkundo');ok('undo after clear',(await pg.inputValue('#tkt')).length>0);
// empty state
await pg.fill('#tkt','');await pg.click('[data-op=upper]');ok('empty-input message',(await pg.innerText('#tkmsg')).includes('Enter some text'));
// paste large via UI
await pg.evaluate(()=>{const t=document.querySelector('#tkt');t.value='লেখা '.repeat(100000);t.dispatchEvent(new Event('input'))});await pg.waitForTimeout(600);ok('UI survives 500k-char paste',(await pg.innerText('#tkst')).length>10);
// responsive
for(const w of [320,390,768]){await pg.setViewportSize({width:w,height:800});await pg.waitForTimeout(100);ok('no horizontal overflow at '+w,!(await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth)))}
// every local operation button, one at a time
const sample='  b Line  \nApple pie. Ok\n\n\n\napple pie. ok\nb Line';
for(const op of ['upper','lower','title','sentence','spaces','trim','clean','dedupe','az','za']){await pg.fill('#tkt',sample);const want=await pg.evaluate(([op,s])=>op=='dedupe'?TK.dedupe(s,false,true):op=='az'||op=='za'?TK.sort(s,op):TK.ops[op](s),[op,sample]);await pg.click(`[data-op="${op}"]`);ok('button '+op+' applies its operation',want!==sample&&(await pg.inputValue('#tkt'))==want,await pg.inputValue('#tkt'))}
for(const v of ['join','collapse','noblank','double','sentences']){await pg.fill('#tkt',sample);const want=await pg.evaluate(([v,s])=>TK.breaks(s,v),[v,sample]);await pg.selectOption('#tkbk',v);await pg.click('[data-op="brk"]');ok('line break option '+v,(await pg.inputValue('#tkt'))==want)}
await pg.fill('#tkt','x\ny');await pg.fill('#tkpre','- ');await pg.fill('#tksuf',';');await pg.click('[data-op="affix"]');ok('prefix/suffix button',(await pg.inputValue('#tkt'))=='- x;\n- y;');
await pg.click('#tksel');ok('select all',await pg.evaluate(()=>{const t=document.querySelector('#tkt');return t.selectionStart==0&&t.selectionEnd==t.value.length}));
// privacy: no network
const reqs=[];pg.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('data:'))reqs.push(r.url())});await pg.fill('#tkt','secret text');await pg.click('[data-op=upper]');ok('no network requests while processing',reqs.filter(u=>!/fonts\.g|gstatic|gstatic/.test(u)).length==0,reqs);
await b.close();done(errs)})();
