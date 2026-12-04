#!/usr/bin/env node
// UI 2.0 P0 (#89) / P1 (#91): UI-C level 2 — the UI in real headless Chrome, RU and EN, over the size and
// orientation matrix of UI-00 §6.3, classified against FROZEN measurements of UI_HIST, plus the independent caption
// pixel oracle. Read-only for the repository; not in CI.
//
// Viewports (emulated phone screens): 390×844, 375×667, 360×740, 320×568, 430×932 portrait; 844×390, 667×375 landscape.
// Every scenario runs with a seeded Math.random (harness only, injected before any page script; seed from language
// and viewport) and is measured after fonts and images have loaded, so measurements are reproducible run to run.
// Measurements, per language × viewport (all numbers are kept, not only the verdict):
//   M-OVERFLOW  (splash, library, match) nothing reaches past the EMULATED SCREEN width w — not innerWidth: Chrome's
//               mobile emulation widens the layout viewport to fit wide content, so `innerWidth > w` is itself the
//               defect; every visible element is checked against [0,w], also when an ancestor with overflow:hidden
//               clips it (content lost), except inside a horizontally scrollable container that is itself on screen.
//   M-NOSCROLL  (match) the document is not taller than the layout viewport (px).
//   M-HIT       (match) every control of the scenario (#end, #menuBtn, hand cards, lanes): ≥ 44×44 CSS px, entirely
//               inside the emulated screen, the element hit at its centre is the control. P1 (MINOR-A/C): a control of
//               UI_HIST that is missing, no longer visible or no longer renders is WORSE.
//   M-LIBHEAD   (library) header inside the screen and the close button is the element hit at its centre (y, bottom).
//   M-TEXT      (match) visible on-screen text ≥ 13 px: number of smaller text nodes, smallest size, Σ(13 − size).
//   P1 additions (#91, recorded in a separate frozen file, the P0 record is not changed):
//   M-REQUIRED  (splash, library, match) the required inventory of the scenario — splash: #splashPlay, #firstBattle;
//               library: .lhead, #libx, the first entry (the list itself scrolls); match: #end, #menuBtn, #libBtn, #helpBtn, #turn, #energy,
//               #opponentReserve, #playerDeck, each lane, each hand card — present, visible, inside the screen and
//               really RENDERED (MINOR-C: effective opacity incl. filter:opacity() of ancestors > 0.05, and the
//               element, a pseudo-element or a visible descendant paints something), and NOT VISUALLY COVERED (MINOR-B): the stack at the centre is taken with pointer-events forced on for the
//               measurement only, so a layer with pointer-events:none counts; the first element above the item that
//               paints (opacity > 0.05 and a background, an image or text, also an ancestor's ::before/::after) covers it.
//               Rendering is ONE class (MINOR-C, Architect 7369096802): actual alpha of every colour (parsed by the
//               browser), gradients, shadows (alpha and extent), text fill/stroke/shadow; bounded pixel evidence
//               (capture, hide, capture) for every on-screen element decides what style cannot and confirms the rest.
//               MINOR-D: the evidence is CAUSAL — taken on a frozen page (page scripts off, proven by probe timers)
//               with two hide/restore cycles and a no-op cycle that must agree; any disagreement, candidates
//               that vanish or cannot be restored, and more candidates than the limit (80 per screen; --pixel-limit
//               can only lower it) make the scenario INCOMPLETE (exit 1) — never a pass.
//               Known limits (Architect 7369096802, mandatory criteria before visual packages A/B/C): M11 — a required
//               element shrunk to a few pixels (e.g. transform:scale(.02)) still renders and passes; M12 — invisible
//               text on a visible box passes (no readability/contrast oracle); elements below the screen get no pixel
//               evidence (style only).
//   M-CLIP      (splash, library, match) visible text cut by its box (overflow ≠ visible with content larger than the
//               box, text-overflow:ellipsis, or the text extending past a clipping ancestor); scrollable boxes excluded.
//   M-SAFEAREA  env(safe-area-inset-*) cannot be emulated in headless Chrome: NOT RUN.
// Classification against the frozen records (SHA-256 pinned below, provenance checked): P0 docs/ui-2.0/ui-matrix-
// hist.json (98 rows) and P1 docs/ui-2.0/ui-matrix-hist-p1.json (all rows, its P0 rows must equal the P0 record):
//   PASS        passes                       IMPROVED  passes now, failed on UI_HIST
//   HISTORICAL  fails as on UI_HIST and is not worse by any metric
//   WORSE       fails as on UI_HIST but is worse by at least one metric (incl. a missing required element) → exit 1
//   NEW         fails, passed on UI_HIST                                                                   → exit 1
// Replacements of required elements: the registry docs/ui-2.0/ui-replacements.json is CLOSED in P1 (Architect
// 7359514333) — it must be empty; any entry fails the run before the browser. No element can be waived. A run that did not measure every row (tool error, a page that did not finish
// within --page-timeout, oracle error) is INCOMPLETE → exit 1.
// Exit: 0 complete, no NEW/WORSE (historical defects listed, never counted as PASS); 1 NEW/WORSE/INCOMPLETE/tool
// failure (any defect with --strict); 2 NOT RUN — no working browser (missing binary, a wrapper that exits, a process
// that never answers, closes its DevTools pipe or stops answering, the run bound exceeded). Always bounded; only this
// run's own browser process group is ever killed (NIT-1); a hung page is closed and the run goes on (NIT-2).
// Caption visibility: the pixel oracle tools/ui-2.0/label-pixel-oracle.cjs is a verbatim copy of evidence commit
// 8c5e0da9731441cb08154d862788b5deb897caba:tools/matrix.cjs; its SHA-256 is verified before anything runs.
// Usage:
//   node scripts/check-ui-matrix-browser.cjs [--root=<dir>] [--out=<dir>] [--strict] [--no-oracle] [--bound=<ms>]
//                                            [--page-timeout=<ms>]
//   node scripts/check-ui-matrix-browser.cjs --record=<new file> --root=<UI_HIST tree>  (never over an existing file;
//                                            the P0 rows must reproduce the P0 record exactly)
//   node scripts/check-ui-matrix-browser.cjs --controls [--only-controls=<id,…>]
//                                            positive/negative controls; a selection by exact ids is DIAGNOSTIC
//                                            ONLY (exit 3 when as expected, 1 otherwise, 2 for a bad selection)
//   node scripts/check-ui-matrix-browser.cjs --launch-controls  broken-browser controls (bounded, own processes only)
'use strict';
const {spawn,spawnSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),zlib=require('node:zlib');
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;};
const flag=k=>process.argv.includes('--'+k);
const REPO=path.join(__dirname,'..');
const ROOT=path.resolve(arg('root',REPO));
const CHROME=process.env.CHROME_BIN||'/usr/bin/google-chrome';
const ORACLE=path.join(REPO,'tools','ui-2.0','label-pixel-oracle.cjs');
const ORACLE_SHA='58a29651657cbefb07c8c4ebc86f22c08741193af35e6ad0218e38cdf7e2a8b4',ORACLE_FROM='8c5e0da9731441cb08154d862788b5deb897caba:tools/matrix.cjs';
// Rule-vs-pixel mismatches recorded by the evidence commit at PR #86 HEAD 58cb918 (results/label-visibility-matrix.json, Chrome 153):
const EVIDENCE_MISMATCHES='P03,V01,V02,V03,V04,V06,V07,H01,H02,H03,H04,H08,H07';
const UI_HIST='81e3413110d6fe7ba5def69cf3ea8c97e549d89f';
const HIST=path.join(REPO,'docs','ui-2.0','ui-matrix-hist.json');
const HIST_SHA='b797cdaf1cb2f9c5690c942518405166aa2a47de3af111403ddef49dfc57f341';
const HIST_P1=path.join(REPO,'docs','ui-2.0','ui-matrix-hist-p1.json');
const HIST_P1_SHA='6b4c37b10ae9c667d3c346060876391562bc2a4d300d67cd013db439bc848d52';
const REPL=path.join(REPO,'docs','ui-2.0','ui-replacements.json');
const VIEWPORTS=[[390,844],[375,667],[360,740],[320,568],[430,932],[844,390],[667,375]];
const LANGS=['ru','en'];
const BOUND=Number(arg('bound','300000')),PAGE_TIMEOUT=Number(arg('page-timeout','45000'));
// pixel evidence limit per screen: 80; --pixel-limit may only LOWER it (a control of the fail-closed limit)
const PIXEL_LIMIT=(()=>{const v=arg('pixel-limit',null);if(v===null)return 80;const n=Number(v);if(!Number.isInteger(n)||n<1||n>80){console.error('usage: --pixel-limit must be an integer 1…80');process.exit(2);}return n;})();
// fault injection for the controls only (N10f–N10h); every fault can only make the run fail (INCOMPLETE), never pass
const FAULT=process.env.UIC_FAULT||'';if(!['','restore','throw','nofreeze'].includes(FAULT)){console.error('UIC_FAULT must be restore, throw or nofreeze');process.exit(2);}
const INVENTORY={splash:['#splashPlay','#firstBattle'],library:['.lhead','#libx','#ovbox .lc:first'],
 match:['#end','#menuBtn','#libBtn','#helpBtn','#turn','#energy','#opponentReserve','#playerDeck','#board .lane','#hand .hc']};
// PNG pixels (8-bit RGB/RGBA, as captured) — captures are compared by pixels, not by PNG bytes: re-raster after the
// tool's own hide/restore re-encodes identical pictures differently and adds ±1 channel noise at layer edges
function pngPixels(b64){const d=Buffer.from(b64,'base64');let i=8,w=0,h=0,ct=0,bd=0;const id=[];
 while(i<d.length){const n=d.readUInt32BE(i),t=d.toString('latin1',i+4,i+8);if(t==='IHDR'){w=d.readUInt32BE(i+8);h=d.readUInt32BE(i+12);bd=d[i+16];ct=d[i+17];}else if(t==='IDAT')id.push(d.subarray(i+8,i+8+n));i+=12+n;}
 const bpp=ct===6?4:ct===2?3:0;if(bd!==8||!bpp||d[0]!==0x89)throw Error('pixel evidence INCOMPLETE: unexpected PNG format');
 const raw=zlib.inflateSync(Buffer.concat(id)),st=w*bpp,out=Buffer.alloc(st*h);
 for(let y=0;y<h;y++){const f=raw[y*(st+1)],r=y*(st+1)+1,o=y*st;for(let x=0;x<st;x++){const a=x>=bpp?out[o+x-bpp]:0,b=y?out[o-st+x]:0,c=x>=bpp&&y?out[o-st+x-bpp]:0,v=raw[r+x];
  out[o+x]=(f===0?v:f===1?v+a:f===2?v+b:f===3?v+((a+b)>>1):(()=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return v+(pa<=pb&&pa<=pc?a:pb<=pc?b:c);})())&255;}}
 return {w,h,bpp,px:out};}
// same picture: equal size and every channel within PIX_TOL (2 of 255: below what can be seen)
const PIX_TOL=2;
function samePixels(a,b){if(a===b){fs.appendFileSync(process.env.TOLLOG,(process.env.TOLTAG||'-')+' 0 0 0\n');return true;}const p=pngPixels(a),q=pngPixels(b);if(p.w!==q.w||p.h!==q.h||p.bpp!==q.bpp){fs.appendFileSync(process.env.TOLLOG,'size\n');return false;}
 let m=0,n=0;for(let k=0;k<p.px.length;k++){const d=Math.abs(p.px[k]-q.px[k]);if(d>m)m=d;if(d>PIX_TOL)n++;}fs.appendFileSync(process.env.TOLLOG,(process.env.TOLTAG||'-')+' '+m+' '+n+' '+p.px.length+'\n');return m<=PIX_TOL;}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const seedOf=(lang,w,h)=>parseInt(sha(`gifted-ui-matrix:${lang}:${w}x${h}`).slice(0,8),16)>>>0;

