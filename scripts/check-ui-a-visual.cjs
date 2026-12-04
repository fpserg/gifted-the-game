#!/usr/bin/env node
// UI-A (#94, UI-01): visual contract of the design system and the portrait-first frame, in real headless Chrome,
// RU and EN. Read-only for the repository; not in CI (long browser run). Additive to the P1 matrix
// (scripts/check-ui-matrix-browser.cjs, unchanged): it measures what the P1 matrix does not (M11/M12 included).
//
// Viewports: 390×844, 375×667, 360×740, 320×568, 430×932 portrait; 844×390, 667×375 landscape; tablet 768×1024,
// 1024×768; wide 1440×900. Screens: library (locations tab), match at start, match after four automatic turns with a
// card selected (seeded Math.random, harness only), for phones the same match after a rotation and back, and the
// First Battle tutorial match.
// Checks (a row per language × viewport × screen × check):
//   A-NOSCROLL  match: the document scrolls neither vertically nor horizontally.
//   A-HIT       every visible control (button, [role=button], lane, location) ≥ 44×44 CSS px; outside a horizontal
//               scroller it is also entirely on screen and the element hit at its centre is the control.
//   A-TEXT      M11: every visible on-screen text is at least 13 px AS RENDERED: font size × the scale of every
//               transform above it (a text shrunk by transform:scale fails, not only a small font-size).
//   A-INK       M12: every visible on-screen text really shows: pixels captured with the text and with only that
//               text made transparent must differ; the contrast of those pixels against what is behind them (90th
//               percentile, WCAG formula) must be ≥ 4.5 (≥ 3 for large text: ≥ 24 px, or ≥ 18.66 px bold).
//               Captured on a frozen page (page scripts off, CSS animations at rate 0, transitions off).
//   A-OVERLAP   text stays inside the painted box it belongs to (nearest ancestor with a background, border or
//               shadow) and does not run under another control.
//   A-LIBHEAD   library: header and close button on screen, close button hit at its centre, tabs ≥ 44×44.
// Exit: 0 all rows pass; 1 a row fails or the run is incomplete; 2 NOT RUN (no working browser).
// Options: --root=<dir> (default the repository), --out=<dir> (screenshots and JSON), --only=<lang>:<w>x<h>[,…]
// (DIAGNOSTIC ONLY, exit 3 on success), --inject-css=<css> (controls), --controls (positive and negative
// controls, each in its own run), --font (static font checks, no browser), --pwa (service-worker upgrade from the
// previous build, offline shell and offline font; --pwa-old=<git ref>, default the merge base on main).
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),crypto=require('crypto'),zlib=require('zlib'),
 {spawn,spawnSync,execFileSync}=require('child_process');
