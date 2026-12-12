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
// previous build, offline shell and offline font; --pwa-old=<git ref>, default the merge base on main), --tutorial
// (First Battle: every step, both turn-1 lots, document scroll against main; --base-ref=<git ref>).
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
 // placed cards are controls (inspect, take back) unless a choice is open: then only the targets of a board-card choice
 // act (the board handler ignores every other card while astroChoice is set)
 const mcActs=e=>!astroChoice||(astroChoice.kind==='board-card'&&e.classList.contains('astro-card-target'));
 const ctls=[...document.querySelectorAll('button,[role=button],#board .lane,#board .loc,#board .mc,.tab')].filter(e=>vis(e)&&inScope(e)&&(!e.matches('#board .mc')||mcActs(e)));
 // the part of a rectangle that is really on screen: clipped by every ancestor that clips (scroll boxes included)
 const clipOf=(e,r)=>{let l=r.left,t=r.top,R=r.right,b=r.bottom;for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);
   if(s.overflowX!=='visible'||s.overflowY!=='visible'){const q=a.getBoundingClientRect(),cw=a.clientWidth,ch=a.clientHeight;const L=q.left+a.clientLeft,T=q.top+a.clientTop;
    if(s.overflowX!=='visible'){l=Math.max(l,L);R=Math.min(R,L+cw);}if(s.overflowY!=='visible'){t=Math.max(t,T);b=Math.min(b,T+ch);}}}
  l=Math.max(l,0);t=Math.max(t,0);R=Math.min(R,W);b=Math.min(b,H);return R-l>0.5&&b-t>0.5?{left:l,top:t,right:R,bottom:b,width:R-l,height:b-t}:null;};
 const hit=[],mcCover=[];for(const e of ctls){const r=e.getBoundingClientRect();const sc=scroller(e);const inside=r.left>=-0.5&&r.top>=-0.5&&r.right<=W+0.5&&r.bottom<=H+0.5;
  const cx=r.left+r.width/2,cy=r.top+r.height/2,top=inside?document.elementFromPoint(cx,cy):null,hitOk=!!top&&(top===e||e.contains(top)||(top.closest&&top.closest('[role=button],button')===e));
  // a scrolling document (only the tutorial may scroll, A-NOSCROLL guards the match): off screen = reached by scrolling
  const docScroll=de.scrollHeight>innerHeight+1&&!inside;
  const ok=r.width>=43.5&&r.height>=43.5&&(sc||docScroll?true:inside&&hitOk);if(!ok)hit.push(name(e)+' '+Math.round(r.width)+'×'+Math.round(r.height)+(sc?' (scroller)':inside?(hitOk?'':' covered by '+(top?name(top):'?')):' off screen'));
  // placed cards (both sides): the effective own target by hit testing on a 2-px grid — the largest square where
  // elementFromPoint gives the card itself — and no occlusion: a point of the card where another element is hit
  // (painted over it) fails at any share; a point where the card's own ancestor is hit is allowed only as a
  // boundary/rounded-corner sample (within 1.5 px of the edge or outside the corner arc), anywhere else it is a hole
  if(ok&&inside&&!sc&&window.__uiaCards!==false&&e.matches('#board .mc')){const ptKind=(e,r,rad,x,y,t)=>{if(!t||!t.contains(e))return 'occluded';const dx=Math.min(x-r.left,r.right-x),dy=Math.min(y-r.top,r.bottom-y);if(dx<1.5||dy<1.5)return 'edge';if(dx<rad+1.5&&dy<rad+1.5&&Math.hypot(rad-dx,rad-dy)>rad-1.5)return 'edge';return 'hole';};const rad=parseFloat(getComputedStyle(e).borderTopLeftRadius)||0;const st=2,cols=Math.ceil(r.width/st),rows=Math.ceil(r.height/st);let best=0,prev=new Array(cols).fill(0),occ=0,hole=0,by='';
   for(let j=0;j<rows;j++){const cur=new Array(cols).fill(0);for(let i=0;i<cols;i++){const x=r.left+i*st+1,y=r.top+j*st+1;const t=x<W&&y<H?document.elementFromPoint(x,y):null;const o=!!(t&&t.closest&&t.closest('.mc')===e);
     if(!o&&x<r.right&&y<r.bottom){const k=ptKind(e,r,rad,x,y,t);if(k==='occluded'){occ++;if(!by)by=t?name(t):'?';}else if(k==='hole')hole++;}cur[i]=o?(i&&j?Math.min(prev[i],cur[i-1],prev[i-1]):0)+1:0;if(cur[i]>best)best=cur[i];}prev=cur;}
   if(best*st<44)hit.push(name(e)+' '+e.dataset.uid+' effective target '+best*st+' px');if(occ)mcCover.push(name(e)+' '+e.dataset.uid+' occluded at '+occ+' points by '+by);if(hole)mcCover.push(name(e)+' '+e.dataset.uid+' not hit at '+hole+' inner points');}}
 document.querySelectorAll('[data-uia-t]').forEach(e=>e.removeAttribute('data-uia-t'));   // marks of an earlier measurement never alias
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
  if(!e.dataset.uiaT)e.dataset.uiaT=String(++k);
  const u=on.reduce((a,r)=>({l:Math.min(a.l,r.left),t:Math.min(a.t,r.top),r:Math.max(a.r,r.right),b:Math.max(a.b,r.bottom)}),{l:1e9,t:1e9,r:-1e9,b:-1e9});
  // a text in a horizontal scroller that something covers at rest (the deck over the hand) is reached by scrolling
  const full=rs.every(r=>r.top>=-0.5&&r.bottom<=H+0.5),docCut=de.scrollHeight>innerHeight+1&&!full;
  // a text partly scrolled out of a scroll box (list, hand) is read after scrolling it (A-CHOICE reaches each option)
  const scrolledCut=!!scroller(e)&&rs.some((r,i)=>{const c=clipOf(e,r);return !c||c.width<r.width-0.5||c.height<r.height-0.5;});
  const ctr=document.elementFromPoint((u.l+u.r)/2,(u.t+u.b)/2),covered=docCut||scrolledCut||(!!hscroll(e)&&!!ctr&&!(ctr===e||e.contains(ctr)||ctr.contains(e)));
  const s=getComputedStyle(e);texts.push({id:e.dataset.uiaT,label,fs:eff,bold:+s.fontWeight>=700,box:[Math.max(0,u.l),Math.max(0,u.t),Math.min(W,u.r),Math.min(H,u.b)],own:!hscroll(e),covered});}
 overlap.push(...mcCover.map(x=>"placed card "+x));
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
const CHOICE_STATE=String.raw`(()=>{const W=innerWidth,H=innerHeight;
 const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+[...e.classList].join('.'))+(e.dataset.i!==undefined?'['+e.dataset.i+']':e.dataset.l!==undefined?'[lane '+e.dataset.l+']':'');
 const full=e=>{const r=e.getBoundingClientRect();if(!(r.left>=-0.5&&r.top>=-0.5&&r.right<=W+0.5&&r.bottom<=H+0.5))return false;
  for(let a=e.parentElement;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.overflowX==='visible'&&s.overflowY==='visible')continue;
   const q=a.getBoundingClientRect();if(r.left<q.left-0.5||r.right>q.right+0.5||r.top<q.top-0.5||r.bottom>q.bottom+0.5)return false;}return true;};
 const hit=e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!t&&(t===e||e.contains(t));};
 const shown=e=>{for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<0.05)return false;}return true;};
 // a text inside the option cut by its own box (overflow) or by a fixed height
 const cut=e=>[...e.querySelectorAll('*')].some(x=>{const s=getComputedStyle(x);return (s.overflowY!=='visible'||s.overflowX!=='visible')&&(x.scrollHeight>x.clientHeight+1||x.scrollWidth>x.clientWidth+1)||s.textOverflow==='ellipsis'||+s.webkitLineClamp>0;});
 const L=document.querySelector('#info .astro-inline-options');const ls=L&&getComputedStyle(L);
 const scrolls=!!L&&L.scrollHeight>L.clientHeight+1;
 // a persistent affordance that does not depend on the platform scrollbar: scroll-attached and content-attached
 // backgrounds (edge shadows) on the list
 const afford=!!L&&/local/.test(ls.backgroundAttachment)&&/scroll/.test(ls.backgroundAttachment)&&(ls.backgroundImage.match(/gradient/g)||[]).length>=4;
 const list=L?L.getBoundingClientRect():null;
 const item=(e,i)=>{const r=e.getBoundingClientRect();return {i,name:name(e),shown:shown(e),full:full(e),w:Math.round(r.width),h:Math.round(r.height),hit:full(e)&&hit(e),cut:cut(e),
  inList:!!L&&L.contains(e),cx:r.left+r.width/2,cy:r.top+r.height/2,top:r.top,bottom:r.bottom};};
 const kind=window.__uiaKind;const sel=kind==='list-card'?'.astro-inline-option':kind==='board-card'?'#board .mc.astro-card-target':'#board .lane.astro-lane-target';
 const opts=[...document.querySelectorAll(sel)].map(item);const sk=document.querySelector('.astro-skip');
 const lanes=[...document.querySelectorAll('#board .lane')].map(l=>{const r=l.getBoundingClientRect(),t=full(l)?document.elementFromPoint(r.left+r.width/2,r.top+r.height/2):null;return {l:l.dataset.l,full:full(l),h:Math.round(r.height),hit:!!t&&l.contains(t)};});
 const de=document.scrollingElement;
 return {opts,skip:sk?item(sk,-1):null,lanes,scrolls,afford,scrollTop:L?L.scrollTop:0,list:list&&{top:list.top,bottom:list.bottom,cx:list.left+list.width/2,cy:list.top+list.height/2},
  docScroll:Math.max(0,de.scrollHeight-innerHeight),open:!!astroChoice,res:window.__uiaRes};})()`;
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
  await B.send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{let x=${seed};window.__uiaRnd=0;Math.random=()=>(window.__uiaRnd++,(x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);})();`},s);
  if(opt.css)await B.send('Page.addScriptToEvaluateOnNewDocument',{source:`addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.id='__uia_inject';st.textContent=${JSON.stringify(opt.css)};document.head.appendChild(st);});`},s);
  const ev=async e=>{const r=await B.send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s,60000);if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text||'').split('\n')[0]);return r.result.value;};
  await B.send('Page.navigate',{url:base},s);for(let i=0;i<150;i++){if(await ev("!!document.getElementById('splashPlay')").catch(()=>false))break;await sleep(100);}await ev(READY);
  const shot=async(name)=>{if(!shots)return;const {data}=await B.send('Page.captureScreenshot',{format:'png'},s);fs.writeFileSync(path.join(shots,`${lang}-${w}x${h}-${name}.png`),Buffer.from(data,'base64'));};
  // M12 ink: each text captured as is and with only that text transparent, on a frozen page
  const ink=async m=>{const bad=[];if(!m.texts.length)return bad;
   await ev(`(()=>{const st=document.createElement('style');st.id='__uia_still';st.textContent='*,*::before,*::after{transition:none!important;caret-color:transparent!important}';document.head.appendChild(st);return true;})()`);
   await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');await sleep(150);   // settled frame before freezing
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
     if(cs.length<3&&!t.retried){t.retried=true;await sleep(250);m.texts.push(t);continue;}   // one late repaint is not a defect
     if(cs.length<3&&process.env.UIA_DEBUG){fs.mkdirSync('/tmp/uiadbg',{recursive:true});const f='/tmp/uiadbg/'+t.label.replace(/\W+/g,'_').slice(0,40);fs.writeFileSync(f+'_A.png',Buffer.from(A,'base64'));fs.writeFileSync(f+'_B.png',Buffer.from(Bk,'base64'));fs.writeFileSync(f+'.json',JSON.stringify({clip,t}));}
     if(cs.length<3){const top=await ev(`(()=>{const e=document.elementFromPoint(${(l+r)/2},${(tp+b)/2});return e?(e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+[...e.classList].join('.')):'none';})()`);
      bad.push(t.label+' renders no visible ink (at its place: '+top+')');continue;}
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
  const scope=opt.scope||'all',doBase=scope!=='choice',stress=scope!=='base';
  if(doBase){await ev("library('loc','pick')");await ev(READY);const lh=await ev(LIBHEAD);rows[`${key} A-LIBHEAD library`]={ok:lh.ok,why:lh.why};await screen('library',{match:false});}
  await ev("closeOv();pickedHero='eng';heroPick();startMatch(false);render();true");if(doBase)await screen('match',{match:true});
  await ev(PLAY);if(doBase)await screen('midgame',{match:true});
  // MINOR-3: the opponent's hand count is the number drawn on its fan (one card back per card, a counter badge)
  {const h=await ev("(()=>{const f=document.querySelector('.opponent-fan');const a=getComputedStyle(f,'::after');return {backs:f.querySelectorAll('.card-back').length,hand:G.hand.e.length,content:a.content,display:a.display,vis:a.visibility};})()");
   rows[`${key} A-HANDCOUNT match`]={ok:h.backs===h.hand&&/counter\(gg-hand\)/.test(h.content)&&h.display!=='none'&&h.vis!=='hidden',why:JSON.stringify(h)};}
  if(stress){
  // --- stress states of the correction cycle ---
  const ids=await ev("LOCS.map(L=>L.id)");const longest=await ev("[...LOCS].sort((a,b)=>locText(b).length-locText(a).length).slice(0,3).map(L=>L.id)");
  const setLocs=l=>ev(`(()=>{G.locs=${JSON.stringify(l)}.map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];render();return true;})()`);
  // (the per-card hit grid runs in every screen and in A-PLACED; the 36-card and 9-location loops skip it)
  const plain=async()=>{await ev('window.__uiaCards=false;1');const m=await ev(MEASURE);await ev('window.__uiaCards=true;1');return [...(m.scrollY||m.scrollX?[`scroll ${m.scrollX}×${m.scrollY}`]:[]),...m.overlap.map(x=>'overlap: '+x),...m.small.map(x=>'small: '+x),...m.hit.map(x=>'hit: '+x)];};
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
  // MAJOR-1: every option is reached (by a real touch scroll of the list when it scrolls), readable, ≥ 44, hit, and a
  // real tap on it resolves the choice with exactly that option; "leave as is" (only when legal) resolves with none;
  // scrolling never selects; the board stays in view; the game state and the RNG do not move while choosing.
  const snap="JSON.stringify({h:G.hand,d:G.deck,b:G.board.map(l=>l.map(c=>[c.uid,c.def.id,c.owner,c.revealed])),t:G.turn,s:G.spent,r:window.__uiaRnd})";
  // real touch input (Input.dispatchTouchEvent): a finger drag on the list, a tap = touch start and end
  const touch=(type,pts)=>B.send('Input.dispatchTouchEvent',{type,touchPoints:pts},s,20000);
  const scrollList=async(st,dy)=>{const x=Math.round(st.list.cx),y0=Math.round(dy>0?st.list.bottom-8:st.list.top+8),steps=Math.max(4,Math.ceil(Math.abs(dy)/14));
   await touch('touchStart',[{x,y:y0}]);for(let k=1;k<=steps;k++){await touch('touchMove',[{x,y:Math.round(y0-dy*k/steps)}]);await sleep(16);}await touch('touchEnd',[]);await sleep(250);
   // the list has come to rest (no inertia left) before anything is measured or tapped — a loaded machine is slower
   for(let i=0,p=null;i<20;i++){const q=await ev("(()=>{const l=document.querySelector('#info .astro-inline-options');return l?l.scrollTop:-1})()");if(q===p)break;p=q;await sleep(100);}};
  const tap=async(x,y)=>{await touch('touchStart',[{x:Math.round(x),y:Math.round(y)}]);await sleep(40);await touch('touchEnd',[]);await sleep(150);};
  const reach=async(i,bad)=>{let st=await ev(CHOICE_STATE);for(let k=0;k<14;k++){const o=st.opts[i];if(!o||o.full||!o.inList||!st.scrolls)return st;
    const before=st.scrollTop,room=Math.max(48,st.list.bottom-st.list.top-10);const need=o.bottom>st.list.bottom?o.bottom-st.list.bottom+12:-(st.list.top-o.top+12);const dy=Math.sign(need)*Math.min(room,Math.max(48,Math.abs(need)));   // a real scroll stroke (beyond the tap slop)
    await scrollList(st,dy);st=await ev(CHOICE_STATE);if(!st.open){bad.push('a scroll gesture selected an option');return st;}
    if(Math.abs(st.scrollTop-before)<1){bad.push(`option ${i}: the list does not scroll (scroll trap)`);return st;}}return st;};
  const choice=async(label,open,kind,n,optional)=>{const bad=[];await ev(`window.__uiaKind=${JSON.stringify(kind)};window.__uiaRes=undefined;true`);
   await ev(open);await sleep(200);const s0=await ev(snap);await screen(label,{match:true});let st=await ev(CHOICE_STATE);
   if(st.opts.length!==n)bad.push('options shown '+st.opts.length+' of '+n);
   if(st.docScroll)bad.push('the document scrolls '+st.docScroll+' px');
   if(st.scrolls&&!st.afford)bad.push('the list scrolls without a persistent scroll sign');
   if(kind!=='list-card'&&st.scrolls)bad.push('a board choice scrolls');
   for(const l of st.lanes)if(!l.full||l.h<43.5||!l.hit)bad.push(`board lane ${l.l} not in view (${l.h} px${l.hit?'':', covered'})`);
   if(optional){if(!st.skip||!st.skip.shown)bad.push('leave-as-is missing');else{if(!st.skip.full)bad.push('leave-as-is not fully visible');if(st.skip.w<43.5||st.skip.h<43.5)bad.push(`leave-as-is ${st.skip.w}×${st.skip.h}`);if(!st.skip.hit)bad.push('leave-as-is not hit');if(st.skip.inList)bad.push('leave-as-is scrolls with the list');}}
   else if(st.skip)bad.push('leave-as-is shown for a mandatory choice');
   for(let i=0;i<st.opts.length;i++){st=await reach(i,bad);const o=st.opts[i];if(!o)continue;
    if(!o.shown)bad.push(`option ${i} hidden`);else if(!o.full)bad.push(`option ${i} never fully visible`);else{if(o.w<43.5||o.h<43.5)bad.push(`option ${i} ${o.w}×${o.h}`);if(!o.hit)bad.push(`option ${i} not hit`);}
    if(o.cut)bad.push(`option ${i}: text cut`);}
   if(await ev(snap)!==s0)bad.push('the game state or the RNG moved while choosing');
   await ev("(()=>{astroChoice=null;G.info=null;render();return true;})()");
   // real taps: each option (the last one included) and leave-as-is resolve the port's promise with exactly that value
   const targets=[...Array(n).keys(),...(optional?['skip']:[])];
   for(const t of targets){await ev(`window.__uiaRes=undefined;true`);await ev(open.replace("UI_VIEW.","window.__uiaP=UI_VIEW."));
    await ev("window.__uiaP.then(v=>{window.__uiaRes=v===null?'none':v&&v.uid!==undefined?'uid:'+v.uid:'lane:'+v;});true");await sleep(150);
    const want=await ev(t==='skip'?"'none'":kind==='lane'?`'lane:'+[...document.querySelectorAll('#board .lane.astro-lane-target')][${t}].dataset.l`:kind==='board-card'?`'uid:'+[...document.querySelectorAll('#board .mc.astro-card-target')][${t}].dataset.uid`:`'uid:'+astroChoice.cards[+[...document.querySelectorAll('.astro-inline-option')][${t}].dataset.i].uid`);
    let q=t==='skip'?await ev(CHOICE_STATE):await reach(t,bad);const el=t==='skip'?q.skip:q.opts[t];
    if(!q.open){bad.push(`reaching ${t==='skip'?'leave-as-is':'option '+t} resolved the choice without a tap`);}
    else if(el&&el.full){await tap(el.cx,el.cy);await sleep(100);const got=await ev('window.__uiaRes');if(got!==want)bad.push(`tap on ${t==='skip'?'leave-as-is':'option '+t}: resolved ${got} instead of ${want}`);}
    await ev("(()=>{astroChoice=null;G.info=null;render();return true;})()");}
   if(await ev(snap)!==s0)bad.push('the game state or the RNG moved after resolving through the view');
   rows[`${key} A-CHOICE ${label}`]={ok:!bad.length,why:[...new Set(bad)].slice(0,6).join('; ')+(bad.length>6?` (+${bad.length-6})`:'')};};
  await setLocs(longest);
  // list-card: 1…7 options; the seven longest texts of each faction for 7
  for(let n=1;n<=7;n++)for(const f of (n===7?['eng','ast','kee']:[['eng','ast','kee'][n%3]])){
   await choice(`choice-list${n}-${f}`,`(()=>{const cs=CARDS.filter(d=>d.f==='${f}').sort((a,b)=>cardText(b).length-cardText(a).length).slice(0,${n}).map((d,i)=>({uid:9000+i,def:d,owner:'e'}));G.hand.e=cs;UI_VIEW.chooseCard('list-card','Астромантка: выбери карту соперника для сброса',cs,${n%2===0});return true;})()`,'list-card',n,n%2===0);}
  {const n=await ev("G.board.flat().filter(c=>c.owner==='p'&&c.revealed).length");
   await choice('choice-board',`(()=>{const cs=G.board.flat().filter(c=>c.owner==='p'&&c.revealed);UI_VIEW.chooseCard('board-card','Сверхновая: выбери свою карту для перемещения',cs,true);return true;})()`,'board-card',n,true);}
  await choice('choice-lane',`(()=>{UI_VIEW.chooseLane('Сверхновая: выбери новую локацию',[0,1,2],true);return true;})()`,'lane',3,true);
  // MAJOR-2 (SI 7430191088): 1–4 cards on each side of every location (own pending, opponent revealed), the three
  // longest rules, planning phase. Every placed card: ≥ 44×44, on screen, its area not overlapping a neighbour's, hit
  // at its centre; a real tap on an opponent card shows exactly that card; a real tap on an own pending card takes
  // exactly that card back to the hand and leaves every other card where it was.
  // MAJOR-2/MAJOR-3: k cards on each side of every lane (the longest rules), the opponent's revealed or face down.
  const PLACE=(k,hidden)=>`(()=>{astroChoice=null;G.phase='plan';G.sel=null;G.info=null;G.locs=${JSON.stringify(longest)}.map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];
   let u=7000;for(let l=0;l<3;l++)G.board[l]=[];
   for(let l=0;l<3;l++)for(let i=0;i<${k};i++){const e={uid:u++,def:CARDS.filter(d=>d.f===G.fac.e)[(l*4+i)%12],owner:'e',revealed:${hidden?'false':'true'},lane:l,pending:false,buff:0,paid:0};G.board[l].push(e);
    const p={uid:u++,def:CARDS.filter(d=>d.f===G.fac.p)[(l*4+i)%12],owner:'p',revealed:false,lane:-1,pending:false,buff:0,paid:0};G.hand.p.push(p);place('p',p,l);}
   G.spent.p=0;render();return true;})()`;
  // Geometry by actual hit testing: for every placed card (both sides) the largest square of points (2-px grid) where
  // elementFromPoint gives the card itself — the effective own target, which counts rounded corners, clipping and
  // foreign overlays — must be at least 44×44; no point of the card is painted over by another element (any share);
  // the card misses only boundary/rounded-corner samples;
  // the boxes of two cards never overlap.
  const PGEOM=String.raw`(()=>{const W=innerWidth,H=innerHeight,bad=[],st=2;const cs=[...document.querySelectorAll('#board .mc')];const R=cs.map(e=>e.getBoundingClientRect());
   const own=(e,x,y)=>{if(x<0||y<0||x>=W||y>=H)return false;const t=document.elementFromPoint(x,y);return !!(t&&t.closest&&t.closest('.mc')===e);};
   const sq=(e,r)=>{const cols=Math.max(1,Math.ceil(r.width/st)),rows=Math.max(1,Math.ceil(r.height/st));let best=0,bi=0,bj=0,prev=new Array(cols).fill(0),tot=0,cov=0;const by={};
    const ptKind=(e,r,rad,x,y,t)=>{if(!t||!t.contains(e))return 'occluded';const dx=Math.min(x-r.left,r.right-x),dy=Math.min(y-r.top,r.bottom-y);if(dx<1.5||dy<1.5)return 'edge';if(dx<rad+1.5&&dy<rad+1.5&&Math.hypot(rad-dx,rad-dy)>rad-1.5)return 'edge';return 'hole';};const rad=parseFloat(getComputedStyle(e).borderTopLeftRadius)||0;
    for(let j=0;j<rows;j++){const cur=new Array(cols).fill(0);for(let i=0;i<cols;i++){const x=r.left+i*st+1,y=r.top+j*st+1;const o=own(e,x,y);
      if(!o&&x<r.right&&y<r.bottom){const t=(x>=0&&y>=0&&x<W&&y<H)?document.elementFromPoint(x,y):null;const pk=ptKind(e,r,rad,x,y,t);if(pk==='occluded')cov++;else if(pk==='hole')tot++;
       if(pk!=='edge'){const k=(pk==='hole'?'hole: ':'')+(!t?'off screen':t.id?'#'+t.id:(t.closest('[id]')?'#'+t.closest('[id]').id:'')+'>'+(typeof t.className==='string'?t.className.split(' ')[0]:t.tagName));by[k]=(by[k]||0)+1;}}
      cur[i]=o?(i&&j?Math.min(prev[i],cur[i-1],prev[i-1]):0)+1:0;if(cur[i]>best){best=cur[i];bi=i;bj=j;}}prev=cur;}
    const side=best*st,x1=r.left+bi*st+1,y1=r.top+bj*st+1;return {side,x0:x1-side+st,y0:y1-side+st,x1,y1,occ:cov,holes:tot,by};};
   const list=cs.map((e,i)=>{const r=R[i],q=sq(e,r),c=findCard(+e.dataset.uid),id=(c.owner==='p'?'own ':'opponent ')+e.dataset.uid;
    if(r.left<-0.5||r.top<-0.5||r.right>W+0.5||r.bottom>H+0.5)bad.push(id+' off screen');
    if(q.side<44)bad.push(id+' effective target '+q.side+' px (box '+Math.round(r.width)+'×'+Math.round(r.height)+')');
    const fk=Object.entries(q.by).sort((a,b)=>b[1]-a[1]).map(([k])=>k);if(q.occ||q.holes)bad.push(id+(q.occ?' occluded at '+q.occ+' points':'')+(q.holes?' not hit at '+q.holes+' inner points':'')+' ('+fk.slice(0,2).join(', ')+')');
    for(let j=i+1;j<cs.length;j++){const o=R[j];if(r.left<o.right-0.5&&r.right>o.left+0.5&&r.top<o.bottom-0.5&&r.bottom>o.top+0.5)bad.push('cards '+e.dataset.uid+' and '+cs[j].dataset.uid+' overlap');}
    return {uid:+e.dataset.uid,lane:c.lane,own:c.owner==='p',revealed:!!c.revealed,cx:(q.x0+q.x1)/2,cy:(q.y0+q.y1)/2,pts:[[(q.x0+q.x1)/2,(q.y0+q.y1)/2,'centre'],[q.x0+3,q.y0+3,'top-left'],[q.x1-3,q.y0+3,'top-right'],[q.x0+3,q.y1-3,'bottom-left'],[q.x1-3,q.y1-3,'bottom-right']]};});
   return {bad,list};})()`;
  const firsts=l=>[...new Set(l.map(c=>c.lane))].map(n=>l.find(c=>c.lane===n));
  for(const hidden of [false,true])for(let k=1;k<=4;k++){const bad=[];await ev(PLACE(k,hidden));await sleep(150);if(k===4&&!hidden)await screen('placed-4',{match:true});if(k===4&&hidden)await screen('placed-4-hidden',{match:true});
   let g=await ev(PGEOM);bad.push(...g.bad);
   // the opponent's cards: a real tap (centre; the four corners of the effective square on the first card of each lane)
   // shows that very card (or «not revealed yet»), nothing else changes
   const opp=g.list.filter(c=>!c.own),oppF=firsts(opp);
   for(const c of opp)for(const [x,y,where] of (oppF.includes(c)&&!hidden?c.pts:c.pts.slice(0,1))){await ev("(()=>{G.info=null;render();return 1})()");const before=await ev("JSON.stringify([G.board.map(l=>l.map(c=>c.uid)),G.hand.p.map(c=>c.uid)])");await tap(x,y);
    const got=await ev(`(()=>{const c=findCard(${c.uid});return typeof G.info==='string'&&(c.revealed?G.info.includes(cardName(c.def)):G.info===tx('info.enemyHidden','Карта врага ещё не раскрыта.'));})()`);
    if(!got)bad.push(`${where} tap on opponent card ${c.uid} did not show it`);if(await ev("JSON.stringify([G.board.map(l=>l.map(c=>c.uid)),G.hand.p.map(c=>c.uid)])")!==before)bad.push(`${where} tap on opponent card ${c.uid} changed the board`);}
   // own pending cards: a real tap (centre; corners on the first card of each lane) takes back exactly that card
   // (own cards are the same in both opponent variants: their taps run once, with the opponent's cards revealed)
   const mine=hidden?[]:g.list.filter(c=>c.own),mineF=firsts(mine);
   for(const c of mine)for(const where of (mineF.includes(c)?['centre','top-left','top-right','bottom-left','bottom-right']:['centre'])){await ev(PLACE(k,hidden));await sleep(60);const g2=await ev(PGEOM);const me=g2.list.find(x=>x.uid===c.uid);const [x,y]=me.pts.find(p=>p[2]===where);
    const before=await ev("JSON.stringify(G.board.map(l=>l.map(c=>c.uid)))");await tap(x,y);
    const after=await ev(`(()=>({back:G.hand.p.some(c=>c.uid===${c.uid}),board:JSON.stringify(G.board.map(l=>l.map(c=>c.uid).filter(u=>u!==${c.uid})))}))()`);
    if(!after.back)bad.push(`${where} tap on own card ${c.uid} did not take it back`);if(after.board!==JSON.stringify(JSON.parse(before).map(l=>l.filter(u=>u!==c.uid))))bad.push(`${where} tap on own card ${c.uid} moved another card`);}
   rows[`${key} A-PLACED ${k} per side${hidden?' (opponent face down)':''}`]={ok:!bad.length,why:[...new Set(bad)].slice(0,6).join('; ')+(bad.length>6?` (+${bad.length-6})`:'')};}
  await ev(PLACE(2));
  // HOLD-1/2 (UI-06 minimum): «View game board» folds the choice away — the board, all rules and the own hand are
  // visible, every tap on the table is swallowed (no choice, placement or state change), the view survives a
  // rotation, «Return to selection» brings back exactly the same options; twice; then a real tap on the last option
  // resolves with it. Lane choice: tapping a lit lane while viewing does not choose it.
  const VIEWSTATE=String.raw`(()=>{const W=innerWidth,H=innerHeight;const vis=e=>{if(!e)return false;for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.display==='none'||s.visibility==='hidden')return false;}const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
   const box=e=>{const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,in:r.left>=-0.5&&r.top>=-0.5&&r.right<=W+0.5&&r.bottom<=H+0.5};};
   const v=document.getElementById('viewBoardBtn'),b=document.getElementById('backToChoiceBtn');
   const rules=[...document.querySelectorAll('#board .loc .lt')];const hand=[...document.querySelectorAll('#hand .hc')];
   return {viewing:document.body.classList.contains('gg-view-board'),panel:vis(document.querySelector('#info .astro-inline')),view:vis(v)?box(v):null,back:vis(b)?box(b):null,
    rules:rules.length===3&&rules.every(e=>vis(e)&&box(e).in&&e.scrollHeight<=e.clientHeight+1),hand:hand.length>0&&hand.every(e=>vis(e)),handN:hand.length,
    opts:astroChoice?(astroChoice.cards||astroChoice.lanes).map(c=>c&&c.uid!==undefined?c.uid:c).join(','):null,
    lane:(()=>{const l=document.querySelector('#board .lane');return l?box(l):null;})(),card:(()=>{const c=document.querySelector('#hand .hc');return c?box(c):null;})(),
    mc:(()=>{const c=document.querySelector('#board .mc');return c?box(c):null;})(),docScroll:Math.max(0,document.scrollingElement.scrollHeight-innerHeight)};})()`;
  const view=async(label,open,optsN,kind)=>{const bad=[];await ev("window.__uiaRes=undefined;true");await ev(open.replace("UI_VIEW.","window.__uiaP=UI_VIEW."));
   await ev("window.__uiaP.then(v=>{window.__uiaRes=v===null?'none':v&&v.uid!==undefined?'uid:'+v.uid:'lane:'+v;});true");await sleep(200);
   const st0=await ev(VIEWSTATE);const s0=await ev(snap);
   for(let round=1;round<=2;round++){let st=await ev(VIEWSTATE);
    if(!st.view||!st.view.in||st.view.w<43.5||st.view.h<43.5){bad.push(`round ${round}: «View game board» not usable`);break;}
    await tap(st.view.x,st.view.y);await sleep(150);st=await ev(VIEWSTATE);if(round===1)await screen(label+'-view',{match:true});
    if(!st.viewing||st.panel)bad.push(`round ${round}: the panel did not fold away`);
    if(!st.rules)bad.push(`round ${round}: location rules not all visible while viewing`);if(!st.hand)bad.push(`round ${round}: own hand not visible while viewing`);
    if(st.docScroll)bad.push(`round ${round}: the document scrolls ${st.docScroll}`);
    if(!st.back||!st.back.in||st.back.w<43.5||st.back.h<43.5)bad.push(`round ${round}: «Return to selection» not usable`);
    // taps on the table while viewing: a lane (a lit lane in a lane choice), a placed card, a hand card
    for(const t of [st.lane,st.mc,st.card].filter(Boolean)){await tap(t.x,t.y);await sleep(80);}
    const after=await ev(VIEWSTATE);if(after.opts!==st0.opts||await ev('window.__uiaRes')!==undefined)bad.push(`round ${round}: a tap while viewing chose or closed the choice`);
    if(await ev(snap)!==s0)bad.push(`round ${round}: a tap while viewing changed the game state or the RNG`);if(await ev('G.sel')!==null)bad.push(`round ${round}: a tap while viewing selected a card`);
    if(round===1&&w<h){await metrics(h,w);await sleep(250);const r=await ev(VIEWSTATE);if(!r.viewing||!r.back||!r.back.in)bad.push('rotation lost the board view or its return button');await metrics(w,h);await sleep(250);}
    st=await ev(VIEWSTATE);if(st.back)await tap(st.back.x,st.back.y);await sleep(150);st=await ev(VIEWSTATE);
    if(st.viewing||!st.panel)bad.push(`round ${round}: «Return to selection» did not bring the panel back`);if(st.opts!==st0.opts)bad.push(`round ${round}: options changed (${st.opts} vs ${st0.opts})`);}
   if(await ev(snap)!==s0)bad.push('the game state or the RNG moved during view/return');
   // after returning, the last option is still reached and chosen by a real tap
   // (if a tap while viewing already closed the choice, the row fails here instead of the run being incomplete)
   try{
   const last=optsN-1;const want=await ev(kind==='lane'?`'lane:'+[...document.querySelectorAll('#board .lane.astro-lane-target')][${last}].dataset.l`:`'uid:'+astroChoice.cards[+[...document.querySelectorAll('.astro-inline-option')][${last}].dataset.i].uid`);
   const q=await reach(last,bad);const el=q.opts[last];if(el&&el.full){await tap(el.cx,el.cy);await sleep(120);const got=await ev('window.__uiaRes');if(got!==want)bad.push(`after view/return the last option resolved ${got} instead of ${want}`);}else bad.push('after view/return the last option is not reachable');
   }catch(e){bad.push('the choice is gone after view/return ('+String(e&&e.message||e).slice(0,80)+')');}
   await ev("(()=>{astroChoice=null;G.info=null;endBoardView();render();return true;})()");
   rows[`${key} A-VIEWBOARD ${label}`]={ok:!bad.length,why:[...new Set(bad)].slice(0,6).join('; ')};};
  await ev(`window.__uiaKind='list-card';true`);
  await view('list7',`(()=>{const cs=CARDS.filter(d=>d.f==='ast').sort((a,b)=>cardText(b).length-cardText(a).length).slice(0,7).map((d,i)=>({uid:9100+i,def:d,owner:'e'}));G.hand.e=cs;UI_VIEW.chooseCard('list-card','Астромантка: выбери карту соперника для сброса',cs,false);return true;})()`,7,'list-card');
  await ev(`window.__uiaKind='lane';true`);
  await view('lane',`(()=>{UI_VIEW.chooseLane('Сверхновая: выбери новую локацию',[0,1,2],true);return true;})()`,3,'lane');
  // Architect 7440513639 (#53 UI-06 / #94 no NEW/WORSE): an open choice is modal for ordinary drag — real finger drags
  // hand→lane and placed card→hand neither start, move nor commit while a list, board-card or lane choice is open
  // (panel and board view), a choice opened in the middle of a drag clears the ghost and the highlights and the drop
  // does nothing; the promise, the choice object, its options and order, the selection, the game state and the RNG
  // stay; the same drags work outside a choice (positive) and a cancelled drag (pointercancel) does nothing.
  {const bad=[];
   const DS=String.raw`(()=>({ghost:document.querySelectorAll('.drag-ghost').length,drop:document.querySelectorAll('.drop-target').length,
     board:JSON.stringify(G.board.map(l=>l.map(c=>c.uid+(c.pending?'p':'')))),hand:G.hand.p.map(c=>c.uid).join(','),sel:G.sel,res:window.__uiaRes,
     same:!!astroChoice&&astroChoice===window.__uiaAC,opts:astroChoice?JSON.stringify((astroChoice.cards||astroChoice.lanes).map(c=>c&&c.uid!==undefined?c.uid:c)):null}))()`;
   const GEO=String.raw`(()=>{const vis=e=>{if(!e)return false;for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.display==='none'||s.visibility==='hidden')return false;}const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight;};
     const ctr=e=>{const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};};
     const hc=[...document.querySelectorAll('#hand .hc')].find(e=>{const k=G.hand.p.find(x=>x.uid===+e.dataset.uid);return vis(e)&&k&&effCost('p',k)<=G.turn-G.spent.p;});
     const l=[0,1,2].find(l=>canPlay('p',l));const loc=l===undefined?null:document.querySelector('#board .lane[data-l="'+l+'"] .loc');
     const pend=[...document.querySelectorAll('#board .mc.pending')].find(vis);const hand=document.getElementById('hand');
     return {hc:hc?{uid:+hc.dataset.uid,...ctr(hc)}:null,lane:loc&&vis(loc)?{l,...ctr(loc)}:null,pend:pend?{uid:+pend.dataset.uid,...ctr(pend)}:null,hand:vis(hand)?ctr(hand):null};})()`;
   const drag=async(a,b,mid,end='touchEnd')=>{const steps=10,v=a.y+Math.sign(b.y-a.y||-1)*24;const pts=[[a.x,a.y+(v-a.y)/2],[a.x,v]];for(let k=1;k<=steps-2;k++)pts.push([a.x+(b.x-a.x)*k/(steps-2),v+(b.y-v)*k/(steps-2)]);
    await touch('touchStart',[{x:Math.round(a.x),y:Math.round(a.y)}]);await sleep(30);
    for(let k=0;k<pts.length;k++){await touch('touchMove',[{x:Math.round(pts[k][0]),y:Math.round(pts[k][1])}]);await sleep(16);if(mid&&k===4)await mid();}
    await touch(end,end==='touchEnd'?[]:[]);await sleep(220);};
   const reset=async()=>{await ev("(()=>{astroChoice=null;endBoardView();window.__uiaRes=undefined;window.__uiaAC=null;return 1})()");await ev(PLACE(1));await sleep(120);};
   const OPEN={list:`(()=>{const cs=CARDS.filter(d=>d.f==='kee').slice(0,3).map((d,i)=>({uid:9200+i,def:d,owner:'e'}));G.hand.e=cs;UI_VIEW.chooseCard('list-card','Астромантка: выбери карту соперника для сброса',cs,true);return 1;})()`,
    board:`(()=>{UI_VIEW.chooseCard('board-card','Сверхновая: выбери свою карту для перемещения',G.board.flat().filter(c=>c.owner==='p'),true);return 1;})()`,
    lane:`(()=>{UI_VIEW.chooseLane('Сверхновая: выбери новую локацию',[0,1,2],true);return 1;})()`};
   const open=async kind=>{await ev(OPEN[kind].replace('UI_VIEW.','window.__uiaP=UI_VIEW.'));await ev("window.__uiaAC=astroChoice;window.__uiaP.then(v=>{window.__uiaRes=v===null?'none':v&&v.uid!==undefined?'uid:'+v.uid:'lane:'+v;});1");await sleep(150);};
   const still=async(label,d0,s0)=>{const d=await ev(DS);
    if(d.ghost||d.drop)bad.push(label+': a drag ghost or a highlight is shown');if(d.board!==d0.board||d.hand!==d0.hand)bad.push(label+': the drag moved a card');
    if(d.res!==undefined)bad.push(label+': the choice was resolved');if(!d.same||d.opts!==d0.opts)bad.push(label+': the choice or its options changed');
    if(d.sel!==d0.sel)bad.push(label+': the selection changed');if(await ev(snap)!==s0)bad.push(label+': the game state or the RNG changed');};
   // positive controls outside a choice: hand→lane plays, placed card→hand takes back, a cancelled drag does nothing
   await reset();{let g=await ev(GEO);if(!g.hc||!g.lane)bad.push('positive: no playable hand card or lane');else{await drag(g.hc,g.lane);const d=await ev(DS);
     if(!JSON.parse(d.board)[g.lane.l].includes(g.hc.uid+'p'))bad.push('positive: an ordinary drag hand→lane did not play the card');if(d.ghost||d.drop)bad.push('positive: the ghost stayed');}}
   await reset();{let g=await ev(GEO);if(!g.pend||!g.hand)bad.push('positive: no placed card or hand');else{await drag(g.pend,g.hand);const d=await ev(DS);
     if(!d.hand.split(',').includes(String(g.pend.uid)))bad.push('positive: an ordinary drag card→hand did not take it back');}}
   await reset();{let g=await ev(GEO);const b0=(await ev(DS)).board;let ghost=0;await drag(g.hc,g.lane,async()=>{ghost=(await ev(DS)).ghost;},'touchCancel');const d=await ev(DS);
     if(!ghost)bad.push('positive: the drag did not start (no ghost)');if(d.ghost||d.drop||d.board!==b0)bad.push('pointercancel: the cancelled drag left a ghost or moved a card');}
   // inside a choice: panel and board view, every kind; rotation in the middle of a drag (portrait phones)
   for(const kind of ['list','board','lane'])for(const mode of ['panel','view']){await reset();await open(kind);
    if(mode==='view'){const v=await ev("(()=>{const b=document.getElementById('viewBoardBtn');const r=b.getBoundingClientRect();return r.width?{x:r.left+r.width/2,y:r.top+r.height/2}:null})()");if(!v){bad.push(kind+' view: no «View game board»');continue;}await tap(v.x,v.y);}
    const d0=await ev(DS),s0=await ev(snap);let g=await ev(GEO),done=0;
    if(g.hc&&g.lane){await drag(g.hc,g.lane);await still(`${kind} ${mode}: hand→lane`,d0,s0);done++;}
    if(g.pend&&g.hand){await drag(g.pend,g.hand);await still(`${kind} ${mode}: card→hand`,d0,s0);done++;}
    if(g.hc&&g.lane&&w<h&&mode==='panel'){await drag(g.hc,g.lane,async()=>{await metrics(h,w);await sleep(150);await metrics(w,h);await sleep(150);});await still(`${kind} ${mode}: hand→lane with rotation`,d0,s0);}
    if(!done&&mode==='view')bad.push(`${kind} ${mode}: nothing to drag (hand or board not shown)`);}
   // a choice opened in the middle of a drag: the ghost and the highlights go, the drop does nothing
   for(const [kind,what] of [['list','hand→lane'],['lane','card→hand']]){await reset();const g=await ev(GEO);const a=what==='hand→lane'?g.hc:g.pend,b=what==='hand→lane'?g.lane:g.hand;
    if(!a||!b){bad.push('mid-gesture '+what+': nothing to drag');continue;}let d0=null,s0=null,ghost=0;
    await drag(a,b,async()=>{ghost=(await ev(DS)).ghost;await open(kind);d0=await ev(DS);s0=await ev(snap);if(d0.ghost||d0.drop)bad.push(`mid-gesture ${what}: the ghost or a highlight stays when the choice opens`);});
    if(!ghost)bad.push(`mid-gesture ${what}: the drag had not started`);else await still(`mid-gesture ${what} (${kind} choice)`,d0,s0);}
   await ev("(()=>{astroChoice=null;endBoardView();G.info=null;render();return 1})()");
   rows[`${key} A-DRAG choice modal`]={ok:!bad.length,why:[...new Set(bad)].slice(0,6).join('; ')+(bad.length>6?` (+${bad.length-6})`:'')};}
  // Architect 7454502983: the opponent's faction name stays visible and readable on every board, choice and view,
  // for every faction: present (the localized name), not clipped, at least 13 px as rendered, not under another
  // element, its box clear of the board, the cards, the opponent's fan and deck and the controls.
  {const bad=[];const OPP=String.raw`(()=>{const W=innerWidth,H=innerHeight,out=[];const w=document.getElementById('eWho'),b=w&&w.querySelector('b');
    const vis=e=>{for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0)return false;}const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
    if(!b||!vis(b))return ['the opponent’s name is not shown'];if(b.textContent.trim()!==facName(G.fac.e))out.push('name «'+b.textContent+'» instead of «'+facName(G.fac.e)+'»');
    const r=b.getBoundingClientRect(),q=w.getBoundingClientRect();let k=1;for(let a=b;a&&a!==document.documentElement;a=a.parentElement){const t=getComputedStyle(a).transform;if(t&&t!=='none'){const m=new DOMMatrixReadOnly(t);k*=Math.sqrt(Math.abs(m.a*m.d-m.b*m.c));}}
    const fs=parseFloat(getComputedStyle(b).fontSize)*k;if(fs<12.95)out.push('name '+fs.toFixed(1)+' px');
    if(r.left<-0.5||r.top<-0.5||r.right>W+0.5||r.bottom>H+0.5)out.push('name off screen');if(b.scrollWidth>b.clientWidth+1||r.right>q.right+0.5||r.bottom>q.bottom+0.5||r.top<q.top-0.5)out.push('name clipped');
    for(const[x,y] of [[r.left+2,r.top+r.height/2],[(r.left+r.right)/2,r.top+r.height/2],[r.right-2,r.top+r.height/2]]){const t=document.elementFromPoint(x,y);if(!t||!w.contains(t)){out.push('name under '+(t?(t.id||t.className):'?'));break;}}
    for(const e of document.querySelectorAll('#board,#board .mc,.opponent-fan,#opponentReserve .table-deck,#opponentReserve .card-back,button,#turn')){if(!vis(e))continue;const o=e.getBoundingClientRect();
     if(q.left<o.right-0.5&&q.right>o.left+0.5&&q.top<o.bottom-0.5&&q.bottom>o.top+0.5){out.push('name box overlaps '+(e.id?'#'+e.id:e.className.split(' ')[0]));}}
    return [...new Set(out)];})()`;
   const fac0=await ev('G.fac.e');
   for(const f of ['eng','kee','ast']){await ev(`(()=>{G.fac.e='${f}';return 1})()`);
    for(const k of [0,1,4]){await ev(PLACE(k));await sleep(80);bad.push(...(await ev(OPP)).map(x=>`${f} ${k} per side: ${x}`));}
    await ev(PLACE(4));await ev(`(()=>{const cs=CARDS.filter(d=>d.f==='kee').slice(0,3).map((d,i)=>({uid:9300+i,def:d,owner:'e'}));UI_VIEW.chooseCard('list-card','Астромантка: выбери карту соперника для сброса',cs,true);return 1;})()`);await sleep(120);
    bad.push(...(await ev(OPP)).map(x=>`${f} list choice: ${x}`));
    await ev("(()=>{document.body.classList.add('gg-view-board');return 1})()");await sleep(80);bad.push(...(await ev(OPP)).map(x=>`${f} board view: ${x}`));
    await ev("(()=>{astroChoice=null;endBoardView();G.info=null;render();return 1})()");}
   await ev(`(()=>{G.fac.e=${JSON.stringify(fac0)};render();return 1})()`);
   rows[`${key} A-OPPNAME faction name`]={ok:!bad.length,why:[...new Set(bad)].slice(0,6).join('; ')+(bad.length>6?` (+${bad.length-6})`:'')};}
  // Architect 7454502983: the selection of a hand card while a choice is pending (unchanged from main) acts on
  // nothing: a real tap and Enter on a hand card leave the choice (object, options, promise), the board, hands,
  // decks, energy, turn and the RNG as they were; a lane tap after it plays nothing; the choice panel stays.
  {const bad=[];await ev(PLACE(1));
   await ev("(()=>{window.__uiaRes=undefined;window.__uiaP=UI_VIEW.chooseCard('board-card','Сверхновая: выбери свою карту для перемещения',G.board.flat().filter(c=>c.owner==='p'),true);window.__uiaAC=astroChoice;window.__uiaP.then(v=>{window.__uiaRes=v===null?'none':'uid:'+(v&&v.uid);});return 1})()");await sleep(150);
   const CS=String.raw`(()=>({same:astroChoice===window.__uiaAC,opts:astroChoice?astroChoice.cards.map(c=>c.uid).join(','):null,res:window.__uiaRes,panel:!!document.querySelector('#info .astro-inline')}))()`;
   const s0=await ev(snap),c0=await ev(CS);
   const hc=await ev("(()=>{const e=[...document.querySelectorAll('#hand .hc')].find(e=>{const r=e.getBoundingClientRect();const s=getComputedStyle(document.getElementById('hand'));return s.display!=='none'&&r.width>0&&r.bottom<=innerHeight;});if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,uid:+e.dataset.uid}})()");
   if(hc){await tap(hc.x,hc.y);await ev(`(()=>{const e=document.querySelector('#hand .hc[data-uid="${hc.uid}"]');if(e)e.focus();return 1})()`);
    for(const t of ['keyDown','keyUp'])await B.send('Input.dispatchKeyEvent',{type:t,key:'Enter',code:'Enter',windowsVirtualKeyCode:13},s);await sleep(120);
    const l=await ev("(()=>{const e=[...document.querySelectorAll('#board .loc')][0];const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");await tap(l.x,l.y);}
   const c1=await ev(CS);if(!c1.same||c1.opts!==c0.opts||c1.res!==undefined||!c1.panel)bad.push('the pending choice changed or closed');if(await ev(snap)!==s0)bad.push('a hand selection during the choice changed the game state or the RNG');
   rows[`${key} A-CHOICESEL hand selection during a choice${hc?'':' (hand not shown during the choice)'}`]={ok:!bad.length,why:bad.join('; ')};
   await ev("(()=>{astroChoice=null;endBoardView();G.sel=null;G.info=null;render();return 1})()");}
  }
  if(doBase&&opt.rotate&&w<h){await metrics(h,w);await sleep(300);await screen('rotated',{match:true});await metrics(w,h);await sleep(300);await screen('rotated-back',{match:true});}
  // First Battle (the tutorial match) in the same frame
  if(doBase){await ev("document.body.classList.remove('first-battle');Tutorial.start();render();true");await sleep(300);await screen('tutorial',{match:true});}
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
async function pwaFrom(oldRef){const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'uia-pwa-'));const oldDir=path.join(tmp,'old');fs.mkdirSync(oldDir);
 execFileSync('sh',['-c',`git -C "${ROOT}" archive ${oldRef} | tar -x -C "${oldDir}"`]);let current=oldDir;const {server,port,log}=await serve(()=>current);
 // the versions are read from both trees, so the check follows every candidate (one source of truth: service-worker.js)
 const swOf=d=>fs.readFileSync(path.join(d,'service-worker.js'),'utf8'),nameOf=t=>t.match(/CACHE_NAME = '([^']+)'/)[1],cssOf=t=>t.match(/'\.\/(styles\.css\?v=[^']+)'/)[1];
 const oldSw=swOf(oldDir),newSw=swOf(ROOT),OLD=nameOf(oldSw),NEW=nameOf(newSw),OLDCSS=cssOf(oldSw),NEWCSS=cssOf(newSw);
 const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');const res=[],ok=(c,m)=>res.push({ok:!!c,m:`[from ${oldRef.slice(0,7)}] `+m});
 ok(OLD!==NEW&&OLDCSS!==NEWCSS,`unique versions: cache ${OLD} → ${NEW}, ${OLDCSS} → ${NEWCSS}`);
 // every versioned shell resource whose content changed has a new URL (no stale mixed shell after the upgrade)
 const shellOf=t=>[...t.matchAll(/'\.\/([^']+\?v=[^']+)'/g)].map(m=>m[1]),OLDSHELL=shellOf(oldSw),NEWSHELL=shellOf(newSw);
 const changed=NEWSHELL.filter(u=>{const f=u.split('?')[0];let a=null;try{a=execFileSync('git',['-C',ROOT,'show',`${oldRef}:${f}`]);}catch{}const b=fs.readFileSync(path.join(ROOT,f));return !a||!a.equals(b);});
 ok(changed.every(u=>!OLDSHELL.includes(u)),'every changed shell resource has a new version: '+changed.join(', '));
 ok(html.includes(`href="${NEWCSS}"`)&&[...newSw.matchAll(/'\.\/((?:game|tutorial)\.js\?v=[^']+|locales\/en\.js\?v=[^']+)'/g)].every(m=>html.includes(`src="${m[1]}"`)),'index.html and the worker shell name the same versions');
 const ud=fs.mkdtempSync(path.join(tmp,'chrome-'));const B=await launch(ud);
 try{if(B.error)throw new NotRun(B.error);await B.send('Browser.getVersion',{},undefined,20000).catch(e=>{throw new NotRun('no working browser: '+e.message);});
  const {targetId}=await B.send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await B.send('Target.attachToTarget',{targetId,flatten:true});
  await B.send('Page.enable',{},s);await B.send('Runtime.enable',{},s);await B.send('Network.enable',{},s);
  const ev=async e=>{const r=await B.send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s,60000);if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text||'').split('\n')[0]);return r.result.value;};
  const url=`http://127.0.0.1:${port}/index.html`;const load=async()=>{await B.send('Page.navigate',{url},s);for(let i=0;i<100;i++){if(await ev("document.readyState==='complete'&&!!document.getElementById('splashPlay')").catch(()=>false))break;await sleep(100);}};
  const swReady=`(async()=>{const r=await navigator.serviceWorker.ready;for(let i=0;i<100&&!navigator.serviceWorker.controller;i++)await new Promise(q=>setTimeout(q,100));return !!navigator.serviceWorker.controller;})()`;
  const caches=`(async()=>{const ks=await caches.keys();const out={};for(const k of ks){const c=await caches.open(k);out[k]=(await c.keys()).map(r=>new URL(r.url).pathname+new URL(r.url).search);}return out;})()`;
  const fontState=`(async()=>{try{await document.fonts.load('20px "Russo One"','ИГРА PLAY');}catch(e){}return {loaded:document.fonts.check('20px "Russo One"','ИГРА PLAY'),faces:[...document.fonts].filter(f=>f.family.replace(/"/g,'')==='Russo One').map(f=>f.status)};})()`;
  const sheet=`[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.getAttribute('href')).join(',')`;
  await load();ok(await ev(swReady),'previous build: its service worker controls the page');let c=await ev(caches);ok(Object.keys(c)[0]===OLD,'previous build cache '+Object.keys(c)[0]);
  current=ROOT;await load();await ev(`(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();return true;})()`);
  for(let i=0;i<100;i++){c=await ev(caches);if(Object.keys(c).includes(NEW)&&Object.keys(c).length===1)break;await sleep(200);}
  const names=Object.keys(c);ok(names.length===1&&names[0]===NEW,'after the upgrade only the new cache exists: '+names.join(', '));
  const entries=c[names[0]]||[];ok(entries.some(e=>e.startsWith('/assets/fonts/russo-one/RussoOne-Regular.ttf?v=')),'the new cache holds the versioned font');
  ok(entries.includes('/'+NEWCSS)&&!entries.includes('/'+OLDCSS),'the new cache holds the new stylesheet and not the previous one');
  ok(NEWSHELL.every(u=>entries.includes('/'+u))&&!entries.some(e=>OLDSHELL.includes(e.slice(1))&&!NEWSHELL.includes(e.slice(1))),'the new cache holds exactly the new shell versions (no stale mixed shell)');
  await load();ok((await ev(sheet))===NEWCSS,'reloaded page uses the new stylesheet');
  const scripts=await ev("[...document.querySelectorAll('script[src]')].map(e=>e.getAttribute('src'))");ok(scripts.filter(x=>/\?v=/.test(x)).every(x=>NEWSHELL.includes(x)),'reloaded page loads only new script versions: '+scripts.join(', '));const f1=await ev(fontState);ok(f1.loaded,'font loads online: '+JSON.stringify(f1));
  ok(await ev("!!document.getElementById('viewBoardBtn')&&typeof installChoiceTools==='function'&&/cancelDrag\\(\\)/.test(String(UI_VIEW.chooseCard))"),'the new page and script are live (choice tools, modal drag guard)');
  ok(!log.some(p=>/googleapis|gstatic/.test(p)),'no network font request');
  current=null;await load();ok((await ev(sheet))===NEWCSS,'offline: the cached new build is served');const f2=await ev(fontState);ok(f2.loaded,'offline: font loads from the cache: '+JSON.stringify(f2));
  ok(await ev("!!document.getElementById('splashPlay')&&typeof installChoiceTools==='function'"),'offline: the menu and the new script render');
 }finally{B.kill&&B.kill();server.close();try{fs.rmSync(tmp,{recursive:true,force:true});}catch{}}
 return res;}