// ---------- browser (bounded, own process group) ----------
class NotRun extends Error{}            // the browser is not usable → NOT RUN
class CdpTimeout extends Error{}        // one call did not answer → the page or the browser; decided by a probe
function launch(ud){
 return new Promise(resolve=>{
  let settled=false,child;const done=v=>{if(!settled){settled=true;resolve(v);}};
  try{child=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
   `--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe'],detached:true});}
  catch(e){return done({error:'cannot start the browser: '+e.message,kill(){}});}
  // only this run's own process group (the browser and its children) is ever killed
  const kill=()=>{try{process.kill(-child.pid,'SIGKILL');}catch{}try{child.kill('SIGKILL');}catch{}};
  const state={exited:null,pipeError:null};let stderr='';
  child.stdio[2].on('data',d=>{if(stderr.length<4000)stderr+=d;});child.stdio[2].on('error',()=>{});
  child.on('error',e=>{state.exited='could not start ('+(e.code||e.message)+')';done({error:'cannot start the browser: '+(e.code||e.message),kill});});
  let id=0,buf='';const pending=new Map();
  const failAll=why=>{for(const [,p] of pending)p.rej(new NotRun(why));pending.clear();};
  child.on('exit',(code,sig)=>{state.exited=`exited with ${code===null?sig:'code '+code}`;failAll('the browser '+state.exited+(stderr.trim()?': '+stderr.trim().split('\n').pop().slice(0,120):''));});
  for(const s of [child.stdio[3],child.stdio[4]])s.on('error',e=>{state.pipeError=e.code||e.message;failAll('the browser DevTools pipe: '+state.pipeError);});
  child.stdio[4].on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){let m;try{m=JSON.parse(buf.slice(0,i));}catch{m={};}buf=buf.slice(i+1);
   if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}}});
  child.stdio[4].on('close',()=>{state.pipeError=state.pipeError||'closed';failAll('the browser closed its DevTools pipe'+(state.exited?' ('+state.exited+')':''));});
  const send=(method,params={},sessionId,ms=15000)=>new Promise((res,rej)=>{
   if(state.exited||state.pipeError)return rej(new NotRun('the browser is not usable: '+(state.exited||'DevTools pipe '+state.pipeError)));
   const i=++id;const t=setTimeout(()=>{pending.delete(i);rej(new CdpTimeout(`no answer to ${method} within ${ms} ms`));},ms);
   pending.set(i,{res:v=>{clearTimeout(t);res(v);},rej:e=>{clearTimeout(t);rej(e);}});
   try{child.stdio[3].write(JSON.stringify({id:i,method,params,...(sessionId?{sessionId}:{})})+'\0',e=>{if(e&&pending.has(i)){pending.delete(i);clearTimeout(t);rej(new NotRun('the browser DevTools pipe: '+(e.code||e.message)));}});}
   catch(e){pending.delete(i);clearTimeout(t);rej(new NotRun('the browser DevTools pipe: '+(e.code||e.message)));}});
  setImmediate(()=>done({child,send,kill,state}));
 });
}

// ---------- measurements in the page ----------
const READY=String.raw`(async()=>{try{await document.fonts.ready;}catch{}
 await Promise.all([...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;setTimeout(r,3000);})));
 // MINOR-D: a picture still being fetched or decoded repaints its region by itself; wait (bounded) for <img> decoding
 // and for CSS background pictures, so that loading is not mistaken for instability (true animation still is)
 const bg=new Set();for(const e of document.querySelectorAll('*'))for(const m of getComputedStyle(e).backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g))bg.add(m[1]);
 const lim=p=>Promise.race([p.catch(()=>0),new Promise(r=>setTimeout(r,3000))]);
 await Promise.all([...[...document.images].map(i=>lim(i.decode())),...[...bg].map(u=>{const i=new Image();i.src=u;return lim(i.decode());})]);
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return true;})()`;
const COMMON=String.raw`
 const de=document.scrollingElement||document.documentElement;
 const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\s+/)[0]:''));
 const shown=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0;};
 const vis=e=>{if(!e||!e.isConnected)return false;for(let a=e;a&&a!==document.documentElement;a=a.parentElement)if(!shown(a))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
 // P1 MINOR-C (#91, Architect 7359514333 / 7369096802): ONE rendering class for every required element.
 // 1. Effective opacity: opacity × filter:opacity() of the element and every ancestor must be > 0.05.
 // 2. Something must paint, judged with the ACTUAL alpha of every colour involved. Colours are parsed by the browser
 //    itself (painted on a 1×1 canvas and read back), so rgb/hsl/hwb/lab/lch/oklab/oklch/color() and "/ alpha"
 //    all count the same; a colour the browser cannot paint is "undecided". A layer paints when it has: a background
 //    colour with alpha; a gradient with at least one stop with alpha; a box shadow with alpha AND a non-zero offset,
 //    blur or spread (a 0 0 0 0 shadow paints nothing); a visible border or outline; text whose fill or stroke has
 //    alpha, or a text shadow with alpha; generated content of a pseudo-element by the same rules. Raster or
 //    replaced content (url() images, img/svg/canvas/video/iframe, border-image, masks) is "undecided".
 //    Transparent containers pass through visible descendants inside their box.
 // 3. Bounded pixel evidence (decides undecided cases and confirms the rest): before measuring a screen, every
 //    required element that is on screen and not already "paints nothing" is captured, hidden with
 //    visibility:hidden and captured again (animations paused, transitions off, at most 80 per screen). Identical
 //    pixels mean it renders nothing visible; it is then treated exactly like a missing element.
 const CV=(()=>{const c=document.createElement('canvas');c.width=c.height=1;return c.getContext('2d',{willReadFrequently:true});})();
 const colorAlpha=str=>{if(!str)return 0;if(/^\s*transparent\s*$/i.test(str))return 0;
  CV.fillStyle='#010203';CV.fillStyle=str;if(CV.fillStyle==='#010203'&&!/^#010203$/i.test(str.trim()))return null;
  CV.clearRect(0,0,1,1);CV.fillRect(0,0,1,1);return CV.getImageData(0,0,1,1).data[3]/255;};
 const COLOR_RE=/(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((?:[^()]|\([^()]*\))*\)|\btransparent\b|#[0-9a-f]{3,8}\b/gi;
 const colorsIn=v=>(v||'').match(COLOR_RE)||[];
 const splitTop=v=>{const out=[];let d=0,cur='';for(const ch of v||''){if(ch==='(')d++;if(ch===')')d--;if(ch===','&&!d){out.push(cur);cur='';}else cur+=ch;}if(cur.trim())out.push(cur);return out;};
 const lens=v=>(v.replace(COLOR_RE,'').match(/-?[\d.]+(?:px)?/g)||[]).map(parseFloat);
 const A=0.05;
 // tri-state: 'yes' paints for sure, 'no' paints nothing, 'maybe' undecided by style (pixel evidence decides)
 const fop=f=>{let o=1;for(const m of (f||'').matchAll(/opacity\(\s*([\d.]+)(%?)\s*\)/g))o*=m[2]?(+m[1])/100:+m[1];return o;};
 const effOpacity=e=>{let o=1;for(let a=e;a&&a.nodeType===1;a=a.parentElement){const s=getComputedStyle(a);o*=(+s.opacity)*fop(s.filter);}return o;};
 const paintsBox=(e,pseudo)=>{const s=getComputedStyle(e,pseudo||null);
  if(pseudo&&(s.content==='none'||s.content==='normal'))return 'no';
  if(s.display==='none'||s.visibility==='hidden'||(+s.opacity)*fop(s.filter)<=A)return 'no';
  let maybe=false;const yes=()=>'yes';
  const ca=c=>{const a=colorAlpha(c);if(a===null){maybe=true;return 0;}return a;};
  if(ca(s.backgroundColor)>A)return yes();
  for(const layer of splitTop(s.backgroundImage)){const l=layer.trim();if(!l||l==='none')continue;
   if(/gradient\(/.test(l)){const cs=colorsIn(l);if(!cs.length)maybe=true;else if(cs.some(c=>ca(c)>A))return yes();}else maybe=true;}
  if(s.boxShadow&&s.boxShadow!=='none')for(const sh of splitTop(s.boxShadow)){const cs=colorsIn(sh),n=lens(sh);
   if((cs.length?cs.some(c=>ca(c)>A):ca(s.color)>A)&&n.some(x=>x!==0))return yes();}
  for(const b of ['Top','Right','Bottom','Left'])if(parseFloat(s['border'+b+'Width'])>0&&!/none|hidden/.test(s['border'+b+'Style'])&&ca(s['border'+b+'Color'])>A)return yes();
  if(parseFloat(s.outlineWidth)>0&&!/none/.test(s.outlineStyle)&&ca(s.outlineColor)>A)return yes();
  if(s.borderImageSource&&s.borderImageSource!=='none')maybe=true;
  if((s.maskImage&&s.maskImage!=='none')||(s.webkitMaskImage&&s.webkitMaskImage!=='none'))maybe=true;
  if(!pseudo&&/^(img|video|canvas|svg|iframe|object|embed|picture|input|textarea|select)$/i.test(e.tagName))maybe=true;
  let txt;if(pseudo){const c=s.content||'';if(/url\(|image-set\(/.test(c))maybe=true;txt=/["'][^"']+["']|counter|attr\(/.test(c);}
  else txt=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
  if(txt&&parseFloat(s.fontSize)>0){
   if(ca(s.webkitTextFillColor||s.color)>A)return yes();
   if(parseFloat(s.webkitTextStrokeWidth)>0&&ca(s.webkitTextStrokeColor)>A)return yes();
   if(s.textShadow&&s.textShadow!=='none'&&splitTop(s.textShadow).some(sh=>{const cs=colorsIn(sh);return cs.length?cs.some(c=>ca(c)>A):ca(s.color)>A;}))return yes();}
  return maybe?'maybe':'no';};
 const styleRender=e=>{if(effOpacity(e)<=A)return 'no';const r=e.getBoundingClientRect();let any='no';
  const one=x=>{let best='no';for(const p of [null,'::before','::after']){const v=paintsBox(x,p);if(v==='yes')return 'yes';if(v==='maybe')best='maybe';}return best;};
  const v0=one(e);if(v0==='yes')return 'yes';if(v0==='maybe')any='maybe';
  let n=0;for(const d of e.querySelectorAll('*')){if(++n>400){any='maybe';break;}if(!vis(d)||effOpacity(d)<=A)continue;const q=d.getBoundingClientRect();
   if(q.right<=r.left||q.left>=r.right||q.bottom<=r.top||q.top>=r.bottom)continue;const v=one(d);if(v==='yes')return 'yes';if(v==='maybe')any='maybe';}
  return any;};
 // pixel evidence recorded by the harness: data-uic-invisible marks an element whose capture did not change when hidden
 const rendered=e=>!e.hasAttribute('data-uic-invisible')&&styleRender(e)!=='no';`;
// Pixel evidence, step 1 (in the page): candidates = required/hit elements that are visible, on screen and not "no".
const PIXPREP=(sels,[W,H])=>String.raw`(()=>{const W=${W},H=${H},SELS=${JSON.stringify(sels)};${COMMON}
 for(const e of document.querySelectorAll('[data-uic-px],[data-uic-invisible]')){e.removeAttribute('data-uic-px');e.removeAttribute('data-uic-invisible');}
 const out=[];let n=0;
 for(const sel of SELS)for(const e of document.querySelectorAll(sel.replace(/:first$/,''))){if(e.hasAttribute('data-uic-px')||!vis(e))continue;
  if(styleRender(e)==='no')continue;const r=e.getBoundingClientRect();
  const x=Math.max(0,r.left),y=Math.max(0,r.top),x2=Math.min(W,r.right),y2=Math.min(H,r.bottom);if(x2-x<1||y2-y<1)continue;
  e.setAttribute('data-uic-px',String(n));out.push({n:n++,sel,x,y,w:x2-x,h:y2-y});}
 return out;})()`;
const PIXCLEAN=String.raw`(()=>{let restored=0;for(const e of document.querySelectorAll('[data-uic-px],[data-uic-invisible]')){
  if(e.__uicv){const v=e.__uicv;if(v[1])e.style.setProperty('visibility',v[1],v[2]);else e.style.removeProperty('visibility');if(!v[0]&&!e.getAttribute('style'))e.removeAttribute('style');delete e.__uicv;restored++;}
  e.removeAttribute('data-uic-px');e.removeAttribute('data-uic-invisible');}return restored;})()`;
const MEASURE=([W,H])=>String.raw`(()=>{const W=${W},H=${H};${COMMON}
 const scroller=e=>{for(let a=e.parentElement;a&&a!==document.body&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if((s.overflowX==='auto'||s.overflowX==='scroll')&&a.scrollWidth>a.clientWidth+1)return a;}return null;};
 const past=[];let worst=0;
 for(const e of document.querySelectorAll('body *')){if(!vis(e))continue;const r=e.getBoundingClientRect();
  const out=Math.max(r.right-W,-r.left);if(out<=0.5)continue;
  const sc=scroller(e);if(sc){const q=sc.getBoundingClientRect();if(q.left>=-0.5&&q.right<=W+0.5)continue;}
  past.push(name(e)+' ['+Math.round(r.left)+'…'+Math.round(r.right)+']');worst=Math.max(worst,out);}
 const overflow={widen:Math.max(0,Math.round(Math.max(innerWidth,de.scrollWidth)-W)),past:past.length,worst:Math.round(worst),ex:past.slice(0,4)};
 overflow.ok=overflow.widen===0&&overflow.past===0;
 const scrollY=Math.max(0,Math.round(de.scrollHeight-innerHeight));
 const hit=[];
 for(const sel of ['#end','#menuBtn','#hand .hc','#board .lane'])[...document.querySelectorAll(sel)].forEach((e,i)=>{if(!vis(e)||!rendered(e))return;const r=e.getBoundingClientRect();
  const inside=r.left>=-0.5&&r.top>=-0.5&&r.right<=W+0.5&&r.bottom<=H+0.5,cx=r.left+r.width/2,cy=r.top+r.height/2;
  const top=cx>=0&&cy>=0&&cx<=W&&cy<=H?document.elementFromPoint(cx,cy):null,hitOk=!!top&&(top===e||e.contains(top));
  hit.push({c:sel+(sel==='#end'||sel==='#menuBtn'?'':'['+i+']'),w:Math.round(r.width),h:Math.round(r.height),inside,hit:hitOk,ok:r.width>=44&&r.height>=44&&inside&&hitOk});});
 const sizes=[];const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=walk.nextNode())){if(!n.textContent.trim())continue;const e=n.parentElement;if(!vis(e))continue;const r=e.getBoundingClientRect();
  if(r.bottom<=0||r.top>=H||r.right<=0||r.left>=W)continue;const f=parseFloat(getComputedStyle(e).fontSize);if(f<13)sizes.push(f);}
 const text={count:sizes.length,min:sizes.length?Math.min(...sizes):null,deficit:Math.round(sizes.reduce((a,f)=>a+13-f,0)*10)/10,
  hist:Object.entries(sizes.reduce((m,f)=>(m[f]=(m[f]||0)+1,m),{})).sort((a,b)=>a[0]-b[0]).map(([f,c])=>f+'px×'+c).join(' ')};
 return {innerWidth,innerHeight,overflow,scrollY,hit,text};})()`;
const LIBHEAD=([W,H])=>String.raw`(()=>{const H=${H},W=${W},h=document.querySelector('.lhead'),x=document.getElementById('libx');if(!h||!x)return {missing:true};
 const r=h.getBoundingClientRect(),c=x.getBoundingClientRect(),cx=c.left+c.width/2,cy=c.top+c.height/2;
 const top=cx>=0&&cy>=0&&cx<=W&&cy<=H?document.elementFromPoint(cx,cy):null;
 return {y:Math.round(r.top),bottom:Math.round(r.bottom),inside:r.top>=-0.5&&r.bottom<=H+0.5&&r.left>=-0.5&&r.right<=W+0.5,closeHit:!!top&&(top===x||x.contains(top))};})()`;
// P1: required inventory with visual occlusion (MINOR-B) and clipped text.
const REQUIRED=(inv,[W,H])=>String.raw`(()=>{const W=${W},H=${H},INV=${JSON.stringify(inv)};${COMMON}
 const force=document.createElement('style');force.textContent='*,*::before,*::after{pointer-events:auto!important}';document.head.appendChild(force);
 try{
 const effOp=effOpacity;   // opacity × filter:opacity() of the layer and its ancestors
 const paints=(e,pseudo)=>paintsBox(e,pseudo)!=='no';   // the same rendering class as required elements
 const cover=t=>{const r=t.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(x<0||y<0||x>W||y>H)return null;
  for(const e of document.elementsFromPoint(x,y)){if(e===t||t.contains(e))return null;
   if(e.contains(t)){if(effOp(e)>0.05&&(paints(e,'::before')||paints(e,'::after')))return name(e)+'::pseudo';continue;}
   if(effOp(e)>0.05&&(paints(e)||paints(e,'::before')||paints(e,'::after')))return name(e);}
  return null;};
 const items=[];
 for(const sel0 of INV){const first=/:first$/.test(sel0),sel=sel0.replace(/:first$/,'');const els=[...document.querySelectorAll(sel)].slice(0,first?1:undefined);
  if(!els.length){items.push({c:sel,present:false,ok:false});continue;}
  els.forEach((e,i)=>{const r=e.getBoundingClientRect(),v=vis(e)&&rendered(e),inside=r.left>=-0.5&&r.top>=-0.5&&r.right<=W+0.5&&r.bottom<=H+0.5,cv=v&&inside?cover(e):null;
   items.push({c:els.length>1||first||/ \./.test(sel)?sel+'['+i+']':sel,present:true,visible:v,inside,cover:cv,ok:v&&inside&&!cv});});}
 // clipped text
 const clipped=[];
 const scrollable=e=>{for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(/auto|scroll/.test(s.overflowX+s.overflowY)&&(a.scrollHeight>a.clientHeight+1||a.scrollWidth>a.clientWidth+1))return true;}return false;};
 for(const e of document.querySelectorAll('body *')){if(!vis(e))continue;
  const own=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());if(!own.length)continue;
  const r=e.getBoundingClientRect();if(r.bottom<=0||r.top>=H||r.right<=0||r.left>=W)continue;if(scrollable(e))continue;
  const s=getComputedStyle(e);let why=null;
  if(s.textOverflow==='ellipsis'&&e.scrollWidth>e.clientWidth+1)why='ellipsis';
  else if((s.overflowX!=='visible'&&e.scrollWidth>e.clientWidth+1)||(s.overflowY!=='visible'&&e.scrollHeight>e.clientHeight+1))why='box';
  else{const rg=document.createRange();rg.selectNodeContents(own[0]);const tr=rg.getBoundingClientRect();
   for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const q=getComputedStyle(a);if(q.overflowX==='visible'&&q.overflowY==='visible')continue;
    const b=a.getBoundingClientRect();if(tr.left<b.left-1||tr.right>b.right+1||tr.top<b.top-1||tr.bottom>b.bottom+1){why='ancestor '+name(a);}break;}}
  if(why)clipped.push(name(e)+' «'+own.map(n=>n.textContent.trim()).join(' ').slice(0,24)+'» '+why);}
 return {items,clip:{count:clipped.length,list:clipped.slice(0,40)}};
 }finally{force.remove();}})()`;

// ---------- one full run → rows of measurements ----------
async function measureAll(root,bound,runDir){
 const server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}
  const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json','.svg':'image/svg+xml'};
  res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/index.html`;
 const ud=fs.mkdtempSync(path.join(runDir,'ui-matrix-chrome-'));
 const B=await launch(ud);
 let killer;const bounded=new Promise((_,rej)=>{killer=setTimeout(()=>rej(new NotRun('browser run exceeded '+bound+' ms')),bound);});
 const stop=()=>{try{B.kill();}catch{}try{server.close();}catch{}try{fs.rmSync(ud,{recursive:true,force:true});}catch{}};
 process.once('exit',stop);
 const alive=async why=>{try{await B.send('Browser.getVersion',{},undefined,5000);}catch(e){throw new NotRun('the browser stopped answering ('+why+')');}};
 try{
  if(B.error)throw new NotRun(B.error);
  const work=(async()=>{
   let ver;try{ver=(await B.send('Browser.getVersion',{},undefined,15000)).product;}catch(e){throw e instanceof NotRun?e:new NotRun('the browser did not answer Browser.getVersion within 15000 ms');}
   const rows={},tool=[];
   for(const lang of LANGS)for(const [w,h] of VIEWPORTS){const key=`${lang} ${w}x${h}`;let targetId=null,ctxId=null,timer;
    const close=async()=>{if(targetId)await B.send('Target.closeTarget',{targetId},undefined,5000).catch(()=>{});if(ctxId)await B.send('Target.disposeBrowserContext',{browserContextId:ctxId},undefined,5000).catch(()=>{});targetId=ctxId=null;};
    const scen=(async()=>{
     // each scenario in its own browser context: its own renderer and storage, so a hung or crashed page cannot
     // take later scenarios with it (NIT-2)
     ({browserContextId:ctxId}=await B.send('Target.createBrowserContext',{disposeOnDetach:false}));
     ({targetId}=await B.send('Target.createTarget',{url:'about:blank',browserContextId:ctxId}));const {sessionId:s}=await B.send('Target.attachToTarget',{targetId,flatten:true});
     await B.send('Page.enable',{},s);await B.send('Runtime.enable',{},s);
     await B.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:true},s);
     await B.send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',acceptLanguage:lang==='en'?'en-US,en':'ru-RU,ru'},s);
     await B.send('Emulation.setLocaleOverride',{locale:lang==='en'?'en-US':'ru-RU'},s).catch(e=>{if(!(e instanceof Error)||e instanceof NotRun||e instanceof CdpTimeout)throw e;});
     await B.send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{let x=${seedOf(lang,w,h)};Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);})();`},s);
     const ev=async e=>{const r=await B.send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s,15000);if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text||'').split('\n')[0]);return r.result.value;};
     // a timeout or a dead browser is never swallowed here (NIT-2); only "not there yet" is retried
     const loaded=async()=>{for(let i=0;i<150;i++){let ok=false;try{ok=await ev("!!document.getElementById('splashPlay')");}catch(e){if(e instanceof NotRun||e instanceof CdpTimeout)throw e;}if(ok)break;await sleep(100);}await ev(READY);};
     await B.send('Page.navigate',{url:base},s);await loaded();
     await ev(`(()=>{try{localStorage.setItem('gifted-lang',${JSON.stringify(lang)})}catch{}})()`);await B.send('Page.reload',{},s);await sleep(200);await loaded();
     const langNow=await ev('typeof LANG==="string"?LANG:null');if(langNow!==lang)throw Error('language '+langNow+' instead of '+lang);
     // MINOR-C pixel evidence (bounded): capture each on-screen required element, hide it, capture again
     const frame="new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))";
     // MINOR-D (#91, Architect 7385572817): the evidence is causal. The page is frozen for the pass (DevTools
     // Emulation.setScriptExecutionDisabled: no page timer, rAF or observer runs; CSS animations at rate 0, transitions
     // off); probe timers prove the freeze. Per candidate: A, hide→B1, restore→C1, no-op→S, hide→B2, restore→C2; a
     // decision needs A=C1=S=C2 and B1=B2, then A=B1 → renders nothing visible, else → renders. Anything else, a
     // candidate that cannot be hidden or restored, or more candidates than the limit → INCOMPLETE (a tool error,
     // exit 1), never a decision. The page is unfrozen and hiding undone in finally (+ a final sweep).
     const pixel=async sels=>{const cands=await ev(PIXPREP(sels,[w,h]));if(!cands.length)return;
      if(cands.length>PIXEL_LIMIT){await ev(PIXCLEAN);throw Error(`pixel evidence: ${cands.length} candidates exceed the limit ${PIXEL_LIMIT} (INCOMPLETE, no element left to style alone)`);}
      const pass=e=>{if(e instanceof NotRun||e instanceof CdpTimeout)throw e;};
      await B.send('Animation.enable',{},s).catch(pass);
      await B.send('Animation.setPlaybackRate',{playbackRate:0},s).catch(pass);
      await ev(`(async()=>{const st=document.createElement('style');st.id='__uic_notrans';st.textContent='*,*::before,*::after{transition:none!important}';document.head.appendChild(st);await ${frame};return true;})()`);
      const bad=[];let frozen=false;
      // isolation is shown, not assumed: probe timers (setInterval 1 ms, rAF) must tick before the freeze and must not
      // tick at all while the page is frozen; otherwise no decision is made (INCOMPLETE)
      const probe=()=>ev('window.__uicProbe?window.__uicProbe.slice():null');
      await ev(`(()=>{window.__uicProbe=[0,0];window.__uicProbeT=setInterval(()=>window.__uicProbe[0]++,1);const f=()=>{window.__uicProbe[1]++;window.__uicProbeR=requestAnimationFrame(f);};window.__uicProbeR=requestAnimationFrame(f);return true;})()`);
      await sleep(60);
      try{const p0=await probe();
        if(FAULT!=='nofreeze'){await B.send('Emulation.setScriptExecutionDisabled',{value:true},s);frozen=true;}
        const p1=await probe();
        if(!p0||!(p0[0]>0&&p0[1]>0))throw Error('pixel evidence INCOMPLETE: probe timers did not run before the freeze (isolation not shown)');
        for(const c of cands){const clip={x:c.x,y:c.y,width:c.w,height:c.h,scale:1};
        const shot=async()=>(await B.send('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:false},s)).data;
        // with the page frozen only the browser's own asynchronous raster/decode of the tool's change can still alter
        // the region: a capture is taken once it matches what is expected, or once two captures 30 ms apart agree
        // (at most 10); a region that does not settle → INCOMPLETE
        const cap=async expect=>{let p=await shot();if(expect&&samePixels(p,expect))return p;
          for(let k=0;k<10;k++){await sleep(30);const q=await shot();if(samePixels(p,q))return q;p=q;}throw Error(`pixel evidence INCOMPLETE: ${c.sel} (region does not settle on the frozen page)`);};
        const q=`document.querySelector('[data-uic-px="${c.n}"]')`;
        // MINOR-D (Architect 7385572817): the page is frozen for the whole pass (scripts off: no page timer, rAF or
        // observer runs; CSS animations at playback rate 0, transitions off). Only this tool changes the page, and the
        // change is checked causally: A, hide→B1, restore→C1, no-op→S, hide→B2, restore→C2 must give A=C1=S=C2 and B1=B2.
        const hide=()=>ev(`(()=>{const e=${q};if(!e)return false;e.__uicv=[e.hasAttribute('style'),e.style.getPropertyValue('visibility'),e.style.getPropertyPriority('visibility')];e.style.setProperty('visibility','hidden','important');return true;})()`);
        const restore=()=>FAULT==='restore'?Promise.resolve(false):ev(`(()=>{const e=${q};if(!e||!e.__uicv)return false;const v=e.__uicv;if(v[1])e.style.setProperty('visibility',v[1],v[2]);else e.style.removeProperty('visibility');if(!v[0]&&!e.getAttribute('style'))e.removeAttribute('style');delete e.__uicv;return true;})()`);
        const noop=()=>ev(`(()=>{const e=${q};return !!e;})()`);
        let decided=null,why='';
        const A=await cap(null);if(FAULT==='throw')throw Error('injected fault (UIC_FAULT=throw)');
        const cyc=async eb=>{let hid=false,back=false,B;try{hid=await hide();if(!hid){why='element vanished before hiding';return null;}B=await cap(eb);}
          finally{if(hid)back=await restore();}if(!back){why='element could not be restored';return null;}return [B,await cap(A)];};
        const one=await cyc(null);
        if(one){if(!(await noop())){why='element vanished';}else{const S=await cap(A);const two=await cyc(one[0]);
          if(two){if(!samePixels(one[1],A)||!samePixels(S,A)||!samePixels(two[1],A))why='region not the same after restoring (not caused by hiding)';
           else if(!samePixels(one[0],two[0]))why='hidden region differs between two hidings (not caused by hiding)';
           else{process.env.TOLTAG='D';decided=samePixels(A,one[0])?'invisible':'visible';process.env.TOLTAG='';fs.appendFileSync(process.env.TOLLOG+'.dec',c.sel+' '+decided+'\n');}}}}
        if(decided===null){bad.push(`${c.sel} (${why||'unstable'})`);continue;}
        if(decided==='invisible')await ev(`(()=>{const e=${q};if(e)e.setAttribute('data-uic-invisible','1');return true;})()`);}
        await sleep(40);const p2=await probe();
        if(!p1||!p2||p2[0]!==p1[0]||p2[1]!==p1[1])bad.push(`page scripts ran while frozen (probe ${JSON.stringify(p1)} → ${JSON.stringify(p2)}; isolation not established)`);}
      finally{if(frozen)await B.send('Emulation.setScriptExecutionDisabled',{value:false},s);
       const pa=await probe().catch(pass);await sleep(60);const pb=await probe().catch(pass);
       await ev('(()=>{clearInterval(window.__uicProbeT);cancelAnimationFrame(window.__uicProbeR);delete window.__uicProbe;delete window.__uicProbeT;delete window.__uicProbeR;return true;})()').catch(pass);const left=await ev(PIXCLEAN.replace("e.removeAttribute('data-uic-px');e.removeAttribute('data-uic-invisible');","e.removeAttribute('data-uic-px');")).catch(()=>0);
       await ev(`(async()=>{const st=document.getElementById('__uic_notrans');if(st)st.remove();await ${frame};return true;})()`);
       await B.send('Animation.setPlaybackRate',{playbackRate:1},s).catch(pass);
       if(!pa||!pb||!(pb[0]>pa[0]))throw Error('pixel evidence INCOMPLETE: page scripts did not resume after the pass');
       if(left)bad.push(`${left} element(s) still hidden after the pass were restored by the sweep`);}
      if(bad.length)throw Error('pixel evidence INCOMPLETE: '+bad.slice(0,4).join('; ')+(bad.length>4?` (+${bad.length-4})`:''));};
     await pixel(INVENTORY.splash);const sp=await ev(MEASURE([w,h])),sr=await ev(REQUIRED(INVENTORY.splash,[w,h]));await ev(PIXCLEAN);
     await ev("library('loc','pick')");await ev(READY);await pixel(INVENTORY.library);
     const lib=await ev(LIBHEAD([w,h])),lm=await ev(MEASURE([w,h])),lr=await ev(REQUIRED(INVENTORY.library,[w,h]));await ev(PIXCLEAN);
     await ev("closeOv();pickedHero='eng';heroPick();startMatch(false);render()");await ev(READY);await pixel(INVENTORY.match);
     const m=await ev(MEASURE([w,h])),mr=await ev(REQUIRED(INVENTORY.match,[w,h]));await ev(PIXCLEAN);
     const out={};
     out[`${key} M-OVERFLOW splash`]={ok:sp.overflow.ok,m:{...sp.overflow,innerWidth:sp.innerWidth}};
     out[`${key} M-LIBHEAD library`]={ok:!lib.missing&&lib.inside&&lib.closeHit,m:lib};
     out[`${key} M-OVERFLOW library`]={ok:lm.overflow.ok,m:{...lm.overflow,innerWidth:lm.innerWidth}};
     out[`${key} M-OVERFLOW match`]={ok:m.overflow.ok,m:{...m.overflow,innerWidth:m.innerWidth}};
     out[`${key} M-NOSCROLL match`]={ok:m.scrollY===0,m:{scrollY:m.scrollY}};
     out[`${key} M-HIT match`]={ok:m.hit.length>0&&m.hit.every(c=>c.ok),m:{controls:m.hit}};
     out[`${key} M-TEXT match`]={ok:m.text.count===0,m:m.text};
     for(const [scr,r] of [['splash',sr],['library',lr],['match',mr]]){
      out[`${key} M-REQUIRED ${scr}`]={ok:r.items.every(x=>x.ok),m:{items:r.items}};
      out[`${key} M-CLIP ${scr}`]={ok:r.clip.count===0,m:r.clip};}
     await close();return out;})();
    scen.catch(()=>{});
    try{Object.assign(rows,await Promise.race([scen,new Promise((_,rej)=>{timer=setTimeout(()=>rej(new CdpTimeout(`the page did not finish within ${PAGE_TIMEOUT} ms`)),PAGE_TIMEOUT);})]));}
    catch(e){
     if(e instanceof NotRun)throw e;
     if(e instanceof CdpTimeout){await alive(e.message);           // browser dead → NOT RUN; browser fine → the page failed
      await close();
      tool.push(key+': '+e.message+' (page closed, run continues)');}
     else{tool.push(key+': '+e.message);await close();}}
    finally{clearTimeout(timer);}
   }
   return {ver,rows,tool};})();
  work.catch(()=>{});
  return await Promise.race([work,bounded]);
 }finally{clearTimeout(killer);if(B.send&&!B.state.exited)await Promise.race([B.send('Browser.close',{},undefined,2000).catch(()=>{}),sleep(500)]);stop();}
}

// ---------- classification against UI_HIST ----------
// Replacements of required elements (Architect 7359514333): a format check cannot prove that a decision exists, so
// in P1 the registry is CLOSED — docs/ui-2.0/ui-replacements.json must be exactly
// {"kind":"gifted-ui-replacements","note":<text>,"replacements":[]}. Any entry, any other field or a malformed file
// fails the run before any browser starts (exit 1). Opening it needs a separately approved replacement mechanism
// with independently verified PO decisions and Architect READY scope; this tool never waives a required element.
// G6 (Architect 7369096802): JSON.parse keeps the last of duplicated keys, so a hidden entry could sit in the file;
// duplicated keys in any object of the registry are rejected (small scanner, no dependency).
function duplicateKeys(t){const st=[],dup=[];let i=0;
 const str=()=>{let o='';i++;for(;i<t.length&&t[i]!=='"';i++){if(t[i]==='\\'){o+=t[i]+t[i+1];i++;}else o+=t[i];}i++;return o;};
 while(i<t.length){const c=t[i];
  if(c==='"'){const top=st[st.length-1],v=str();if(top&&top.obj&&top.expectKey){if(top.keys.has(v))dup.push(v);top.keys.add(v);top.expectKey=false;}continue;}
  if(c==='{')st.push({obj:true,keys:new Set(),expectKey:true});else if(c==='[')st.push({obj:false});else if(c==='}'||c===']')st.pop();
  else if(c===','){const top=st[st.length-1];if(top&&top.obj)top.expectKey=true;}i++;}
 return dup;}
function loadReplacements(){
 if(!fs.existsSync(REPL))return {list:[],errors:['missing '+path.relative(REPO,REPL)]};
 const text=fs.readFileSync(REPL,'utf8');let j;try{j=JSON.parse(text);}catch{return {list:[],errors:['ui-replacements.json is not JSON']};}
 const dup=duplicateKeys(text);if(dup.length)return {list:[],errors:['ui-replacements.json has duplicated key(s): '+[...new Set(dup)].join(', ')+' (ambiguous; JSON.parse would silently keep the last one)']};
 const e=[];
 if(!j||typeof j!=='object'||Array.isArray(j)||JSON.stringify(Object.keys(j).sort())!=='["kind","note","replacements"]'||j.kind!=='gifted-ui-replacements'||typeof j.note!=='string'||!Array.isArray(j.replacements))
  e.push('ui-replacements.json must be exactly {kind:"gifted-ui-replacements", note, replacements:[]}');
 else if(j.replacements.length)e.push(`ui-replacements.json holds ${j.replacements.length} replacement(s): the replacement registry is closed in P1 (no approved replacement mechanism; required elements cannot be waived)`);
 return {list:[],errors:e};
}
const base=c=>c.replace(/\[\d+\]$/,'');
const missingFrom=(old,cur)=>{const now=new Set(cur.map(x=>x.c));return old.filter(o=>!now.has(o.c)).map(o=>o.c);};
const worseBy={
 'M-OVERFLOW':(a,b)=>a.widen>b.widen||a.past>b.past||a.worst>b.worst+1,
 'M-NOSCROLL':(a,b)=>a.scrollY>b.scrollY+1,
 'M-LIBHEAD':(a,b)=>!!a.missing||(b.closeHit&&!a.closeHit)||(b.inside&&!a.inside)||a.y<b.y-1,
 'M-TEXT':(a,b)=>a.count>b.count||(a.min!==null&&(b.min===null||a.min<b.min))||a.deficit>b.deficit+0.05,
 'M-HIT':(a,b)=>{if(missingFrom(b.controls,a.controls).length)return true;   // MINOR-A: a control of UI_HIST is gone
  const old=new Map(b.controls.map(c=>[c.c,c]));
  return a.controls.some(c=>{const o=old.get(c.c);if(!o||o.ok)return !c.ok;return Math.min(c.w,c.h)<Math.min(o.w,o.h)-0.5||(o.inside&&!c.inside)||(o.hit&&!c.hit);});},
 'M-REQUIRED':(a,b)=>{const cur=new Map(a.items.map(x=>[x.c,x]));
  return b.items.some(o=>{const x=cur.get(o.c);if(!x||!x.present)return o.present;if(o.ok)return !x.ok;return (o.visible&&!x.visible)||(o.inside&&!x.inside)||(!o.cover&&!!x.cover);})||
   a.items.some(x=>!x.ok&&!b.items.some(o=>o.c===x.c));},
 'M-CLIP':(a,b)=>a.count>b.count||a.list.some(x=>!b.list.includes(x)),
};
function classify(rows,hist){
 const out=[];
 for(const [k,h] of Object.entries(hist.rows)){const r=rows[k],id=k.split(' ')[2];
  if(!r){out.push({k,status:'MISSING'});continue;}
  // MINOR-A: in M-HIT a control of UI_HIST that is missing (or no longer renders) is WORSE even when the rest pass
  const gone=id==='M-HIT'?missingFrom(h.m.controls,r.m.controls):[];
  const st=gone.length?'WORSE':r.ok?(h.ok?'PASS':'IMPROVED'):h.ok?'NEW':worseBy[id](r.m,h.m)?'WORSE':'HISTORICAL';
  out.push({k,status:st,same:JSON.stringify(r.m)===JSON.stringify(h.m),m:r.m,h:h.m,...(gone.length?{gone}:{})});}
 for(const k of Object.keys(rows))if(!hist.rows[k])out.push({k,status:'UNEXPECTED',m:rows[k].m});
 return out;
}
const brief=(id,m)=>{if(!m)return '';switch(id){
 case 'M-OVERFLOW':return `widen ${m.widen}px, ${m.past} past the edge${m.past?' (worst '+m.worst+'px: '+m.ex.slice(0,2).join(', ')+')':''}`;
 case 'M-NOSCROLL':return `taller by ${m.scrollY}px`;
 case 'M-LIBHEAD':return m.missing?'header missing':`header y=${m.y}..${m.bottom}, close hit ${m.closeHit}`;
 case 'M-HIT':{const bad=m.controls.filter(c=>!c.ok);return bad.length?`${bad.length}/${m.controls.length}: `+bad.slice(0,3).map(c=>`${c.c} ${c.w}×${c.h}${c.inside?'':' off-screen'}${c.hit?'':' not hit'}`).join('; '):`${m.controls.length} controls ok`;}
 case 'M-TEXT':return m.count?`${m.count} nodes < 13 px, min ${m.min}px, deficit ${m.deficit} (${m.hist})`:'no text < 13 px';
 case 'M-REQUIRED':{const bad=m.items.filter(x=>!x.ok);return bad.length?`${bad.length}/${m.items.length}: `+bad.slice(0,3).map(x=>x.c+(!x.present?' missing':!x.visible?' hidden':!x.inside?' off-screen':' covered by '+x.cover)).join('; '):`${m.items.length} items present, visible, on screen, not covered`;}
 case 'M-CLIP':return m.count?`${m.count} clipped: ${m.list.slice(0,2).join('; ')}`:'no clipped text';
 default:return '';}};
function oracleRun(root,out,timeout){
 const r=spawnSync(process.execPath,[ORACLE,`--root=${root}`,`--out=${out}`],{encoding:'utf8',timeout,env:{...process.env,HTTPS_PROXY:'',HTTP_PROXY:'',https_proxy:'',http_proxy:''}});
 const line=(r.stdout||'').trim().split('\n').pop()||'';const mm=/(\d+)\/(\d+) cases agree; mismatches: (.*)$/.exec(line);
 return mm?{agree:+mm[1],total:+mm[2],mismatches:mm[3]==='none'?[]:mm[3].split(', ')}:{error:(r.error?r.error.message:'exit '+r.status)+' '+((r.stderr||'').trim().split('\n').pop()||'').slice(0,160)};}
const filesOf=root=>Object.fromEntries(['index.html','styles.css','game.js','tutorial.js','locales/en.js'].map(f=>[f,fs.existsSync(path.join(root,f))?sha(fs.readFileSync(path.join(root,f))):null]));
function loadHist(){
 const e=[];const rd=(f,pin)=>{if(!fs.existsSync(f)){e.push('no UI_HIST measurements at '+path.relative(REPO,f));return null;}const t=fs.readFileSync(f);
  if(sha(t)!==pin){e.push(`${path.relative(REPO,f)} SHA-256 ${sha(t)} is not the pinned ${pin}`);return null;}const j=JSON.parse(t);if(j.uiHist!==UI_HIST)e.push(path.relative(REPO,f)+': measurements of another commit');return j;};
 const p0=rd(HIST,HIST_SHA),p1=rd(HIST_P1,HIST_P1_SHA);
 if(p0&&p1){for(const [k,v] of Object.entries(p0.rows))if(JSON.stringify(p1.rows[k])!==JSON.stringify(v))e.push('P1 record differs from the P0 record in '+k);
  if(JSON.stringify(p0.files)!==JSON.stringify(p1.files))e.push('P1 record made on other files than the P0 record');}
 return {hist:p1,p0,errors:e};
}

// ---------- controls ----------
// A UI copy of ROOT: index.html, styles.css, game.js, tutorial.js, manifest.json, locales are copied (mutable);
// everything else (assets…) is a symlink. The repository is never modified.
function uiCopy(css,mut){const d=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-ctl-'));
 for(const e of fs.readdirSync(ROOT)){if(e==='.git')continue;const s=path.join(ROOT,e),t=path.join(d,e);
  if(['index.html','styles.css','game.js','tutorial.js','manifest.json'].includes(e))fs.copyFileSync(s,t);else if(e==='locales')fs.cpSync(s,t,{recursive:true});else fs.symlinkSync(s,t);}
 if(css)fs.appendFileSync(path.join(d,'styles.css'),'\n/* control */\n'+css+'\n');if(mut)mut(d);return d;}
const once=(f,a,b)=>{const s=fs.readFileSync(f,'utf8'),n=s.split(a).length-1;if(n!==1)throw Error(`anchor found ${n} times`);fs.writeFileSync(f,s.replace(a,b));};
const self=(args,env={},timeout=500000)=>spawnSync(process.execPath,[__filename,...args],{encoding:'utf8',maxBuffer:1<<26,timeout,env:{...process.env,...env}});
const report=o=>{try{return JSON.parse(fs.readFileSync(path.join(o,'ui-matrix.json'),'utf8'));}catch{return null;}};
const hc=(j,id,...st)=>st.reduce((a,s)=>a+((j.byCheck[id]||{})[s]||0),0);
const regWith=(t,list)=>{const f=path.join(t,'docs/ui-2.0/ui-replacements.json');const j=JSON.parse(fs.readFileSync(f,'utf8'));j.replacements=list;fs.writeFileSync(f,JSON.stringify(j,null,1));};
const M2='#end{background:transparent!important;background-image:none!important;color:transparent!important;border-color:transparent!important;outline:none!important;box-shadow:none!important;text-shadow:none!important}';
const endGone=j=>j.classified.filter(c=>c.k.includes('M-HIT')&&(c.gone||[]).includes('#end')).length===14;
const endGone12=j=>{const g=j.classified.filter(c=>c.k.includes('M-HIT')&&(c.gone||[]).includes('#end'));return g.length===12&&g.every(c=>!c.k.includes('320x568'));};
const RASTER='#end{background:transparent!important;background-image:url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==)!important;color:transparent!important;border-color:transparent!important;outline:none!important;box-shadow:none!important;text-shadow:none!important}';
const JS_ANIM="setInterval(()=>{const b=document.getElementById('bottom');if(b)b.style.backgroundColor='hsl('+(Math.floor(performance.now())%360)+',80%,50%)';},3);function render(";
// periodic change behind the end button (Secondary 7385500692: 130/150/170 ms gave false VISIBLE before the freeze)
const TOGGLE=P=>`setInterval(()=>{const b=document.getElementById('bottom');if(b)b.style.backgroundColor=(Math.floor(performance.now()/${P})%2)?'#0a3':'#c21';},${P});function render(`;
const endGoneClean=j=>!j.incomplete&&!j.tool.length&&endGone12(j);
const allTool=re=>j=>j.incomplete>0&&j.tool.length===14&&j.tool.every(t=>re.test(t));
const quiet=j=>!j.counts.NEW&&!j.counts.WORSE&&!j.incomplete;
// a copy of the tool layout (script, records, replacements, oracle) for controls that change those files
function toolCopy(mut){const t=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-tool-'));
 for(const [f,src] of [['scripts/check-ui-matrix-browser.cjs',__filename],['docs/ui-2.0/ui-matrix-hist.json',HIST],['docs/ui-2.0/ui-matrix-hist-p1.json',HIST_P1],['docs/ui-2.0/ui-replacements.json',REPL],['tools/ui-2.0/label-pixel-oracle.cjs',ORACLE]]){
  fs.mkdirSync(path.dirname(path.join(t,f)),{recursive:true});fs.copyFileSync(src,path.join(t,f));}
 if(mut)mut(t);return t;}
function parseOnly(ids){
 const f=process.argv.filter(x=>x==='--only-controls'||x.startsWith('--only-controls='));if(!f.length)return null;
 const die=m=>{console.error('usage: --only-controls '+m);process.exit(2);};
 if(f.length>1)die('given more than once');if(!f[0].startsWith('--only-controls='))die('needs =<id,…>');
 const raw=f[0].slice(16);if(!raw.trim())die('with an empty list');const parts=raw.split(',');
 if(parts.some(x=>!x.trim()))die('with an empty item');
 const dup=parts.filter((x,i)=>parts.indexOf(x)!==i);if(dup.length)die('repeats: '+[...new Set(dup)].join(', '));
 const unk=parts.filter(x=>!ids.includes(x));if(unk.length)die('unknown control id(s): '+unk.join(', ')+' (exact ids: '+ids.join(' ')+')');
 return parts;}
function controls(){
 const C=[
  ['P0 unchanged UI','',null,0,j=>quiet(j)&&j.identical===j.total,'measurements identical to UI_HIST'],
  ['P1 library header fixed in landscape','@media(max-height:520px){#ov{align-items:flex-start!important}}',null,0,j=>quiet(j)&&hc(j,'M-LIBHEAD','IMPROVED')===4,'M-LIBHEAD IMPROVED ×4'],
  ['P2 menu button 44 px in landscape (no layout shift)','@media(orientation:landscape){#menuBtn{min-width:44px!important;min-height:44px!important}}',null,0,
   j=>quiet(j)&&j.classified.filter(c=>c.k.includes('M-HIT')&&c.status==='HISTORICAL'&&!c.same).length===4,'M-HIT: 4 landscape rows a smaller historical defect'],
  ['P3 hand card names 9 → 11 px','#hand .hc .nm{font-size:11px!important}',null,0,
   j=>quiet(j)&&j.classified.filter(c=>c.k.includes('M-TEXT')&&c.m&&c.h&&c.m.deficit<c.h.deficit).length>=12,'M-TEXT: smaller deficit'],
  ['P4 transparent full-screen layer, pointer-events:none','body::after{content:"";position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:transparent}',null,0,j=>quiet(j)&&j.identical===j.total,'nothing covered (MINOR-B positive)'],
  ['N1 body min-width 520 px','body{min-width:520px!important}',null,1,j=>hc(j,'M-OVERFLOW','NEW')>=28,'M-OVERFLOW NEW'],
  ['N1b board min-width 640 px','#board{min-width:640px!important}',null,1,j=>j.classified.filter(c=>c.k.includes('M-OVERFLOW match')&&c.status==='NEW').length===10,'M-OVERFLOW NEW in the 10 portrait matches'],
  ['N1c end button pushed past the right edge','#end{position:relative!important;left:100vw!important}',null,1,j=>hc(j,'M-HIT','WORSE')>=12&&hc(j,'M-OVERFLOW','NEW')>=14,'M-HIT WORSE, M-OVERFLOW NEW'],
  ['N1d end button covered by another layer','#bottom::after{content:"";position:fixed;inset:0;z-index:2147483647}',null,1,j=>hc(j,'M-HIT','WORSE','NEW')===14,'M-HIT WORSE (not hit)'],
  ['N2 hand card text 12 → 6 px','#hand .hc .nm,#hand .hc *{font-size:6px!important}',null,1,j=>hc(j,'M-TEXT','WORSE')>=12&&!hc(j,'M-TEXT','PASS','IMPROVED'),'M-TEXT WORSE'],
  ['N4 end/menu 44 px in portrait push the hand down','#end,#menuBtn{min-width:44px!important;min-height:44px!important}',null,1,j=>hc(j,'M-NOSCROLL','WORSE','NEW')>=4,'M-NOSCROLL WORSE/NEW'],
  ['N5 menu button hidden (visibility:hidden)','#menuBtn{visibility:hidden!important}',null,1,j=>j.classified.filter(c=>c.k.includes('M-HIT')&&c.status==='WORSE'&&(c.gone||[]).includes('#menuBtn')).length===14&&hc(j,'M-REQUIRED','WORSE','NEW')>=14,'M-HIT WORSE (control gone) ×14, M-REQUIRED (MINOR-A)'],
  ['N5b end button removed (display:none)','#end{display:none!important}',null,1,j=>j.classified.filter(c=>c.k.includes('M-HIT')&&(c.gone||[]).includes('#end')).length===14,'M-HIT WORSE (control gone) ×14'],
  ['N5c library close button hidden','#libx{visibility:hidden!important}',null,1,j=>hc(j,'M-REQUIRED','WORSE','NEW')>=14,'M-REQUIRED library WORSE/NEW'],
  // MINOR-C (#91): a required element that no longer renders is gone; legitimate transparency is not
  ['P6 lanes as transparent containers with visible contents','#board .lane{background:transparent!important;border-color:transparent!important;box-shadow:none!important}',null,0,j=>quiet(j)&&j.identical===j.total,'identical: contents still render (MINOR-C positive)'],
  ['P7 end button filter:opacity(.9)','#end{filter:opacity(.9)!important}',null,0,j=>quiet(j)&&j.identical===j.total,'identical (MINOR-C positive)'],
  ['N8 end button filter:opacity(0)','#end{filter:opacity(0)!important}',null,1,j=>j.classified.filter(c=>c.k.includes('M-HIT')&&(c.gone||[]).includes('#end')).length===14&&hc(j,'M-REQUIRED','NEW','WORSE')>=12,'M-HIT WORSE (#end gone) ×14, M-REQUIRED (Inspector O6)'],
  ['N8b end button rendered fully transparent','#end{background:none!important;color:transparent!important;border-color:transparent!important;box-shadow:none!important;text-shadow:none!important}',null,1,j=>j.classified.filter(c=>c.k.includes('M-HIT')&&(c.gone||[]).includes('#end')).length===14,'M-HIT WORSE (#end gone) ×14 (Inspector O8)'],
  ['N8c ancestor of the end button filter:opacity(0)','#bottom{filter:opacity(0)!important}',null,1,j=>j.classified.filter(c=>c.k.includes('M-HIT')&&(c.gone||[]).includes('#end')).length===14,'M-HIT WORSE (#end gone) ×14'],
  ['N8d menu button opacity .02','#menuBtn{opacity:.02!important}',null,1,j=>j.classified.filter(c=>c.k.includes('M-HIT')&&(c.gone||[]).includes('#menuBtn')).length===14,'M-HIT WORSE (#menuBtn gone) ×14'],
  // MINOR-C one rendering class (Architect 7369096802, Secondary 7368914150 M5–M8): actual alpha of shadows,
  // gradients, modern colours and text shadows; pixel evidence for what style cannot decide
  ['N9 = M5: transparent end + box-shadow 0 0 0 0 rgba(0,0,0,0)',M2+'#end{box-shadow:0 0 0 0 rgba(0,0,0,0)!important}',null,1,endGone,'#end gone ×14'],
  ['N9b = M6: transparent end + transparent gradient',M2+'#end{background-image:linear-gradient(transparent,transparent)!important}',null,1,endGone,'#end gone ×14'],
  ['N9c = M7: end in oklch(… / 0)','#end{background:oklch(.7 .1 80 / 0)!important;color:oklch(.7 .1 80 / 0)!important;border-color:oklab(.5 0 0 / 0)!important;box-shadow:none!important;text-shadow:none!important}',null,1,endGone,'#end gone ×14'],
  ['N9d = M8: transparent end + text-shadow 0 0 0 transparent',M2+'#end{text-shadow:0 0 0 transparent!important}',null,1,endGone,'#end gone ×14'],
  ['N9e transparent end + shadows in lab()/color() with alpha 0',M2+'#end{box-shadow:0 4px 8px lab(50 20 20 / 0)!important;text-shadow:0 0 3px color(srgb 1 1 1 / 0)!important}',null,1,endGone,'#end gone ×14'],
  ['N9f transparent end + fully transparent raster image (pixel evidence)',M2+'#end{background-image:url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==)!important}',null,1,endGone12,'#end gone in the 12 rows where it is on screen (style undecided, pixels identical; at 320×568 it is below the screen, no pixels)'],
  ['N9g end clipped away by clip-path (pixel evidence)','#end{clip-path:inset(50%)!important}',null,1,endGone12,'#end gone in the 12 rows where it is on screen (style says text, pixels identical)'],
  ['P8 visible equivalent of M5: transparent end + opaque spread shadow',M2+'#end{box-shadow:0 0 0 3px rgba(255,200,0,.9)!important}',null,0,j=>quiet(j)&&j.identical===j.total,'identical'],
  ['P9 visible equivalent of M6: transparent end + opaque gradient',M2+'#end{background-image:linear-gradient(#c90,#960)!important}',null,0,j=>quiet(j)&&j.identical===j.total,'identical'],
  ['P10 visible equivalent of M7: end in oklch(… / 1)','#end{background:oklch(.7 .1 80 / 1)!important;color:oklch(.2 .05 80)!important}',null,0,j=>quiet(j)&&j.identical===j.total,'identical'],
  ['P11 visible equivalent of M8: transparent end + text shadow with alpha',M2+'#end{text-shadow:0 0 1px #fff!important}',null,0,j=>quiet(j)&&j.identical===j.total,'identical'],
  ['P12 transparent end + opaque raster image (pixel evidence)',M2+'#end{background-image:url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGO4o6HxHwAFPAIsDsQvxQAAAABJRU5ErkJggg==)!important;background-size:cover!important}',null,0,j=>quiet(j)&&j.identical===j.total,'identical'],
  // MINOR-D (#91, Architect 7373461820): unstable rendering, skipped candidates and the limit are INCOMPLETE, never PASS
  ['N10 = X12: JS animation behind an end button drawn by a transparent raster',RASTER,d=>once(path.join(d,'game.js'),'function render(',JS_ANIM),1,endGoneClean,'#end gone in the 12 on-screen rows: the frozen page isolates the animation (Secondary X12)'],
  ['N10b = X10: JS animation behind an end button cut by clip-path','#end{clip-path:inset(50%)!important}',d=>once(path.join(d,'game.js'),'function render(',JS_ANIM),1,endGoneClean,'#end gone in the 12 on-screen rows: the frozen page isolates the animation (Secondary X10)'],
  ['N10c candidates over the pixel limit (--pixel-limit=3)','',null,1,j=>j.incomplete>0&&j.tool.length===14&&j.tool.every(t=>/exceed the limit 3/.test(t)),'INCOMPLETE in all 14 scenarios',{args:['--pixel-limit=3']}],
  ['N10d page that removes a candidate when it is hidden','',d=>once(path.join(d,'game.js'),'function render(',"new MutationObserver(()=>{const e=document.getElementById('end');if(e&&e.style.visibility==='hidden')e.remove();}).observe(document.documentElement,{attributes:true,subtree:true,attributeFilter:['style']});function render("),0,j=>quiet(j)&&j.identical===j.total,'identical: the frozen page cannot react to the hiding (its observer never removes #end); restoration failure → N10f'],
  ['N10p40 periodic background change every 40 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(40)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10p100 periodic background change every 100 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(100)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10p130 periodic background change every 130 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(130)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10p150 periodic background change every 150 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(150)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10p170 periodic background change every 170 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(170)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10p190 periodic background change every 190 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(190)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10p210 periodic background change every 210 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(210)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10p230 periodic background change every 230 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(230)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10p250 periodic background change every 250 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(250)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10p400 periodic background change every 400 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(400)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10p1000 periodic background change every 1000 ms behind a transparent-raster end button',RASTER,d=>once(path.join(d,'game.js'),'function render(',TOGGLE(1000)),1,endGoneClean,'#end gone in the 12 on-screen rows, no false VISIBLE, no INCOMPLETE'],
  ['N10f restoration fails (UIC_FAULT=restore)','',null,1,allTool(/pixel evidence INCOMPLETE: .*could not be restored/),'INCOMPLETE in all 14 scenarios, swept',{env:{UIC_FAULT:'restore'}}],
  ['N10g error in the middle of the pass (UIC_FAULT=throw)','',null,1,allTool(/injected fault/),'INCOMPLETE in all 14 scenarios; page unfrozen (else: did not resume)',{env:{UIC_FAULT:'throw'}}],
  ['N10h no freeze (UIC_FAULT=nofreeze) with a 150 ms change','',d=>once(path.join(d,'game.js'),'function render(',TOGGLE(150)),1,allTool(/isolation not established/),'INCOMPLETE in all 14 scenarios: the probe proves isolation missing',{env:{UIC_FAULT:'nofreeze'}}],
  ['N10e = X13: X12 without the animation',RASTER,null,1,endGone12,'#end gone in the 12 on-screen rows (control for N10)'],
  ['P13 JS timer that paints nothing (title every 3 ms)','',d=>once(path.join(d,'game.js'),'function render(',"setInterval(()=>{document.title='t'+performance.now();},3);function render("),0,j=>quiet(j)&&j.identical===j.total,'identical: timers alone are not instability'],
  ['P14 CSS animation behind the end button (paused for the evidence)','@keyframes uicp{from{background-color:#123}to{background-color:#c90}}#bottom{animation:uicp .2s infinite alternate!important}',null,0,j=>quiet(j)&&j.identical===j.total,'identical: stable visible'],
  ['P16 visible end button over a 150 ms background change','',d=>once(path.join(d,'game.js'),'function render(',TOGGLE(150)),0,j=>quiet(j)&&j.identical===j.total,'identical: stable visible'],
  ['P17 JS animation outside the candidates (#info, 3 ms)','',d=>once(path.join(d,'game.js'),'function render(',"setInterval(()=>{const b=document.getElementById('info');if(b)b.style.backgroundColor='hsl('+(Math.floor(performance.now())%360)+',80%,50%)';},3);function render("),0,j=>quiet(j)&&j.identical===j.total,'identical: unrelated animation does not count'],
  ['P15 = X9: end button with inline visibility:visible !important','',d=>once(path.join(d,'game.js'),'function render(',"setTimeout(function f(){const e=document.getElementById('end');if(e)e.style.setProperty('visibility','visible','important');else setTimeout(f,50);},0);function render("),0,j=>quiet(j)&&j.identical===j.total,'identical: hiding restored exactly'],
  ['N6 opaque full-screen layer, pointer-events:none','body::after{content:"";position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:#123}',null,1,j=>hc(j,'M-REQUIRED','NEW','WORSE')>=41&&!hc(j,'M-REQUIRED','PASS')&&j.classified.filter(c=>c.k.includes('M-REQUIRED')&&c.status==='HISTORICAL').every(c=>c.m.items.every(x=>!x.inside||!x.visible)),'≥ 41 M-REQUIRED rows NEW/WORSE (independently observed 41 = NEW 30 + WORSE 11: 38 screens with a covered item, plus 3 historical rows whose on-screen items become invisible by pixel evidence), none PASS (MINOR-B)'],
  ['N6b opaque layer over the end button only, pointer-events:none','#bottom::before{content:"";position:fixed;left:0;right:0;bottom:0;height:40vh;z-index:2147483647;pointer-events:none;background:rgba(0,0,0,.9)}',null,1,j=>j.classified.filter(c=>c.k.includes('M-REQUIRED match')&&(c.m.items||[]).some(x=>x.c==='#end'&&x.cover)&&(c.status==='NEW'||c.status==='WORSE')).length===12,'M-REQUIRED match: #end covered in all 12 rows where it is on screen'],
  ['N7 card names clipped by ellipsis','#hand .hc .nm{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;max-width:20px!important;display:block!important}',null,1,j=>hc(j,'M-CLIP','NEW','WORSE')>=10,'M-CLIP NEW/WORSE'],
  ['N3 one viewport throws (incomplete)','',d=>once(path.join(d,'game.js'),'function startMatch(',"function startMatch(){if(innerWidth===320)throw Error('control: startMatch at 320');return startMatch_.apply(this,arguments);}function startMatch_("),1,j=>j.incomplete>0,'INCOMPLETE'],
  ['N11 page hangs at one viewport (NIT-2)','',d=>once(path.join(d,'game.js'),'function startMatch(',"function startMatch(){if(innerWidth===360){for(;;){}}return startMatch_.apply(this,arguments);}function startMatch_("),1,j=>j.tool.length===2&&j.counts.MISSING===26&&j.tool.every(t=>/360x740: .*(did not finish|no answer)/.test(t))&&j.counts.PASS+j.counts.HISTORICAL===156,'INCOMPLETE: the 2 hung scenarios closed after the page timeout, the other 12 measured',{args:['--page-timeout=20000']}],
 ];
 const TI=['T1','T1b','T2','T3','T4','T5','T6','T7','T9','T8'];
 const ALL=[...C.map(c=>c[0].split(' ')[0]),...TI,'R','CLI'];
 if(new Set(ALL).size!==ALL.length){console.error('internal: duplicate control ids');process.exit(2);}
 // MINOR-E (#91, Architect 7373461820): --only-controls=<id,…> selects controls by EXACT id. Any explicitly selected
 // run is DIAGNOSTIC ONLY: exit 3 when every selected control is as expected (no "PASS:" line), exit 1 when one is not.
 // Missing, empty, repeated or unknown ids, an empty item, a flag without value or given twice → exit 2. Only the full
 // set (no --only-controls) can end with PASS and exit 0.
 const sel=parseOnly(ALL);
 const want=id=>!sel||sel.includes(id);
 const CC=C.filter(c=>want(c[0].split(' ')[0]));
 let fail=0;const rows=[];
 for(const [name,css,mut,exp,test,what,opt={}] of CC){const d=uiCopy(css,mut),o=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-ctl-out-'));
  const tool=null;
  const t=Date.now(),r=tool?spawnSync(process.execPath,[path.join(tool,'scripts/check-ui-matrix-browser.cjs'),`--root=${d}`,`--out=${o}`,'--no-oracle',...(opt.args||[])],{encoding:'utf8',maxBuffer:1<<26,timeout:500000})
   :self([`--root=${d}`,`--out=${o}`,'--no-oracle',...(opt.args||[])],opt.env||{}),j=report(o);
  let ok=false;try{ok=r.status===exp&&!!j&&!!test(j);}catch{}if(!ok)fail++;
  rows.push(`| ${name} | exit ${exp}, ${what} | ${r.status} | ${j?Object.entries(j.counts).filter(([,v])=>v).map(([k,v])=>k+' '+v).join(', ')+(j.incomplete?', INCOMPLETE '+j.incomplete:''):((r.stdout||'')+(r.stderr||'')).trim().split('\n').pop().slice(0,100)} | ${Math.round((Date.now()-t)/1000)} s | ${ok?'PASS':'FAIL'} |`);
  process.stderr.write(rows[rows.length-1]+'\n');
  fs.rmSync(d,{recursive:true,force:true});fs.rmSync(o,{recursive:true,force:true});if(tool)fs.rmSync(tool,{recursive:true,force:true});}
 // tool integrity: tampered records/oracle stop before any browser; --record never writes over an existing file
 {const run=(t,a)=>{const q=Date.now(),r=spawnSync(process.execPath,[path.join(t,'scripts/check-ui-matrix-browser.cjs'),`--root=${ROOT}`,...a],{encoding:'utf8',timeout:60000});return {r,ms:Date.now()-q,last:((r.stdout||'')+(r.stderr||'')).trim().split('\n').pop()};};
  for(const [name,mut,a,exp,re] of [
   ['T1 P0 UI_HIST record edited (one measurement)',t=>{const f=path.join(t,'docs/ui-2.0/ui-matrix-hist.json');fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace('"scrollY": 77','"scrollY": 177'));},[],1,/ui-matrix-hist\.json SHA-256/],
   ['T1b P1 UI_HIST record edited',t=>{const f=path.join(t,'docs/ui-2.0/ui-matrix-hist-p1.json');fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace('"scrollY": 77','"scrollY": 177'));},[],1,/ui-matrix-hist-p1\.json SHA-256/],
   ['T2 oracle changed by one byte',t=>fs.appendFileSync(path.join(t,'tools/ui-2.0/label-pixel-oracle.cjs'),'\n'),[],1,/label-pixel-oracle\.cjs SHA-256/],
   ['T3 --record over an existing file',null,['--record=EXISTING'],2,/refusing to write over an existing file/],
   ['T4 replacements file not JSON',t=>fs.writeFileSync(path.join(t,'docs/ui-2.0/ui-replacements.json'),'{'),[],1,/ui-replacements\.json is not JSON/],
   ['T5 well-formed replacement with a fabricated decision link (Inspector R6)',t=>regWith(t,[{from:'#end',to:'#libBtn',issue53Item:'UI-02',status:'DESIGN APPROVED',decision:'https://github.com/fpserg/gifted-the-game/issues/53#issuecomment-1',pr:'#999'}]),[],1,/registry is closed in P1/],
   ['T6 malformed replacement entry',t=>regWith(t,[{from:'#end'}]),[],1,/registry is closed in P1/],
   ['T7 extra field in the replacement registry',t=>{const f=path.join(t,'docs/ui-2.0/ui-replacements.json');const j=JSON.parse(fs.readFileSync(f,'utf8'));j.approvedBy='PO';fs.writeFileSync(f,JSON.stringify(j));},[],1,/must be exactly/],
   ['T9 duplicated key hides an entry (G6)',t=>{const f=path.join(t,'docs/ui-2.0/ui-replacements.json');fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace('"replacements": []','"replacements": [{"from":"#end","to":"#libBtn"}],\n "replacements": []'));},[],1,/duplicated key\(s\): replacements/],
   ['T8 replacement registry missing',t=>fs.rmSync(path.join(t,'docs/ui-2.0/ui-replacements.json')),[],1,/missing docs\/ui-2\.0\/ui-replacements\.json/]]){
   if(!want(name.split(' ')[0]))continue;
   const t=toolCopy(mut);const args=a.map(x=>x==='--record=EXISTING'?`--record=${path.join(t,'docs/ui-2.0/ui-matrix-hist-p1.json')}`:x);
   const {r,ms,last}=run(t,args);const ok=r.status===exp&&re.test(last)&&ms<5000;if(!ok)fail++;
   rows.push(`| ${name} | exit ${exp} before any browser | ${r.status} | ${last.slice(0,70)} | ${ms} ms | ${ok?'PASS':'FAIL'} |`);fs.rmSync(t,{recursive:true,force:true});}}
 // CLI of the selection itself (MINOR-E): rejected arguments exit 2 before anything runs; a valid selection exits 3
 if(want('CLI')){
  for(const [name,args,exp,re] of [
   ['empty list',['--only-controls='],2,/empty/],['empty item',['--only-controls=,T3'],2,/empty item/],['trailing empty item',['--only-controls=T3,'],2,/empty item/],
   ['repeated id',['--only-controls=T3,T3'],2,/repeats: T3/],['unknown id',['--only-controls=Q9'],2,/unknown control id\(s\): Q9/],['prefix is not an id',['--only-controls=N9x'],2,/unknown control id/],
   ['flag without value',['--only-controls'],2,/needs =/],['flag given twice',['--only-controls=T3','--only-controls=T4'],2,/more than once/],
   ['selection without --controls',null,2,/only with --controls/],
   ['valid selection T3',['--only-controls=T3'],3,/^DIAGNOSTIC ONLY: 1 selected control\(s\) as expected/]]){
   const q=Date.now(),r=args?self(['--controls',...args],{},120000):spawnSync(process.execPath,[__filename,'--only-controls=T3'],{encoding:'utf8',timeout:60000});
   const out=((r.stdout||'')+(r.stderr||'')).trim(),last=out.split('\n').pop();
   const ok=r.status===exp&&re.test(last)&&!/^PASS:/m.test(out)&&!/TypeError|\n\s+at /.test(out);if(!ok)fail++;
   rows.push(`| CLI ${name} | exit ${exp} | ${r.status} | ${last.slice(0,80)} | ${Date.now()-q} ms | ${ok?'PASS':'FAIL'} |`);}}
 if(want('R')){const o1=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-r1-')),o2=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-r2-'));
  self([`--out=${o1}`,'--no-oracle']);self([`--out=${o2}`,'--no-oracle']);const a=report(o1),b=report(o2);
  const n=a?Object.keys(a.rows).length:0,ok=!!a&&!!b&&JSON.stringify(a.rows)===JSON.stringify(b.rows)&&n===182;if(!ok)fail++;
  rows.push(`| R reproducibility | two runs: identical measurements in all 182 rows | — | ${a&&b?Object.keys(a.rows).filter(k=>JSON.stringify(a.rows[k])===JSON.stringify(b.rows[k])).length+'/'+n+' identical':'—'} | — | ${ok?'PASS':'FAIL'} |`);
  fs.rmSync(o1,{recursive:true,force:true});fs.rmSync(o2,{recursive:true,force:true});}
 console.log('| Control | Expected | Exit | Classification | Time | Result |\n|---|---|---|---|---|---|');for(const r of rows)console.log(r);
 if(fail){console.error(`FAIL: ${fail} control(s) not as expected${sel?' (partial selection)':''}`);process.exit(1);}
 if(sel){console.log(`DIAGNOSTIC ONLY: ${sel.length} selected control(s) as expected (${sel.join(', ')}) — a partial run is not a pass of the controls`);process.exit(3);}
 console.log(`PASS: measurement controls ${C.length}/${C.length}, tool integrity ${TI.length}/${TI.length}, selection CLI 10/10, reproducibility 182/182`);process.exit(0);
}
// NIT-1: every child of a launch control runs with TMPDIR inside this control's own directory, so its browser
// profile path carries that directory; leftovers are looked for, and killed, ONLY among processes naming it.
async function launchControls(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-launch-'));
 const wrap=(n,body)=>{const f=path.join(dir,n);fs.writeFileSync(f,'#!/bin/sh\n'+body+'\n');fs.chmodSync(f,0o755);return f;};
 const own=()=>spawnSync('pgrep',['-af','--',dir],{encoding:'utf8'}).stdout.trim().split('\n').filter(l=>l&&!/pgrep/.test(l)&&!l.includes(process.pid+' '));
 const C=[
  ['N7 missing browser binary',path.join(dir,'no-such-chrome'),[],20000,2],
  ['N8 wrapper whose target is missing (exit 127)',wrap('chromium-wrapper','exec /usr/lib/chromium/no-such-chromium "$@"'),[],20000,2],
  ['N8b wrapper that prints an error and exits 1',wrap('exit1','echo broken >&2; exit 1'),[],20000,2],
  ['N9 process without DevTools (never answers)',wrap('silent','while :; do sleep 1; done'),[],30000,2],
  ['N9b process that closes the DevTools pipe and keeps running',wrap('closer','exec 3>&- 4>&-; while :; do sleep 1; done'),[],30000,2],
  ['N10 run bound exceeded (working Chrome)',null,['--bound=4000'],20000,2],
  ['N12 browser frozen mid-run (SIGSTOP)',null,[],60000,2,'stop'],
  ['N13 renderer processes killed mid-run',null,['--page-timeout=15000'],300000,1,'renderers'],
 ];
 let fail=0;const rows=[];
 for(const [name,bin,extra,limit,exp,act] of C){const t=Date.now();const tmp=fs.mkdtempSync(path.join(dir,'run-'));
  const child=spawn(process.execPath,[__filename,'--no-oracle',`--out=${tmp}/out`,...extra],{env:{...process.env,TMPDIR:tmp,...(bin?{CHROME_BIN:bin}:{})},stdio:['ignore','pipe','pipe']});
  let out='',err='';child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>err+=d);
  const ended=new Promise(r=>child.on('exit',c=>r(c)));
  if(act){const q=Date.now();let browser=null;
   while(Date.now()-q<20000&&!browser){await sleep(300);const l=own().find(x=>/--remote-debugging-pipe/.test(x)&&!/--type=/.test(x));if(l)browser=+l.split(' ')[0];}
   await sleep(2500);
   if(browser&&act==='stop')try{process.kill(browser,'SIGSTOP');}catch{}
   // renderers live per scenario (about 1.5 s each): keep killing this run's renderers for 4 s so that at least one
   // scenario certainly loses its page mid-measurement (deterministic, not a single lucky moment)
   if(browser&&act==='renderers')for(let i=0;i<20;i++){for(const l of own().filter(x=>/--type=renderer/.test(x)))try{process.kill(+l.split(' ')[0],'SIGKILL');}catch{}await sleep(200);}}
  const code=await Promise.race([ended,sleep(limit+15000).then(()=>{try{child.kill('SIGKILL');}catch{}return 'killed';})]);
  const ms=Date.now()-t;await sleep(500);
  const left=own();const last=(out+err).trim().split('\n').pop()||'';
  const verdictOk=exp===2?/^NOT RUN/.test(last):/INCOMPLETE/.test(last);
  const ok=code===exp&&verdictOk&&ms<limit&&!left.length&&!/EPIPE|Error: write|\n\s+at /.test(err);if(!ok)fail++;
  rows.push(`| ${name} | ${exp===2?'NOT RUN, exit 2':'FAIL INCOMPLETE, exit 1'}, < ${limit/1000} s, no own leftovers | ${code} | ${ms} ms | ${left.length?left.join('; ').slice(0,80):'none'} | ${last.slice(0,100)} | ${ok?'PASS':'FAIL'} |`);
  for(const l of left){const pid=+l.split(' ')[0];try{process.kill(pid,'SIGCONT');process.kill(pid,'SIGKILL');}catch{}}}
 fs.rmSync(dir,{recursive:true,force:true});
 console.log('| Control | Expected | Exit | Time | Own leftover processes | Last line | Result |\n|---|---|---|---|---|---|---|');for(const r of rows)console.log(r);
 console.log(fail?`FAIL: ${fail} launch control(s) not as expected`:`PASS: launch controls ${C.length}/${C.length} — bounded, own processes only, no leftovers`);process.exit(fail?1:0);
}

// ---------- main ----------
(async()=>{
 const oracleSha=fs.existsSync(ORACLE)?sha(fs.readFileSync(ORACLE)):null;
 if(oracleSha!==ORACLE_SHA){console.error(`FAIL: ${path.relative(process.cwd(),ORACLE)} SHA-256 ${oracleSha} is not the pinned ${ORACLE_SHA} (${ORACLE_FROM})`);process.exit(1);}
 if(!flag('controls')&&process.argv.some(x=>x.startsWith('--only-controls'))){console.error('usage: --only-controls only with --controls');process.exit(2);}
 if(flag('controls'))return controls();
 if(flag('launch-controls'))return launchControls();
 const record=arg('record',null);let H=null,L=null;
 if(record&&fs.existsSync(path.resolve(record))){console.error('refusing to write over an existing file: '+record);process.exit(2);}
 if(!record){H=loadHist();if(H.errors.length){console.error('FAIL: '+H.errors.join('; '));process.exit(1);}
  L=loadReplacements();if(L.errors.length){console.error('FAIL: '+L.errors.join('; '));process.exit(1);}}
 const OUT=path.resolve(arg('out',fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-'))));fs.mkdirSync(OUT,{recursive:true});
 const runDir=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-run-'));process.once('exit',()=>{try{fs.rmSync(runDir,{recursive:true,force:true});}catch{}});
 const t0=Date.now();let run;
 try{run=await measureAll(ROOT,BOUND,runDir);}
 catch(e){if(e instanceof NotRun){console.log('NOT RUN: '+e.message);process.exit(2);}console.error('FAIL: '+(e&&e.message||e));process.exit(1);}
 if(record){
  if(run.tool.length){for(const t of run.tool)console.error('  ✗ '+t);console.error('FAIL: incomplete run, nothing recorded');process.exit(1);}
  // the P0 rows of a new record must reproduce the frozen P0 record exactly
  const p0=JSON.parse(fs.readFileSync(HIST,'utf8'));const diff=Object.keys(p0.rows).filter(k=>JSON.stringify(run.rows[k])!==JSON.stringify(p0.rows[k]));
  if(sha(fs.readFileSync(HIST))!==HIST_SHA||diff.length){console.error('FAIL: the P0 rows do not reproduce the frozen P0 record: '+diff.slice(0,5).join(', '));process.exit(1);}
  const rec={kind:'gifted-ui-matrix-hist',issue:'#91',uiHist:UI_HIST,browser:run.ver,files:filesOf(ROOT),viewports:VIEWPORTS,langs:LANGS,inventory:INVENTORY,
   rng:'seeded Math.random per scenario (sha256 of language and viewport), harness only',p0:{file:'docs/ui-2.0/ui-matrix-hist.json',sha256:HIST_SHA},rows:run.rows};
  fs.writeFileSync(path.resolve(record),JSON.stringify(rec,null,1)+'\n');console.log(`recorded ${Object.keys(run.rows).length} rows of ${ROOT} (${run.ver}) to ${record}; the ${Object.keys(p0.rows).length} P0 rows equal the P0 record`);process.exit(0);}
 const cls=classify(run.rows,H.hist);let oracle=null;
 if(!flag('no-oracle')){oracle=oracleRun(ROOT,path.join(OUT,'oracle'),Math.max(30000,BOUND-(Date.now()-t0)));
  if(!oracle.error){for(const id of oracle.mismatches)cls.push({k:`ru 390x844 M-CAPTION ${id}`,status:EVIDENCE_MISMATCHES.split(',').includes(id)?'HISTORICAL':'NEW'});
   for(const id of EVIDENCE_MISMATCHES.split(','))if(!oracle.mismatches.includes(id))cls.push({k:`ru 390x844 M-CAPTION ${id}`,status:'IMPROVED'});}}
 const ST=['PASS','IMPROVED','HISTORICAL','WORSE','NEW','MISSING','UNEXPECTED'];
 const counts=Object.fromEntries(ST.map(s=>[s,0]));for(const c of cls)counts[c.status]++;
 const byCheck={};for(const c of cls){const id=c.k.split(' ')[2];byCheck[id]=byCheck[id]||Object.fromEntries(ST.map(s=>[s,0]));byCheck[id][c.status]++;}
 const measured=cls.filter(c=>c.h),identical=measured.filter(c=>c.same).length;
 console.log(`${run.ver}; root ${ROOT}; ${Math.round((Date.now()-t0)/1000)} s; RNG seeded per scenario; compared with UI_HIST ${UI_HIST.slice(0,7)} (P0 + P1 records, SHA-256 verified); replacement registry closed and empty`);
 console.log('| Где | Проверка | Экран | Статус | Измерение | UI_HIST |\n|---|---|---|---|---|---|');
 for(const c of cls){const [lang,vp,id,scr]=c.k.split(' ');console.log(`| ${lang} ${vp} | ${id} | ${scr} | ${c.status}${c.gone?' (gone: '+c.gone.join(', ')+')':''} | ${id==='M-CAPTION'?'rule ≠ pixels':brief(id,c.m)} | ${c.h?(c.same?'identical':brief(id,c.h)):''} |`);}
 console.log('| all | M-SAFEAREA | — | NOT RUN | env(safe-area-inset-*) cannot be emulated in headless Chrome (physical iPhone: PO) | |');
 if(oracle)console.log(oracle.error?`caption pixel oracle: ERROR ${oracle.error}`:`caption pixel oracle (${ORACLE_FROM}, SHA-256 verified): ${oracle.agree}/${oracle.total} agree; mismatch set ${oracle.mismatches.join(',')===EVIDENCE_MISMATCHES?'identical to':'DIFFERENT from'} the evidence of 8c5e0da`);
 const incomplete=run.tool.length+counts.MISSING+counts.UNEXPECTED+(oracle&&oracle.error?1:0);
 fs.writeFileSync(path.join(OUT,'ui-matrix.json'),JSON.stringify({browser:run.ver,root:ROOT,files:filesOf(ROOT),counts,byCheck,identical,total:measured.length,incomplete,tool:run.tool,oracle,rows:run.rows,classified:cls},null,1));
 console.log(`PASS ${counts.PASS}; IMPROVED ${counts.IMPROVED}; HISTORICAL ${counts.HISTORICAL}; WORSE ${counts.WORSE}; NEW ${counts.NEW}; NOT RUN 1; identical to UI_HIST ${identical}/${measured.length}; report ${path.join(OUT,'ui-matrix.json')}`);
 if(incomplete){for(const t of run.tool)console.error('  ✗ '+t);for(const c of cls.filter(c=>c.status==='MISSING'||c.status==='UNEXPECTED'))console.error(`  ✗ ${c.status} ${c.k}`);if(oracle&&oracle.error)console.error('  ✗ oracle '+oracle.error);
  console.error(`FAIL: INCOMPLETE — ${incomplete} measurement(s) missing or failed`);process.exit(1);}
 if(counts.NEW||counts.WORSE){console.error(`FAIL: ${counts.NEW} NEW and ${counts.WORSE} WORSE defect(s) against UI_HIST`);process.exit(1);}
 if(flag('strict')&&counts.HISTORICAL){console.error('FAIL (--strict): historical defects present');process.exit(1);}
 console.log(`COMPLETE: no new or worse defect against UI_HIST; ${counts.HISTORICAL} historical defect(s) listed above, none counted as PASS`);process.exit(0);
})().catch(e=>{console.error('FAIL: '+(e&&e.message||e));process.exit(1);});