const ROOT0=path.resolve(__dirname,'..');
const args=process.argv.slice(2),arg=(n,d=null)=>{const a=args.find(x=>x.startsWith(`--${n}=`));return a?a.slice(n.length+3):d;},flag=n=>args.includes('--'+n);
const ROOT=path.resolve(arg('root',ROOT0));
const CHROME=process.env.CHROME_BIN||['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].find(f=>fs.existsSync(f))||'google-chrome';
const PHONES=[[390,844],[375,667],[360,740],[320,568],[430,932],[844,390],[667,375]],TABLET=[[768,1024],[1024,768],[1440,900]];
const LANGS=['ru','en'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');

// ---------- static font checks (--font) ----------
const FONT_DIR='assets/fonts/russo-one',FONT_FILE=FONT_DIR+'/RussoOne-Regular.ttf';
const FONT_PINS={'RussoOne-Regular.ttf':'bc0abcc660bd8b7ad3000ecb2898a27c58a29a50f7ec81652fa12e75148d09df','OFL.txt':'3ac1301549523d9861fedca12871f24e575fbd26d520632fc00ba849b471d275',
 'FONTLOG.txt':'9e60016bc61e7679a47f7341664c59e43039bc58c9bf402a867c601e8659bcb9','METADATA.pb':'5a78f574cb664eae7b85a87402a2d73739a89ce383eb21dc8512444e3fb51a57'};
function ttfCmap(buf){const n=buf.readUInt16BE(4);let cmap=null;for(let i=0;i<n;i++){const o=12+16*i;if(buf.toString('latin1',o,o+4)==='cmap')cmap=buf.readUInt32BE(o+8);}
 if(cmap===null)throw Error('no cmap table');const nt=buf.readUInt16BE(cmap+2),cps=new Set();
 for(let i=0;i<nt;i++){const pid=buf.readUInt16BE(cmap+4+8*i),eid=buf.readUInt16BE(cmap+6+8*i),off=cmap+buf.readUInt32BE(cmap+8+8*i);const fmt=buf.readUInt16BE(off);
  if(pid===3&&(eid===1||eid===10)&&fmt===4){const segX2=buf.readUInt16BE(off+6),ends=off+14,starts=ends+segX2+2,deltas=starts+segX2,ranges=deltas+segX2;
   for(let s=0;s<segX2/2;s++){const end=buf.readUInt16BE(ends+2*s),start=buf.readUInt16BE(starts+2*s),delta=buf.readInt16BE(deltas+2*s),ro=buf.readUInt16BE(ranges+2*s);
    for(let c=start;c<=end&&c!==0xffff;c++){let g;if(!ro)g=(c+delta)&0xffff;else{const gi=ranges+2*s+ro+2*(c-start);g=buf.readUInt16BE(gi);if(g)g=(g+delta)&0xffff;}if(g)cps.add(c);}}}}
 return cps;}
function fontChecks(root){
 const rows=[],ok=(c,m)=>rows.push({ok:!!c,m});
 for(const [f,h] of Object.entries(FONT_PINS)){const p=path.join(root,FONT_DIR,f);ok(fs.existsSync(p)&&sha(fs.readFileSync(p))===h,`${f}: SHA-256 ${h.slice(0,12)}… (unmodified upstream file)`);}
 const ofl=fs.existsSync(path.join(root,FONT_DIR,'OFL.txt'))?fs.readFileSync(path.join(root,FONT_DIR,'OFL.txt'),'utf8'):'';
 ok(/SIL OPEN FONT LICENSE Version 1\.1/.test(ofl)&&/Jovanny Lemonad/.test(ofl)&&/Reserved Font Name "Russo"/.test(ofl),'OFL.txt: SIL OFL 1.1 text with the copyright notice and the Reserved Font Name');
 ok(fs.existsSync(path.join(root,FONT_DIR,'README.md')),'README.md: source, licence and pins recorded');
 const cps=ttfCmap(fs.readFileSync(path.join(root,FONT_FILE)));
 const need=s=>[...new Set([...s])].filter(ch=>ch.trim()&&!cps.has(ch.codePointAt(0)));
 const ru='АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя',en='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
 ok(!need(ru).length,'Cyrillic: А–я, Ё, ё all present'+(need(ru).length?' — missing '+need(ru).join(''):''));
 ok(!need(en).length,'Latin and digits all present'+(need(en).length?' — missing '+need(en).join(''):''));
 // every character of the RU and EN interface strings (punctuation included) must be in the font or be a known
 // fallback character (the stack falls back to the functional face glyph by glyph)
 const strings=fs.readFileSync(path.join(root,'locales/en.js'),'utf8')+fs.readFileSync(path.join(root,'game.js'),'utf8').replace(/[^Ѐ-ӿ«»—–…№]/g,'');
 const miss=need(strings.replace(/[\u{1F000}-\u{1FFFF}☀-➿️‍←-⇿⌀-⏿⬀-⯿■-◿]/gu,''));
 ok(miss.every(ch=>'−'.includes(ch)||ch.codePointAt(0)>0x2000),'interface text characters covered (fallback only for symbols outside letters and digits)'+(miss.length?': fallback for '+JSON.stringify(miss.join('')):''));
 const css=fs.readFileSync(path.join(root,'styles.css'),'utf8'),sw=fs.readFileSync(path.join(root,'service-worker.js'),'utf8');
 const face=css.match(/@font-face\{font-family:"Russo One";src:url\("([^"]+)"\) format\("truetype"\);[^}]*font-display:swap\}/);
 ok(face&&face[1].startsWith(FONT_FILE+'?v='),'@font-face: local versioned URL, truetype, font-display:swap');
 ok(face&&sw.includes(`'./${face[1]}'`),'service worker precaches exactly that font URL');
 ok(!/fonts\.googleapis|fonts\.gstatic|@import/.test(css+fs.readFileSync(path.join(root,'index.html'),'utf8')),'no Google Fonts or other network font');
 ok(/--gg-font-display:"Russo One",[^;]*sans-serif;/.test(css)&&/--gg-font-ui:system-ui[^;]*sans-serif;/.test(css),'display stack falls back to the functional face; functional face is system-ui');
 return rows;}
if(flag('font')){const rows=fontChecks(ROOT);for(const r of rows)console.log((r.ok?'PASS ':'FAIL ')+r.m);const bad=rows.filter(r=>!r.ok).length;
 console.log(bad?`FAIL: ${bad} of ${rows.length} font checks`:`PASS: font checks ${rows.length}/${rows.length}`);process.exit(bad?1:0);}

// ---------- browser (own process group, bounded) ----------
class NotRun extends Error{}
function launch(ud){return new Promise(resolve=>{let child;
 try{child=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  `--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe'],detached:true});}catch(e){return resolve({error:e.message});}
 const kill=()=>{try{process.kill(-child.pid,'SIGKILL');}catch{}};let dead=null,buf='',id=0;const pend=new Map();
 const failAll=w=>{dead=w;for(const [,p] of pend)p.rej(new NotRun(w));pend.clear();};
 child.on('error',e=>failAll('cannot start the browser: '+e.message));child.on('exit',c=>failAll('the browser exited ('+c+')'));child.stdio[2].on('data',()=>{});
 child.stdio[4].on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){let m={};try{m=JSON.parse(buf.slice(0,i));}catch{}buf=buf.slice(i+1);
  if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}}});
 for(const s of [child.stdio[3],child.stdio[4]])s.on('error',e=>failAll('DevTools pipe: '+e.message));
 const send=(method,params={},sessionId,ms=20000)=>new Promise((res,rej)=>{if(dead)return rej(new NotRun(dead));const i=++id;
  const t=setTimeout(()=>{pend.delete(i);rej(Error(`no answer to ${method} within ${ms} ms`));},ms);pend.set(i,{res:v=>{clearTimeout(t);res(v);},rej:e=>{clearTimeout(t);rej(e);}});
  child.stdio[3].write(JSON.stringify({id:i,method,params,...(sessionId?{sessionId}:{})})+'\0');});
 setImmediate(()=>resolve({send,kill}));});}
function serve(rootOf){const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json','.ttf':'font/ttf','.txt':'text/plain'};
 const log=[];const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://x');let p=decodeURIComponent(u.pathname);if(p.endsWith('/'))p+='index.html';log.push(p+u.search);
  const root=rootOf();if(!root){req.socket.destroy();return;}const f=path.join(root,p);
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
 return new Promise(r=>server.listen(0,'127.0.0.1',()=>r({server,log,port:server.address().port})));}
function pngPixels(b64){const d=Buffer.from(b64,'base64');let i=8,w=0,h=0,ct=0;const id=[];
 while(i<d.length){const n=d.readUInt32BE(i),t=d.toString('latin1',i+4,i+8);if(t==='IHDR'){w=d.readUInt32BE(i+8);h=d.readUInt32BE(i+12);ct=d[i+17];}else if(t==='IDAT')id.push(d.subarray(i+8,i+8+n));i+=12+n;}
 const bpp=ct===6?4:3,raw=zlib.inflateSync(Buffer.concat(id)),st=w*bpp,px=Buffer.alloc(st*h);
 for(let y=0;y<h;y++){const f=raw[y*(st+1)],r=y*(st+1)+1,o=y*st;for(let x=0;x<st;x++){const a=x>=bpp?px[o+x-bpp]:0,b=y?px[o-st+x]:0,c=x>=bpp&&y?px[o-st+x-bpp]:0,v=raw[r+x];
  px[o+x]=(f===0?v:f===1?v+a:f===2?v+b:f===3?v+((a+b)>>1):(()=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return v+(pa<=pb&&pa<=pc?a:pb<=pc?b:c);})())&255;}}
 return {w,h,bpp,px};}
const lum=(r,g,b)=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b);};
const contrast=(a,b)=>{const x=lum(...a),y=lum(...b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};

// in-page measurement: controls, texts (rendered size, box containment, controls running over them), scroll
const MEASURE=String.raw`(()=>{const W=innerWidth,H=innerHeight,de=document.scrollingElement||document.documentElement;
 const shown=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0;};
 const vis=e=>{for(let a=e;a&&a!==document.documentElement;a=a.parentElement)if(!shown(a))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
 const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\s+/).join('.'):''));
 const hscroll=e=>{for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const s=getComputedStyle(a);if(/auto|scroll/.test(s.overflowX)&&a.scrollWidth>a.clientWidth+1)return a;}return null;};
 // any scroll box (a control scrolled out of it is reached by scrolling; its size still counts)
 const scroller=e=>{for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const s=getComputedStyle(a);if((/auto|scroll/.test(s.overflowX)&&a.scrollWidth>a.clientWidth+1)||(/auto|scroll/.test(s.overflowY)&&a.scrollHeight>a.clientHeight+1))return a;}return null;};
 const paints=e=>{const s=getComputedStyle(e);return (s.backgroundImage!=='none')||!/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor)||parseFloat(s.borderTopWidth)>0&&!/rgba\(0, 0, 0, 0\)/.test(s.borderTopColor)||s.boxShadow!=='none';};
 const scaleOf=e=>{let k=1;for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const t=getComputedStyle(a).transform;if(t&&t!=='none'){const m=new DOMMatrixReadOnly(t);k*=Math.sqrt(Math.abs(m.a*m.d-m.b*m.c));}}return k;};
 const ov=document.getElementById('ov'),scope=ov&&vis(ov)&&!ov.classList.contains('hide')?ov:document.getElementById('app');
 const inScope=e=>scope.contains(e)||(scope.id==='app'&&!ov.contains(e)&&e!==ov);
 const ctls=[...document.querySelectorAll('button,[role=button],#board .lane,#board .loc,.tab')].filter(e=>vis(e)&&inScope(e));
 // the part of a rectangle that is really on screen: clipped by every ancestor that clips (scroll boxes included)
 const clipOf=(e,r)=>{let l=r.left,t=r.top,R=r.right,b=r.bottom;for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);
   if(s.overflowX!=='visible'||s.overflowY!=='visible'){const q=a.getBoundingClientRect(),cw=a.clientWidth,ch=a.clientHeight;const L=q.left+a.clientLeft,T=q.top+a.clientTop;
    if(s.overflowX!=='visible'){l=Math.max(l,L);R=Math.min(R,L+cw);}if(s.overflowY!=='visible'){t=Math.max(t,T);b=Math.min(b,T+ch);}}}
  l=Math.max(l,0);t=Math.max(t,0);R=Math.min(R,W);b=Math.min(b,H);return R-l>0.5&&b-t>0.5?{left:l,top:t,right:R,bottom:b,width:R-l,height:b-t}:null;};
 const hit=[];for(const e of ctls){const r=e.getBoundingClientRect();const sc=scroller(e);const inside=r.left>=-0.5&&r.top>=-0.5&&r.right<=W+0.5&&r.bottom<=H+0.5;
  const cx=r.left+r.width/2,cy=r.top+r.height/2,top=inside?document.elementFromPoint(cx,cy):null,hitOk=!!top&&(top===e||e.contains(top)||(top.closest&&top.closest('[role=button],button')===e));
  // a scrolling document (only the tutorial may scroll, A-NOSCROLL guards the match): off screen = reached by scrolling
  const docScroll=de.scrollHeight>innerHeight+1&&!inside;
  const ok=r.width>=43.5&&r.height>=43.5&&(sc||docScroll?true:inside&&hitOk);if(!ok)hit.push(name(e)+' '+Math.round(r.width)+'×'+Math.round(r.height)+(sc?' (scroller)':inside?(hitOk?'':' covered by '+(top?name(top):'?')):' off screen'));}
 const texts=[],small=[],overlap=[];let k=0;
 const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=walk.nextNode())){if(!n.textContent.trim())continue;const e=n.parentElement;if(!e||!vis(e)||e.closest('.hide')||!inScope(e))continue;
  const rg=document.createRange();rg.selectNodeContents(n);const rs=[...rg.getClientRects()].filter(r=>r.width>0.5&&r.height>0.5);if(!rs.length)continue;
  const on=rs.map(r=>clipOf(e,r)).filter(Boolean);if(!on.length)continue;
  const fs=parseFloat(getComputedStyle(e).fontSize),eff=fs*scaleOf(e);const label=name(e)+' «'+n.textContent.trim().slice(0,22)+'»';
  if(eff<12.995)small.push(label+' '+Math.round(eff*10)/10+'px');
  if(!hscroll(e)){let box=null;for(let a=e;a&&a!==document.body;a=a.parentElement)if(paints(a)){box=a;break;}
   if(box){const b=box.getBoundingClientRect();for(const r of on)if(r.left<b.left-1.5||r.right>b.right+1.5||r.top<b.top-1.5||r.bottom>b.bottom+1.5){overlap.push(label+' outside its box '+name(box));break;}}
   // a control runs over the text only where it is really visible (clipped by its scroller) and painted above it
   for(const c of ctls){if(c.contains(e)||e.contains(c))continue;const q=clipOf(c,c.getBoundingClientRect());if(!q)continue;
    const hitR=on.map(r=>({l:Math.max(r.left,q.left),t:Math.max(r.top,q.top),r:Math.min(r.right,q.right),b:Math.min(r.bottom,q.bottom)})).find(x=>x.r-x.l>1&&x.b-x.t>1);
    if(!hitR)continue;const top=document.elementFromPoint((hitR.l+hitR.r)/2,(hitR.t+hitR.b)/2);if(top&&(top===e||e.contains(top)||top.contains(e)))continue;
    overlap.push(label+' under '+name(c));break;}}
  if(!e.dataset.uiaT){e.dataset.uiaT=String(++k);}
  const u=on.reduce((a,r)=>({l:Math.min(a.l,r.left),t:Math.min(a.t,r.top),r:Math.max(a.r,r.right),b:Math.max(a.b,r.bottom)}),{l:1e9,t:1e9,r:-1e9,b:-1e9});
  // a text in a horizontal scroller that something covers at rest (the deck over the hand) is reached by scrolling
  const full=rs.every(r=>r.top>=-0.5&&r.bottom<=H+0.5),docCut=de.scrollHeight>innerHeight+1&&!full;
  const ctr=document.elementFromPoint((u.l+u.r)/2,(u.t+u.b)/2),covered=docCut||(!!hscroll(e)&&!!ctr&&!(ctr===e||e.contains(ctr)||ctr.contains(e)));
  const s=getComputedStyle(e);texts.push({id:e.dataset.uiaT,label,fs:eff,bold:+s.fontWeight>=700,box:[Math.max(0,u.l),Math.max(0,u.t),Math.min(W,u.r),Math.min(H,u.b)],own:!hscroll(e),covered});}
 return {W,H,scrollY:Math.max(0,Math.round(de.scrollHeight-innerHeight)),scrollX:Math.max(0,Math.round(de.scrollWidth-innerWidth)),hit,small,overlap,texts};})()`;
const LIBHEAD=String.raw`(()=>{const W=innerWidth,H=innerHeight,h=document.querySelector('.lhead'),x=document.getElementById('libx');if(!h||!x)return {ok:false,why:'missing'};
 const r=h.getBoundingClientRect(),c=x.getBoundingClientRect(),top=document.elementFromPoint(c.left+c.width/2,c.top+c.height/2);
 const tabs=[...document.querySelectorAll('.tab')].map(t=>t.getBoundingClientRect()).filter(q=>q.width<43.5||q.height<43.5).length;
 const inside=r.top>=-0.5&&r.bottom<=H+0.5&&r.left>=-0.5&&r.right<=W+0.5,closeHit=!!top&&(top===x||x.contains(top)),big=c.width>=43.5&&c.height>=43.5;
 return {ok:inside&&closeHit&&big&&!tabs,why:[inside?'':'header off screen '+Math.round(r.top)+'…'+Math.round(r.bottom),closeHit?'':'close not hit',big?'':'close '+Math.round(c.width)+'×'+Math.round(c.height),tabs?tabs+' tab(s) < 44':''].filter(Boolean).join('; ')};})()`;
const PLAY=String.raw`(async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 for(let t=0;t<4;t++){for(const c of [...G.hand.p]){for(let l=0;l<3;l++){if(canPlay('p',l)&&effCost('p',c)<=G.turn-G.spent.p){place('p',c,l);break;}}}render();
  const p=endTurn();for(let i=0;i<300&&G.phase!=='plan';i++)await sleep(40);await p;await sleep(200);}
 await sleep(1200);   // transient feedback (+N floats, reveal pop) has ended: the steady screen is measured
 const c=G.hand.p.find(c=>effCost('p',c)<=G.turn-G.spent.p)||G.hand.p[0];if(c){G.sel=c.uid;G.info=cardInfo(c);}render();return G.turn;})()`;
const READY=String.raw`(async()=>{try{await document.fonts.ready;}catch{}await Promise.all([...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;setTimeout(r,3000);})));
 const bg=new Set();for(const e of document.querySelectorAll('*'))for(const m of getComputedStyle(e).backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g))bg.add(m[1]);
 const lim=p=>Promise.race([p.catch(()=>0),new Promise(r=>setTimeout(r,3000))]);await Promise.all([...[...document.images].map(i=>lim(i.decode())),...[...bg].map(u=>{const i=new Image();i.src=u;return lim(i.decode());})]);
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return true;})()`;


// ---------- correction cycle (#95 SI 7422505679 / Architect 7422551837): reachable stress states ----------
// The engine's own UI port opens the human choices (UI_VIEW.chooseCard / chooseLane, exactly what the reveal of an
// Astromancer card calls); the stress sets are reachable states: any 3 of the 9 locations can be drawn, any 7 cards of
// the opponent's faction can be in its hand, any card can be shown in the info panel.
const CHOICE=(kind,n,optional)=>String.raw`(()=>{const W=innerWidth,H=innerHeight,bad=[],N=${n},kind=${JSON.stringify(kind)},optional=${optional};
 const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+[...e.classList].join('.'))+(e.dataset.i!==undefined?'['+e.dataset.i+']':e.dataset.l!==undefined?'[lane '+e.dataset.l+']':'');
 // fully visible: inside the screen and not cut by any ancestor that clips (a hidden scroll fails here)
 const full=e=>{const r=e.getBoundingClientRect();if(!(r.left>=-0.5&&r.top>=-0.5&&r.right<=W+0.5&&r.bottom<=H+0.5))return false;
  for(let a=e.parentElement;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.overflowX==='visible'&&s.overflowY==='visible')continue;
   const q=a.getBoundingClientRect();if(r.left<q.left-0.5||r.right>q.right+0.5||r.top<q.top-0.5||r.bottom>q.bottom+0.5)return false;}return true;};
 const hit=e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!t&&(t===e||e.contains(t));};
 const shown=e=>{for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<0.05)return false;}return true;};
 const check=(e,what)=>{const r=e.getBoundingClientRect();if(!shown(e))bad.push(what+' '+name(e)+' hidden');else if(!full(e))bad.push(what+' '+name(e)+' not fully visible');
  else{if(r.width<43.5||r.height<43.5)bad.push(what+' '+name(e)+' '+Math.round(r.width)+'×'+Math.round(r.height));if(!hit(e))bad.push(what+' '+name(e)+' not hit at its centre');}};
 const sel=kind==='list-card'?'.astro-inline-option':kind==='board-card'?'#board .mc.astro-card-target':'#board .lane.astro-lane-target';
 const opts=[...document.querySelectorAll(sel)];if(opts.length!==N)bad.push('options shown '+opts.length+' of '+N);
 for(const e of opts)check(e,'option');
 const sk=document.querySelector('.astro-skip');if(optional){if(!sk)bad.push('leave-as-is missing');else check(sk,'leave-as-is');}else if(sk)bad.push('leave-as-is shown for a mandatory choice');
 // the board stays in view: every lane on screen, at least 44 px, its centre not under the choice panel
 for(const l of document.querySelectorAll('#board .lane')){const r=l.getBoundingClientRect();if(!full(l))bad.push('board lane '+l.dataset.l+' not fully on screen');else if(r.height<43.5)bad.push('board lane '+l.dataset.l+' '+Math.round(r.height)+' px');
  else{const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!t||!l.contains(t))bad.push('board lane '+l.dataset.l+' covered');}}
 return bad;})()`;
const INFOFIT=String.raw`(()=>{const i=document.getElementById('info'),r=i.getBoundingClientRect(),bad=[];
 if(i.scrollHeight>i.clientHeight+1)bad.push('info hides '+(i.scrollHeight-i.clientHeight)+' px behind a scroll');
 if(r.bottom>innerHeight+0.5||r.top<-0.5)bad.push('info off screen');return bad;})()`;
const LOCRULE=String.raw`(()=>{const bad=[];for(const l of document.querySelectorAll('#board .loc')){const t=l.querySelector('.lt');const n=(l.querySelector('.ln')||{}).textContent;
 if(!t){bad.push(n+': no rule');continue;}const s=getComputedStyle(t);if(s.display==='none'||s.visibility==='hidden'){bad.push(n+': rule hidden');continue;}
 if(t.scrollHeight>t.clientHeight+1||t.scrollWidth>t.clientWidth+1)bad.push(n+': rule cut or scrolled');
 const r=t.getBoundingClientRect(),q=l.getBoundingClientRect();if(r.bottom>q.bottom+1||r.top<q.top-1)bad.push(n+': rule outside its location');
 if(r.bottom>innerHeight+0.5||r.top<-0.5)bad.push(n+': rule off screen');}return bad;})()`;

async function scenarioRun(B,base,lang,[w,h],opt){
 const rows={},shots=opt.out,info=opt.info||[];const key=`${lang} ${w}x${h}`;
 const {browserContextId:ctx}=await B.send('Target.createBrowserContext',{});const {targetId}=await B.send('Target.createTarget',{url:'about:blank',browserContextId:ctx});
 const {sessionId:s}=await B.send('Target.attachToTarget',{targetId,flatten:true});
 try{
  await B.send('Page.enable',{},s);await B.send('Runtime.enable',{},s);await B.send('Animation.enable',{},s);
  const metrics=(W,H)=>B.send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:2,mobile:W<1000,screenOrientation:{type:W>H?'landscapePrimary':'portraitPrimary',angle:0}},s);
  await metrics(w,h);
  await B.send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',acceptLanguage:lang==='en'?'en-US,en':'ru-RU,ru'},s);
  await B.send('Emulation.setLocaleOverride',{locale:lang==='en'?'en-US':'ru-RU'},s).catch(()=>{});
  const seed=parseInt(sha(`gifted-ui-a:${lang}:${w}x${h}`).slice(0,8),16)>>>0;
  await B.send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{let x=${seed};Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);})();`},s);
  if(opt.css)await B.send('Page.addScriptToEvaluateOnNewDocument',{source:`addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.id='__uia_inject';st.textContent=${JSON.stringify(opt.css)};document.head.appendChild(st);});`},s);
  const ev=async e=>{const r=await B.send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s,60000);if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text||'').split('\n')[0]);return r.result.value;};
  await B.send('Page.navigate',{url:base},s);for(let i=0;i<150;i++){if(await ev("!!document.getElementById('splashPlay')").catch(()=>false))break;await sleep(100);}await ev(READY);
  const shot=async(name)=>{if(!shots)return;const {data}=await B.send('Page.captureScreenshot',{format:'png'},s);fs.writeFileSync(path.join(shots,`${lang}-${w}x${h}-${name}.png`),Buffer.from(data,'base64'));};
  // M12 ink: each text captured as is and with only that text transparent, on a frozen page
  const ink=async m=>{const bad=[];if(!m.texts.length)return bad;
   await ev(`(()=>{const st=document.createElement('style');st.id='__uia_still';st.textContent='*,*::before,*::after{transition:none!important;caret-color:transparent!important}';document.head.appendChild(st);return true;})()`);
   await B.send('Animation.setPlaybackRate',{playbackRate:0},s);await B.send('Emulation.setScriptExecutionDisabled',{value:true},s);
   try{for(const t of m.texts){const [l,tp,r,b]=t.box;if(r-l<1||b-tp<1||t.covered)continue;const clip={x:l,y:tp,width:r-l,height:b-tp,scale:1};
     const A=(await B.send('Page.captureScreenshot',{format:'png',clip},s)).data;
     await ev(`(()=>{const e=document.querySelector('[data-uia-t="${t.id}"]');e.style.setProperty('color','transparent','important');e.style.setProperty('-webkit-text-fill-color','transparent','important');e.style.setProperty('text-shadow','none','important');e.style.setProperty('-webkit-text-stroke','0','important');return true;})()`);
     const Bk=(await B.send('Page.captureScreenshot',{format:'png',clip},s)).data;
     await ev(`(()=>{const e=document.querySelector('[data-uia-t="${t.id}"]');for(const p of ['color','-webkit-text-fill-color','text-shadow','-webkit-text-stroke'])e.style.removeProperty(p);return true;})()`);
     const p=pngPixels(A),q=pngPixels(Bk);const cs=[];
     for(let i=0;i+2<p.px.length&&i+2<q.px.length;i+=p.bpp){const d=Math.max(Math.abs(p.px[i]-q.px[i]),Math.abs(p.px[i+1]-q.px[i+1]),Math.abs(p.px[i+2]-q.px[i+2]));
      if(d>24)cs.push(contrast([p.px[i],p.px[i+1],p.px[i+2]],[q.px[i],q.px[i+1],q.px[i+2]]));}
     const large=t.fs>=24||(t.bold&&t.fs>=18.66),need=large?3:4.5;
     if(cs.length<3){bad.push(t.label+' renders no visible ink');continue;}
     cs.sort((a,b)=>a-b);const c90=cs[Math.floor(cs.length*0.9)];if(c90<need)bad.push(t.label+' contrast '+c90.toFixed(2)+' < '+need);}}
   finally{await B.send('Emulation.setScriptExecutionDisabled',{value:false},s);await B.send('Animation.setPlaybackRate',{playbackRate:1},s).catch(()=>{});
    await ev(`(()=>{document.getElementById('__uia_still')?.remove();document.querySelectorAll('[data-uia-t]').forEach(e=>e.removeAttribute('data-uia-t'));return true;})()`);}
   return bad;};
  const screen=async(name,{match})=>{await ev(READY);await shot(name);const m=await ev(MEASURE);const inkBad=await ink(m);
   // the tutorial match is not the main game screen of A: its scroll is reported (INFO), not counted; it scrolled
   // before UI-A too and its mentor layout is package D
   if(match&&name!=='tutorial')rows[`${key} A-NOSCROLL ${name}`]={ok:!m.scrollY&&!m.scrollX,why:m.scrollY||m.scrollX?`scroll ${m.scrollX}×${m.scrollY}`:''};
   if(name==='tutorial')info.push(`${key} tutorial scroll ${m.scrollX}×${m.scrollY}`);
   rows[`${key} A-HIT ${name}`]={ok:!m.hit.length,why:m.hit.slice(0,6).join('; ')+(m.hit.length>6?` (+${m.hit.length-6})`:'')};
   rows[`${key} A-TEXT ${name}`]={ok:!m.small.length,why:m.small.slice(0,6).join('; ')+(m.small.length>6?` (+${m.small.length-6})`:'')};
   rows[`${key} A-INK ${name}`]={ok:!inkBad.length,why:inkBad.slice(0,6).join('; ')+(inkBad.length>6?` (+${inkBad.length-6})`:'')};
   rows[`${key} A-OVERLAP ${name}`]={ok:!m.overlap.length,why:m.overlap.slice(0,6).join('; ')+(m.overlap.length>6?` (+${m.overlap.length-6})`:'')};};
  await ev("library('loc','pick')");await ev(READY);const lh=await ev(LIBHEAD);rows[`${key} A-LIBHEAD library`]={ok:lh.ok,why:lh.why};await screen('library',{match:false});
  await ev("closeOv();pickedHero='eng';heroPick();startMatch(false);render();true");await screen('match',{match:true});
  await ev(PLAY);await screen('midgame',{match:true});
  // --- stress states of the correction cycle ---
  const ids=await ev("LOCS.map(L=>L.id)");const longest=await ev("[...LOCS].sort((a,b)=>locText(b).length-locText(a).length).slice(0,3).map(L=>L.id)");
  const setLocs=l=>ev(`(()=>{G.locs=${JSON.stringify(l)}.map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];render();return true;})()`);
  const plain=async()=>{const m=await ev(MEASURE);return [...(m.scrollY||m.scrollX?[`scroll ${m.scrollX}×${m.scrollY}`]:[]),...m.overlap.map(x=>'overlap: '+x),...m.small.map(x=>'small: '+x),...m.hit.map(x=>'hit: '+x)];};
  // MINOR-2: every location's rule readable on the board (no tap), with a card selected, all 9 locations
  {const bad=[];for(const set of [ids.slice(0,3),ids.slice(3,6),ids.slice(6,9),longest]){await setLocs(set);
    await ev("(()=>{const c=G.hand.p[0];if(c){G.sel=c.uid;G.info=cardInfo(c);}render();return true;})()");bad.push(...(await ev(LOCRULE)),...(await plain()));}
   rows[`${key} A-LOCRULE locations`]={ok:!bad.length,why:[...new Set(bad)].slice(0,6).join('; ')};}
  // MINOR-1: the whole description of each of the 36 cards in the info panel, next to the three longest rules
  {await setLocs(longest);const bad=[];const n=await ev('CARDS.length');for(let i=0;i<n;i++){
    const b=await ev(`(()=>{const d=CARDS[${i}];G.sel=null;G.info=cardInfo({def:d,revealed:false});render();return true;})()`)&&[...(await ev(INFOFIT)),...(await plain())];
    if(b.length)bad.push(await ev(`CARDS[${i}].id`)+': '+b.join(', '));}
   await shot('cards-longest');rows[`${key} A-INFO 36 cards`]={ok:!bad.length,why:bad.slice(0,5).join('; ')+(bad.length>5?` (+${bad.length-5})`:'')};}
  // MAJOR-1: the human choices, through the engine's UI port
  const choice=async(label,open,kind,n,optional)=>{await ev(open);await sleep(150);await screen(label,{match:true});const bad=await ev(CHOICE(kind,n,optional));
   rows[`${key} A-CHOICE ${label}`]={ok:!bad.length,why:bad.slice(0,6).join('; ')+(bad.length>6?` (+${bad.length-6})`:'')};await ev("(()=>{astroChoice=null;G.info=null;render();return true;})()");};
  await setLocs(longest);
  for(const f of ['eng','ast','kee']){   // seven cards with the longest texts of each faction in the opponent's hand
   await choice('choice-list7-'+f,`(()=>{const cs=CARDS.filter(d=>d.f==='${f}').sort((a,b)=>cardText(b).length-cardText(a).length).slice(0,7).map((d,i)=>({uid:9000+i,def:d,owner:'e'}));G.hand.e=cs;UI_VIEW.chooseCard('list-card','Астромантка: выбери карту соперника для сброса',cs,false);return true;})()`,'list-card',7,false);}
  await choice('choice-list3',`(()=>{const cs=G.deck.p.slice(-3);UI_VIEW.chooseCard('list-card','Астромантка: выбери карту',cs,false);return cs.length;})()`,'list-card',await ev('Math.min(3,G.deck.p.length)'),false);
  {const n=await ev("G.board.flat().filter(c=>c.owner==='p').length");
   await choice('choice-board',`(()=>{const cs=G.board.flat().filter(c=>c.owner==='p');UI_VIEW.chooseCard('board-card','Сверхновая: выбери свою карту для перемещения',cs,true);return true;})()`,'board-card',n,true);}
  await choice('choice-lane',`(()=>{UI_VIEW.chooseLane('Сверхновая: выбери новую локацию',[0,1,2],true);return true;})()`,'lane',3,true);
  if(opt.rotate&&w<h){await metrics(h,w);await sleep(300);await screen('rotated',{match:true});await metrics(w,h);await sleep(300);await screen('rotated-back',{match:true});}
  // First Battle (the tutorial match) in the same frame
  await ev("document.body.classList.remove('first-battle');Tutorial.start();render();true");await sleep(300);await screen('tutorial',{match:true});
 }finally{await B.send('Target.closeTarget',{targetId}).catch(()=>{});await B.send('Target.disposeBrowserContext',{browserContextId:ctx}).catch(()=>{});}
 return rows;}