async function pwa(){const refs=(arg('pwa-old','72f3afb36450a09c767b0d60980b5873e8803bfa,f07b0d2e90e5aa1432c0bf98764f6ab5ad2ca604,4247a32f6306fb27bbffeb59ba69abcb33e929ef,988d54033db22a376195ff39625461beebe39ff6,e648bedf3b600aa85ab12a792fe8e6a0c810fa88,321481dfc7a581e84720bb90f1bd97e2752c1ac4,fa09f980a257799bcdc149b94c5a2493a54ff2aa,f201807b234a599e76078f67f47776f1b67a674a,c85bea9fd6f0129ad6bc8331519d6591a4a82d2a')).split(',');const res=[];
 for(const r of refs)res.push(...await pwaFrom(r));
 for(const r of res)console.log((r.ok?'PASS ':'FAIL ')+r.m);const bad=res.filter(r=>!r.ok).length;console.log(bad?`FAIL: PWA ${bad} of ${res.length}`:`PASS: PWA ${res.length}/${res.length} (upgrade from ${refs.map(r=>r.slice(0,7)).join(', ')}, offline)`);return bad?1:0;}

// ---------- First Battle, every step, both turn-1 lots (HOLD, Architect 7422910562) ----------
// Each step of the six lessons: lesson start, card selected, card placed (turn 1: taken back and placed again),
// after the reveal (review). The document scroll of every step is compared with the same step on main; the portrait
// tutorial may not scroll at all; the landscape tutorial may not scroll more than on main (its remaining scroll is
// HISTORICAL, D/UI-05). At every step the actions of the step must be on the page and ≥ 44 px.
const TUT_WALK=lot=>String.raw`(async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));Math.random=()=>${lot};FAST=true;
 document.body.classList.remove('first-battle');Tutorial.start();render();await sleep(150);const out=[];
 const sc=()=>Math.max(0,Math.round(document.scrollingElement.scrollHeight-innerHeight));
 const need=(sel)=>{const e=document.querySelector(sel);if(!e)return sel+' missing';const r=e.getBoundingClientRect();return r.width<43.5||r.height<43.5?sel+' '+Math.round(r.width)+'×'+Math.round(r.height):'';};
 const step=(name,sels)=>{out.push({name:'turn '+G.turn+' '+name,scroll:sc(),bad:sels.map(need).filter(Boolean)});};
 for(let t=0;t<6;t++){const [id,lane]=Tutorial.round();const c=G.hand.p.find(x=>x.def.id===id);
  step('start',['#hand .hc[data-uid="'+c.uid+'"]','#lessonExit']);
  document.querySelector('#hand .hc[data-uid="'+c.uid+'"]').click();await sleep(60);step('card selected',['.lane[data-l="'+lane+'"]']);
  document.querySelector('.lane[data-l="'+lane+'"]').click();await sleep(60);
  if(G.turn===1){step('placed (take back)',[]);document.querySelector('#board .mc[data-uid="'+c.uid+'"]').click();await sleep(60);
   document.querySelector('#hand .hc[data-uid="'+c.uid+'"]').click();await sleep(30);document.querySelector('.lane[data-l="'+lane+'"]').click();await sleep(60);}
  step('ready',['#end']);document.getElementById('end').click();for(let i=0;i<200&&!document.getElementById('lessonNext');i++)await sleep(30);
  step('review',['#lessonNext']);document.getElementById('lessonNext').click();await sleep(120);if(!G||gameMode!=='tutorial')break;}
 return out;})()`;