async function run(opt){const {server,port}=await serve(()=>opt.root);const ud=fs.mkdtempSync(path.join(os.tmpdir(),'uia-chrome-'));const B=await launch(ud);
 const t0=Date.now();const rows={},errors=[],info=[];opt.info=info;
 try{if(B.error)throw new NotRun(B.error);let ver;try{ver=(await B.send('Browser.getVersion',{},undefined,20000)).product;}catch(e){throw new NotRun('no working browser: '+e.message);}
  for(const lang of opt.langs)for(const vp of opt.viewports){try{Object.assign(rows,await scenarioRun(B,`http://127.0.0.1:${port}/index.html`,lang,vp,opt));}
   catch(e){if(e instanceof NotRun)throw e;errors.push(`${lang} ${vp.join('x')}: ${e.message}`);}}
  return {ver,rows,errors,info,ms:Date.now()-t0};}
 finally{B.kill&&B.kill();server.close();try{fs.rmSync(ud,{recursive:true,force:true});}catch{}}}
function report(r,quiet){const list=Object.entries(r.rows);const bad=list.filter(([,v])=>!v.ok);
 if(!quiet){for(const [k,v] of list)if(!v.ok)console.log('FAIL '+k+': '+v.why);for(const e of r.errors)console.log('INCOMPLETE '+e);}
 return {total:list.length,bad:bad.length,incomplete:r.errors.length,byCheck:list.reduce((m,[k,v])=>{const c=k.split(' ')[2];m[c]=m[c]||{pass:0,fail:0};m[c][v.ok?'pass':'fail']++;return m;},{})};}

// ---------- PWA: upgrade from the previous build, offline shell and offline font (--pwa) ----------
async function pwa(){const oldRef=arg('pwa-old','f07b0d2e90e5aa1432c0bf98764f6ab5ad2ca604');const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'uia-pwa-'));const oldDir=path.join(tmp,'old');fs.mkdirSync(oldDir);
 execFileSync('sh',['-c',`git -C "${ROOT}" archive ${oldRef} | tar -x -C "${oldDir}"`]);let current=oldDir;const {server,port,log}=await serve(()=>current);
 const ud=fs.mkdtempSync(path.join(tmp,'chrome-'));const B=await launch(ud);const res=[],ok=(c,m)=>res.push({ok:!!c,m});
 try{if(B.error)throw new NotRun(B.error);await B.send('Browser.getVersion',{},undefined,20000).catch(e=>{throw new NotRun('no working browser: '+e.message);});
  const {targetId}=await B.send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await B.send('Target.attachToTarget',{targetId,flatten:true});
  await B.send('Page.enable',{},s);await B.send('Runtime.enable',{},s);await B.send('Network.enable',{},s);
  const ev=async e=>{const r=await B.send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s,60000);if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text||'').split('\n')[0]);return r.result.value;};
  const url=`http://127.0.0.1:${port}/index.html`;const load=async()=>{await B.send('Page.navigate',{url},s);for(let i=0;i<100;i++){if(await ev("document.readyState==='complete'&&!!document.getElementById('splashPlay')").catch(()=>false))break;await sleep(100);}};
  const swReady=`(async()=>{const r=await navigator.serviceWorker.ready;for(let i=0;i<100&&!navigator.serviceWorker.controller;i++)await new Promise(q=>setTimeout(q,100));return !!navigator.serviceWorker.controller;})()`;
  const caches=`(async()=>{const ks=await caches.keys();const out={};for(const k of ks){const c=await caches.open(k);out[k]=(await c.keys()).map(r=>new URL(r.url).pathname+new URL(r.url).search);}return out;})()`;
  const fontState=`(async()=>{try{await document.fonts.load('20px "Russo One"','ИГРА PLAY');}catch(e){}return {loaded:document.fonts.check('20px "Russo One"','ИГРА PLAY'),faces:[...document.fonts].filter(f=>f.family.replace(/"/g,'')==='Russo One').map(f=>f.status)};})()`;
  const sheet=`[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.getAttribute('href')).join(',')`;
  // 1. the previous build installed with its worker
  await load();ok(await ev(swReady),'previous build: its service worker controls the page');let c=await ev(caches);const oldName=Object.keys(c)[0];ok(/v12-l1b/.test(oldName||''),'previous build cache '+oldName);
  // 2. the new build online: the new worker installs, takes over, removes the old cache; one generation only
  current=ROOT;await load();await ev(`(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();return true;})()`);
  for(let i=0;i<100;i++){c=await ev(caches);if(Object.keys(c).some(k=>/v13-ui-a/.test(k))&&Object.keys(c).length===1)break;await sleep(200);}
  const names=Object.keys(c);ok(names.length===1&&/game-of-gifts-v13-ui-a/.test(names[0]),'after the upgrade only the new cache exists: '+names.join(', '));
  const entries=c[names[0]]||[];ok(entries.includes('/assets/fonts/russo-one/RussoOne-Regular.ttf')||entries.some(e=>e.startsWith('/assets/fonts/russo-one/RussoOne-Regular.ttf?v=')),'the new cache holds the versioned font');
  ok(entries.some(e=>e==='/styles.css?v=ui-a-1')&&!entries.some(e=>e==='/styles.css?v=l1b-1'),'the new cache holds the new stylesheet and not the previous one');
  await load();ok((await ev(sheet))==='styles.css?v=ui-a-1','reloaded page uses the new stylesheet');const f1=await ev(fontState);ok(f1.loaded,'font loads online: '+JSON.stringify(f1));
  ok(!log.some(p=>/googleapis|gstatic/.test(p)),'no network font request');
  // 3. offline: the server is gone; the new shell, stylesheet and font come from the cache
  current=null;await load();ok((await ev(sheet))==='styles.css?v=ui-a-1','offline: the cached new build is served');const f2=await ev(fontState);ok(f2.loaded,'offline: font loads from the cache: '+JSON.stringify(f2));
  ok(await ev("getComputedStyle(document.body).fontFamily.length>0&&!!document.getElementById('splashPlay')"),'offline: the menu renders');
 }finally{B.kill&&B.kill();server.close();try{fs.rmSync(tmp,{recursive:true,force:true});}catch{}}
 for(const r of res)console.log((r.ok?'PASS ':'FAIL ')+r.m);const bad=res.filter(r=>!r.ok).length;console.log(bad?`FAIL: PWA ${bad} of ${res.length}`:`PASS: PWA ${res.length}/${res.length}`);return bad?1:0;}