async function tutorialScroll(){const old=arg('base-ref','f07b0d2e90e5aa1432c0bf98764f6ab5ad2ca604');const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'uia-tut-'));
 const oldDir=path.join(tmp,'main');fs.mkdirSync(oldDir);execFileSync('sh',['-c',`git -C "${ROOT}" archive ${old} | tar -x -C "${oldDir}"`]);
 let cur=ROOT;const {server,port}=await serve(()=>cur);const ud=fs.mkdtempSync(path.join(tmp,'chrome-'));const B=await launch(ud);const rows=[];
 try{if(B.error)throw new NotRun(B.error);await B.send('Browser.getVersion',{},undefined,20000).catch(e=>{throw new NotRun('no working browser: '+e.message);});
  for(const lang of LANGS)for(const [w,h] of PHONES)for(const lot of [0.1,0.9]){const res={};
   for(const [tag,root] of [['main',oldDir],['head',ROOT]]){cur=root;const {browserContextId:ctx}=await B.send('Target.createBrowserContext',{});const {targetId}=await B.send('Target.createTarget',{url:'about:blank',browserContextId:ctx});
    const {sessionId:s}=await B.send('Target.attachToTarget',{targetId,flatten:true});await B.send('Page.enable',{},s);await B.send('Runtime.enable',{},s);
    await B.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:true},s);
    await B.send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',acceptLanguage:lang==='en'?'en-US,en':'ru-RU,ru'},s);
    await B.send('Emulation.setLocaleOverride',{locale:lang==='en'?'en-US':'ru-RU'},s).catch(()=>{});
    const ev=async e=>{const r=await B.send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s,90000);if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text||'').split('\n')[0]);return r.result.value;};
    await B.send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html`},s);for(let i=0;i<150;i++){if(await ev("!!document.getElementById('splashPlay')").catch(()=>false))break;await sleep(100);}await ev(READY);
    res[tag]=await ev(TUT_WALK(lot));await B.send('Target.closeTarget',{targetId}).catch(()=>{});await B.send('Target.disposeBrowserContext',{browserContextId:ctx}).catch(()=>{});}
   const land=w>h,bad=[];let worst=0;
   if(res.head.length!==res.main.length)bad.push(`steps ${res.head.length} vs main ${res.main.length}`);
   res.head.forEach((x,i)=>{const m=res.main[i]||{scroll:0};worst=Math.max(worst,x.scroll);if(x.bad.length)bad.push(x.name+': '+x.bad.join(', '));
    if(!land&&x.scroll)bad.push(`${x.name}: portrait scroll ${x.scroll}`);if(land&&x.scroll>m.scroll+1)bad.push(`${x.name}: scroll ${x.scroll} > main ${m.scroll}`);});
   const mainWorst=Math.max(...res.main.map(x=>x.scroll));
   rows.push({k:`${lang} ${w}x${h} lot ${lot}`,ok:!bad.length,why:bad.slice(0,4).join('; '),steps:res.head.length,head:worst,main:mainWorst,status:!bad.length&&land&&worst?'HISTORICAL':!bad.length?'PASS':'FAIL'});}}
 finally{B.kill&&B.kill();server.close();try{fs.rmSync(tmp,{recursive:true,force:true});}catch{}}
 for(const r of rows)console.log(`| ${r.k} | steps ${r.steps} | worst scroll ${r.head} px (main ${r.main}) | ${r.status}${r.why?' — '+r.why:''} |`);
 const bad=rows.filter(r=>!r.ok).length,hist=rows.filter(r=>r.status==='HISTORICAL').length;
 console.log(bad?`FAIL: tutorial ${bad} of ${rows.length}`:`PASS: tutorial ${rows.length} runs (RU/EN × 7 phones × 2 lots), every step; portrait no scroll; landscape no worse than main, ${hist} HISTORICAL (remaining scroll, D/UI-05)`);return bad?1:0;}

// ---------- controls ----------
const CONTROLS=[
 // [name, css, expected failing check, scope, viewports]
 ['C0 positive: unchanged UI','',null,'all'],
 ['C1 M11: a text shrunk by transform (turn counter scale .5)','#turn{transform:scale(.5)}','A-TEXT','base'],
 ['C2 small font: hand card names 11 px','#hand .hc .nm{font-size:11px!important}','A-TEXT','base'],
 ['C3 M12: transparent text on a visible button','#end{color:transparent!important}','A-INK','base'],
 ['C4 M12: text painted like its background','#info{color:#2a1c13!important;text-shadow:none!important}','A-INK','base'],
 ['C5 low contrast: grey text on the dark panel','#info{color:#5a5047!important}','A-INK','base'],
 ['C6 control smaller than 44 px','#helpBtn{min-width:0!important;width:24px!important;padding:0!important}','A-HIT','base'],
 ['C7 text runs under a control','#eWho b{position:relative;left:120px}','A-OVERLAP','base'],
 ['C8 vertical scroll on the match: a taller hand row','#hand{min-height:900px!important}','A-NOSCROLL','base'],
 ['C9 library header off screen','.lhead{position:relative!important;top:-600px!important}','A-LIBHEAD','base'],
 // correction cycle (#95): choices, card descriptions, location rules, hand count
 ['K1 last option unreachable: the list clips instead of scrolling','#info .astro-inline-options{overflow:hidden!important}','A-CHOICE','choice'],
 ['K2 hidden refusal','.astro-skip{display:none!important}','A-CHOICE','choice'],
 ['K3 option description cut','.astro-inline-option small{display:block!important;max-height:16px!important;overflow:hidden!important}','A-CHOICE','choice'],
 ['K4 scroll without a visible sign','#info .astro-inline-options{background:none!important}','A-CHOICE','choice'],
 ['K5 scroll trap: the list ignores the finger','#info .astro-inline-options{touch-action:none!important}','A-CHOICE','choice'],
 ['K6 refusal laid over the last options','.astro-skip{position:relative!important;z-index:9!important;margin-top:-90px!important}','A-CHOICE','choice'],
 ['K7 the document scrolls instead of the list','#app:has(#info .astro-inline) #info{flex:none!important;overflow:visible!important}#info .astro-inline-options{overflow:visible!important;max-height:none!important}','A-CHOICE','choice'],
 ['K8 refusal smaller than 44 px','.astro-skip{min-height:28px!important;height:28px!important}','A-CHOICE','choice'],
 ['K9 the board hidden during a choice','#app:has(#info .astro-inline) #board{visibility:hidden!important}','A-CHOICE','choice'],
 ['K10 info panel hides part of a description','#info{max-height:3.8em!important;overflow-y:auto!important}','A-INFO','choice'],
 ['K11 location rules hidden on the board','.loc .lt{display:none!important}','A-LOCRULE','choice'],
 ['K12 opponent hand count removed','.opponent-fan::after{content:none!important}','A-HANDCOUNT','choice'],
 // cycle 3 (#95): placed cards and the UI-06 view
 ['K13 placed cards shorter than 44 px','#board .slots{grid-auto-rows:30px!important}#board .mc{min-height:30px!important;height:30px!important}','A-PLACED','choice'],
 ['K14 neighbouring card areas overlap','#board .slots>.mc{margin-bottom:-12px!important}','A-PLACED','choice'],
 ['K15 «View game board» missing','#viewBoardBtn{display:none!important}','A-VIEWBOARD','choice'],
 ['K16 «Return to selection» missing','#backToChoiceBtn{display:none!important}','A-VIEWBOARD','choice'],
 ['K17 the board view hides the rules','body.gg-view-board .loc .lt{display:none!important}','A-VIEWBOARD','choice'],
 ['K18 taps on the table are not swallowed while viewing (game.js mutation)','',  'A-VIEWBOARD','choice',{file:'game.js',from:"if(t&&t.closest&&t.closest('#app')){e.stopPropagation();if(e.type==='click')e.preventDefault();}",to:''}],
 ['K19 partial overlay on the opponent’s cards (the opponent’s row reaches into the board)','#opponentReserve{position:relative!important;z-index:5!important;margin-bottom:-18px!important}','A-PLACED','choice'],
 ['K20 effective target below 44 px inside a box of 44 px or more (round cards)','#board .mc{border-radius:50%!important}','A-PLACED','choice'],
 ['K21 ordinary drag not blocked during a choice (game.js: guards removed)','','A-DRAG','choice',{file:'game.js',edits:[["  if(astroChoice)return;\n  if(!G||G.phase!=='plan'","  if(!G||G.phase!=='plan'"],["  if(astroChoice){cancelDrag();return;}\n  const dx","  const dx"],["  if(astroChoice){cancelDrag();return;}\n  if(drag.ghost){","  if(drag.ghost){"],["  cancelDrag();G.info=null;render();\n }),\n chooseLane","  G.info=null;render();\n }),\n chooseLane"],["  cancelDrag();G.info=null;render();\n }),\n});","  G.info=null;render();\n }),\n});"]]}],
 ['K22 a choice opened mid-drag keeps the ghost (game.js: no cancelDrag when a choice opens)','','A-DRAG','choice',{file:'game.js',edits:[["  cancelDrag();G.info=null;render();\n }),\n chooseLane","  G.info=null;render();\n }),\n chooseLane"],["  cancelDrag();G.info=null;render();\n }),\n});","  G.info=null;render();\n }),\n});"]]}],
 ['K23 the opponent’s faction name hidden','#eWho b{display:none!important}','A-OPPNAME','choice'],
];
async function controls(){const t0=Date.now();let bad=0;const sel=arg('only-controls');const list=sel?CONTROLS.filter(c=>sel.split(',').includes(c[0].split(' ')[0])):CONTROLS;
 for(const [name,css,expect,scope,mut] of list){const vps=scope==='choice'?[[390,844],[320,568]]:[[320,568],[390,844],[667,375]];
  let root=ROOT,tmpRoot=null;if(mut){tmpRoot=fs.mkdtempSync(path.join(os.tmpdir(),'uia-mut-'));execFileSync('sh',['-c',`git -C "${ROOT}" ls-files -z | xargs -0 -I{} cp --parents "{}" "${tmpRoot}"`],{cwd:ROOT});
   const f=path.join(tmpRoot,mut.file);let t=fs.readFileSync(f,'utf8');for(const [from,to] of mut.edits||[[mut.from,mut.to]]){if(t.split(from).length!==2)throw Error(name+': mutation anchor not found exactly once: '+from);t=t.replace(from,()=>to);}fs.writeFileSync(f,t);root=tmpRoot;}
  const r=await run({root,langs:scope==='choice'?['ru']:['ru','en'],viewports:vps,css,rotate:false,scope});if(tmpRoot)fs.rmSync(tmpRoot,{recursive:true,force:true});const s=report(r,true);
  const failsOn=Object.entries(s.byCheck).filter(([,v])=>v.fail).map(([k])=>k);
  const good=!r.errors.length&&(expect?failsOn.includes(expect):s.bad===0);if(!good)bad++;
  console.log(`| ${name} | expected: ${expect?'FAIL on '+expect:'PASS'} | got: ${s.bad?'FAIL on '+failsOn.join(','):'PASS'}${r.errors.length?' INCOMPLETE '+r.errors.length:''} | ${Math.round(r.ms/1000)} s | ${good?'PASS':'FAIL'} |`);}
 if(sel){console.log(bad?`FAIL: ${bad} control(s) not as expected (partial selection)`:`DIAGNOSTIC ONLY: ${list.length} selected control(s) as expected — not a pass of the controls`);return bad?1:3;}
 console.log(bad?`FAIL: ${bad} control(s) not as expected`:`PASS: controls ${CONTROLS.length}/${CONTROLS.length} (${Math.round((Date.now()-t0)/1000)} s)`);return bad?1:0;}

(async()=>{try{
 if(flag('pwa'))process.exit(await pwa());
 if(flag('tutorial'))process.exit(await tutorialScroll());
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