// ---------- controls ----------
const CONTROLS=[
 ['C0 positive: unchanged UI','',null],
 ['C1 M11: a text shrunk by transform (turn counter scale .5)','#turn{transform:scale(.5)}','A-TEXT'],
 ['C2 small font: hand card names 11 px','#hand .hc .nm{font-size:11px!important}','A-TEXT'],
 ['C3 M12: transparent text on a visible button','#end{color:transparent!important}','A-INK'],
 ['C4 M12: text painted like its background','#info{color:#2a1c13!important;text-shadow:none!important}','A-INK'],
 ['C5 low contrast: grey text on the dark panel','#info{color:#5a5047!important}','A-INK'],
 ['C6 control smaller than 44 px','#helpBtn{min-width:0!important;width:24px!important;padding:0!important}','A-HIT'],
 ['C7 text runs under a control','#eWho b{position:relative;left:120px}','A-OVERLAP'],
 ['C8 vertical scroll on the match: a taller hand row','#hand{min-height:900px!important}','A-NOSCROLL'],
 ['C9 library header off screen','.lhead{position:relative!important;top:-600px!important}','A-LIBHEAD'],
];
async function controls(){const t0=Date.now();let bad=0;const vps=[[320,568],[390,844],[667,375]];
 for(const [name,css,expect] of CONTROLS){const r=await run({root:ROOT,langs:['ru','en'],viewports:vps,css,rotate:false});const s=report(r,true);
  const failsOn=Object.entries(s.byCheck).filter(([,v])=>v.fail).map(([k])=>k);
  const good=!r.errors.length&&(expect?failsOn.includes(expect):s.bad===0);if(!good)bad++;
  console.log(`| ${name} | expected: ${expect?'FAIL on '+expect:'PASS'} | got: ${s.bad?'FAIL on '+failsOn.join(','):'PASS'}${r.errors.length?' INCOMPLETE '+r.errors.length:''} | ${Math.round(r.ms/1000)} s | ${good?'PASS':'FAIL'} |`);}
 console.log(bad?`FAIL: ${bad} control(s) not as expected`:`PASS: controls ${CONTROLS.length}/${CONTROLS.length} (${Math.round((Date.now()-t0)/1000)} s)`);return bad?1:0;}

(async()=>{try{
 if(flag('pwa'))process.exit(await pwa());
 if(flag('controls'))process.exit(await controls());
 const only=arg('only');let langs=LANGS,viewports=[...PHONES,...TABLET];
 if(only){const sel=only.split(',').map(x=>x.split(':'));langs=[...new Set(sel.map(x=>x[0]))];viewports=[...new Set(sel.map(x=>x[1]))].map(v=>v.split('x').map(Number));}
 const out=arg('out');if(out)fs.mkdirSync(out,{recursive:true});
 const r=await run({root:ROOT,langs,viewports,out,css:arg('inject-css',''),rotate:true});const s=report(r);
 if(out)fs.writeFileSync(path.join(out,'ui-a-visual.json'),JSON.stringify({browser:r.ver,root:ROOT,ms:r.ms,summary:s,rows:r.rows,errors:r.errors,info:r.info},null,1));
 for(const i of r.info.filter(x=>!/scroll 0×0$/.test(x)))console.log('INFO '+i);
 console.log(Object.entries(s.byCheck).map(([k,v])=>`${k} ${v.pass}/${v.pass+v.fail}`).join('; '));
 if(s.bad||s.incomplete){console.log(`FAIL: ${s.bad} of ${s.total} rows${s.incomplete?`, INCOMPLETE ${s.incomplete}`:''} (${r.ver}, ${Math.round(r.ms/1000)} s)`);process.exit(1);}
 if(only){console.log(`DIAGNOSTIC ONLY: ${s.total} rows pass for the selection — a partial run is not a pass`);process.exit(3);}
 console.log(`PASS: ${s.total}/${s.total} rows, RU/EN × ${viewports.length} viewports (${r.ver}, ${Math.round(r.ms/1000)} s)`);process.exit(0);
}catch(e){if(e instanceof NotRun){console.log('NOT RUN: '+e.message);process.exit(2);}console.log('FAIL: '+(e.stack||e.message));process.exit(1);}})();
