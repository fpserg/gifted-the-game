#!/usr/bin/env node
// UI 2.0 P0 (#89): UI-C level 2 — the UI in real headless Chrome, RU and EN, over the size and orientation matrix of
// UI-00 §6.3, classified against the FROZEN measurements of UI_HIST, plus the independent caption pixel oracle.
// Read-only for the repository; not in CI.
//
// Viewports (emulated phone screens): 390×844, 375×667, 360×740, 320×568, 430×932 portrait; 844×390, 667×375 landscape.
// Every scenario runs with a seeded Math.random (harness only, injected before any page script; seed from language
// and viewport) and is measured after fonts and images have loaded, so measurements are reproducible run to run.
// Measurements, per language × viewport (all numbers are kept, not only the verdict):
//   M-OVERFLOW  (splash, library, match) nothing reaches past the EMULATED SCREEN width w — not innerWidth: Chrome's
//               mobile emulation widens the layout viewport to fit wide content, so `innerWidth > w` is itself the
//               defect; every visible element is checked against [0,w], also when an ancestor with overflow:hidden
//               clips it (content lost), except inside a horizontally scrollable container that is itself on screen.
//               Metrics: layout widening px, number of elements past the edge, worst px past the edge.
//   M-NOSCROLL  (match) the document is not taller than the layout viewport (px).
//   M-HIT       (match) every visible control (#end, #menuBtn, hand cards, lanes): ≥ 44×44 CSS px, entirely inside the
//               emulated screen, and the element hit at its centre is the control (per control: size, inside, hit).
//   M-LIBHEAD   (library) header inside the screen and the close button is the element hit at its centre (y, bottom).
//   M-TEXT      (match) visible on-screen text ≥ 13 px: number of smaller text nodes, smallest size, Σ(13 − size).
//   M-SAFEAREA  env(safe-area-inset-*) cannot be emulated in headless Chrome: NOT RUN.
// Classification against docs/ui-2.0/ui-matrix-hist.json (measured by this tool, --record, on a tree of UI_HIST
// 81e3413; SHA-256 pinned below, provenance checked), row by row:
//   PASS        passes                       IMPROVED  passes now, failed on UI_HIST
//   HISTORICAL  fails as on UI_HIST and is not worse by any metric
//   WORSE       fails as on UI_HIST but is worse by at least one metric      → exit 1
//   NEW         fails, passed on UI_HIST                                    → exit 1
// A run that did not measure every row of UI_HIST (tool error, missing scenario, oracle error) is INCOMPLETE → exit 1.
// Exit: 0 complete, no NEW/WORSE (historical defects listed, never counted as PASS); 1 NEW/WORSE/INCOMPLETE/tool
// failure (any defect with --strict); 2 NOT RUN — no working Chrome: missing binary, a wrapper that exits, a process
// that never answers or closes its DevTools pipe, the run bound exceeded; always bounded, browser process group killed.
// Caption visibility: the pixel oracle tools/ui-2.0/label-pixel-oracle.cjs is a verbatim copy of evidence commit
// 8c5e0da9731441cb08154d862788b5deb897caba:tools/matrix.cjs; its SHA-256 is verified before anything runs. The
// rule-vs-pixel mismatches recorded in that evidence are HISTORICAL (HD-CAPTION-RULE); any other mismatch is NEW.
// Usage:
//   node scripts/check-ui-matrix-browser.cjs [--root=<dir>] [--out=<dir>] [--strict] [--no-oracle] [--bound=<ms>]
//   node scripts/check-ui-matrix-browser.cjs --record=<new file> --root=<UI_HIST tree>  (never over an existing file)
//   node scripts/check-ui-matrix-browser.cjs --controls         positive/negative controls of the measurements
//   node scripts/check-ui-matrix-browser.cjs --launch-controls  broken-browser controls (bounded NOT RUN, no orphans)
'use strict';
const {spawn,spawnSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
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
const VIEWPORTS=[[390,844],[375,667],[360,740],[320,568],[430,932],[844,390],[667,375]];
const LANGS=['ru','en'];
const BOUND=Number(arg('bound','240000'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const seedOf=(lang,w,h)=>parseInt(sha(`gifted-ui-matrix:${lang}:${w}x${h}`).slice(0,8),16)>>>0;

// ---------- browser (bounded, own process group, every failure → NOT RUN) ----------
class NotRun extends Error{}
function launch(ud){
 return new Promise(resolve=>{
  let settled=false,child;const done=v=>{if(!settled){settled=true;resolve(v);}};
  try{child=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
   `--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe'],detached:true});}
  catch(e){return done({error:'cannot start the browser: '+e.message,kill(){}});}
  const kill=()=>{try{process.kill(-child.pid,'SIGKILL');}catch{}try{child.kill('SIGKILL');}catch{}};
  const state={exited:null,pipeError:null};let stderr='';
  child.stdio[2].on('data',d=>{if(stderr.length<4000)stderr+=d;});child.stdio[2].on('error',()=>{});
  child.on('error',e=>{state.exited='could not start ('+(e.code||e.message)+')';done({error:'cannot start the browser: '+(e.code||e.message),kill});});
  // CDP over the pipe: a write into a closed pipe, a closed pipe or a browser exit reject every pending call
  let id=0,buf='';const pending=new Map();
  const failAll=why=>{for(const [,p] of pending)p.rej(new NotRun(why));pending.clear();};
  child.on('exit',(code,sig)=>{state.exited=`exited with ${code===null?sig:'code '+code}`;failAll('the browser '+state.exited+(stderr.trim()?': '+stderr.trim().split('\n').pop().slice(0,120):''));});
  for(const s of [child.stdio[3],child.stdio[4]])s.on('error',e=>{state.pipeError=e.code||e.message;failAll('the browser DevTools pipe: '+state.pipeError);});
  child.stdio[4].on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){let m;try{m=JSON.parse(buf.slice(0,i));}catch{m={};}buf=buf.slice(i+1);
   if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}}});
  child.stdio[4].on('close',()=>{state.pipeError=state.pipeError||'closed';failAll('the browser closed its DevTools pipe'+(state.exited?' ('+state.exited+')':''));});
  const send=(method,params={},sessionId,ms=30000)=>new Promise((res,rej)=>{
   if(state.exited||state.pipeError)return rej(new NotRun('the browser is not usable: '+(state.exited||'DevTools pipe '+state.pipeError)));
   const i=++id;const t=setTimeout(()=>{pending.delete(i);rej(new NotRun(`the browser did not answer ${method} within ${ms} ms`));},ms);
   pending.set(i,{res:v=>{clearTimeout(t);res(v);},rej:e=>{clearTimeout(t);rej(e);}});
   try{child.stdio[3].write(JSON.stringify({id:i,method,params,...(sessionId?{sessionId}:{})})+'\0',e=>{if(e&&pending.has(i)){pending.delete(i);clearTimeout(t);rej(new NotRun('the browser DevTools pipe: '+(e.code||e.message)));}});}
   catch(e){pending.delete(i);clearTimeout(t);rej(new NotRun('the browser DevTools pipe: '+(e.code||e.message)));}});
  setImmediate(()=>done({child,send,kill,state}));
 });
}

// ---------- measurements in the page ----------
const READY=String.raw`(async()=>{try{await document.fonts.ready;}catch{}
 await Promise.all([...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;setTimeout(r,3000);})));
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return true;})()`;
const MEASURE=([W,H])=>String.raw`(()=>{
 const W=${W},H=${H},de=document.scrollingElement||document.documentElement;
 const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\s+/)[0]:''));
 const shown=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0;};
 const vis=e=>{if(!e||!e.isConnected)return false;for(let a=e;a&&a!==document.documentElement;a=a.parentElement)if(!shown(a))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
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
 for(const sel of ['#end','#menuBtn','#hand .hc','#board .lane'])[...document.querySelectorAll(sel)].forEach((e,i)=>{if(!vis(e))return;const r=e.getBoundingClientRect();
  const inside=r.left>=-0.5&&r.top>=-0.5&&r.right<=W+0.5&&r.bottom<=H+0.5,cx=r.left+r.width/2,cy=r.top+r.height/2;
  const top=cx>=0&&cy>=0&&cx<=W&&cy<=H?document.elementFromPoint(cx,cy):null,hitOk=!!top&&(top===e||e.contains(top));
  hit.push({c:sel+(sel==='#end'||sel==='#menuBtn'?'':'['+i+']'),w:Math.round(r.width),h:Math.round(r.height),inside,hit:hitOk,ok:r.width>=44&&r.height>=44&&inside&&hitOk});});
 const sizes=[];const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=walk.nextNode())){if(!n.textContent.trim())continue;const e=n.parentElement;if(!vis(e))continue;const r=e.getBoundingClientRect();
  if(r.bottom<=0||r.top>=H||r.right<=0||r.left>=W)continue;const f=parseFloat(getComputedStyle(e).fontSize);if(f<13)sizes.push(f);}
 const text={count:sizes.length,min:sizes.length?Math.min(...sizes):null,deficit:Math.round(sizes.reduce((a,f)=>a+13-f,0)*10)/10,
  hist:Object.entries(sizes.reduce((m,f)=>(m[f]=(m[f]||0)+1,m),{})).sort((a,b)=>a[0]-b[0]).map(([f,c])=>f+'px×'+c).join(' ')};
 return {innerWidth,innerHeight,overflow,scrollY,hit,text};})()`;
const LIBHEAD=([W,H])=>String.raw`(()=>{const W=${W},H=${H},h=document.querySelector('.lhead'),x=document.getElementById('libx');if(!h||!x)return {missing:true};
 const r=h.getBoundingClientRect(),c=x.getBoundingClientRect(),cx=c.left+c.width/2,cy=c.top+c.height/2;
 const top=cx>=0&&cy>=0&&cx<=W&&cy<=H?document.elementFromPoint(cx,cy):null;
 return {y:Math.round(r.top),bottom:Math.round(r.bottom),inside:r.top>=-0.5&&r.bottom<=H+0.5&&r.left>=-0.5&&r.right<=W+0.5,closeHit:!!top&&(top===x||x.contains(top))};})()`;

// ---------- one full run → rows of measurements ----------
async function measureAll(root,bound){
 const server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}
  const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json','.svg':'image/svg+xml'};
  res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/index.html`;
 const ud=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-chrome-'));
 const B=await launch(ud);
 let killer;const bounded=new Promise((_,rej)=>{killer=setTimeout(()=>rej(new NotRun('browser run exceeded '+bound+' ms')),bound);});
 const stop=()=>{try{B.kill();}catch{}try{server.close();}catch{}try{fs.rmSync(ud,{recursive:true,force:true});}catch{}};
 process.once('exit',stop);
 try{
  if(B.error)throw new NotRun(B.error);
  const work=(async()=>{
   const ver=(await B.send('Browser.getVersion',{},undefined,15000)).product;
   const rows={},tool=[];
   for(const lang of LANGS)for(const [w,h] of VIEWPORTS){const key=`${lang} ${w}x${h}`;
    try{
     const {targetId}=await B.send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await B.send('Target.attachToTarget',{targetId,flatten:true});
     await B.send('Page.enable',{},s);await B.send('Runtime.enable',{},s);
     await B.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:true},s);
     await B.send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',acceptLanguage:lang==='en'?'en-US,en':'ru-RU,ru'},s);
     await B.send('Emulation.setLocaleOverride',{locale:lang==='en'?'en-US':'ru-RU'},s).catch(()=>{});
     // harness-only determinism: the same seeded Math.random in every document of this scenario
     await B.send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{let x=${seedOf(lang,w,h)};Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);})();`},s);
     const ev=async e=>{const r=await B.send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text||'').split('\n')[0]);return r.result.value;};
     const loaded=async()=>{for(let i=0;i<150&&!(await ev("!!document.getElementById('splashPlay')").catch(()=>false));i++)await sleep(100);await ev(READY);};
     await B.send('Page.navigate',{url:base},s);await loaded();
     await ev(`(()=>{try{localStorage.setItem('gifted-lang',${JSON.stringify(lang)})}catch{}})()`);await B.send('Page.reload',{},s);await sleep(200);await loaded();
     const langNow=await ev('typeof LANG==="string"?LANG:null');if(langNow!==lang)throw Error('language '+langNow+' instead of '+lang);
     const sp=await ev(MEASURE([w,h]));
     await ev("library('loc','pick')");await ev(READY);const lib=await ev(LIBHEAD([w,h])),lm=await ev(MEASURE([w,h]));
     await ev("closeOv();pickedHero='eng';heroPick();startMatch(false);render()");await ev(READY);const m=await ev(MEASURE([w,h]));
     rows[`${key} M-OVERFLOW splash`]={ok:sp.overflow.ok,m:{...sp.overflow,innerWidth:sp.innerWidth}};
     rows[`${key} M-LIBHEAD library`]={ok:!lib.missing&&lib.inside&&lib.closeHit,m:lib};
     rows[`${key} M-OVERFLOW library`]={ok:lm.overflow.ok,m:{...lm.overflow,innerWidth:lm.innerWidth}};
     rows[`${key} M-OVERFLOW match`]={ok:m.overflow.ok,m:{...m.overflow,innerWidth:m.innerWidth}};
     rows[`${key} M-NOSCROLL match`]={ok:m.scrollY===0,m:{scrollY:m.scrollY}};
     rows[`${key} M-HIT match`]={ok:m.hit.length>0&&m.hit.every(c=>c.ok),m:{controls:m.hit}};
     rows[`${key} M-TEXT match`]={ok:m.text.count===0,m:m.text};
     await B.send('Target.closeTarget',{targetId});
    }catch(e){if(e instanceof NotRun)throw e;tool.push(key+': '+e.message);}
   }
   return {ver,rows,tool};})();
  work.catch(()=>{});
  return await Promise.race([work,bounded]);
 }finally{clearTimeout(killer);if(B.send&&!B.state.exited)await Promise.race([B.send('Browser.close',{},undefined,2000).catch(()=>{}),sleep(500)]);stop();}
}

// ---------- classification against UI_HIST ----------
const worseBy={
 'M-OVERFLOW':(a,b)=>a.widen>b.widen||a.past>b.past||a.worst>b.worst+1,
 'M-NOSCROLL':(a,b)=>a.scrollY>b.scrollY+1,
 'M-LIBHEAD':(a,b)=>!!a.missing||(b.closeHit&&!a.closeHit)||(b.inside&&!a.inside)||a.y<b.y-1,
 'M-TEXT':(a,b)=>a.count>b.count||(a.min!==null&&(b.min===null||a.min<b.min))||a.deficit>b.deficit+0.05,
 'M-HIT':(a,b)=>{const old=new Map(b.controls.map(c=>[c.c,c]));
  return a.controls.some(c=>{const o=old.get(c.c);if(!o||o.ok)return !c.ok;return Math.min(c.w,c.h)<Math.min(o.w,o.h)-0.5||(o.inside&&!c.inside)||(o.hit&&!c.hit);});},
};
function classify(rows,hist){
 const out=[];
 for(const [k,h] of Object.entries(hist.rows)){const r=rows[k],id=k.split(' ')[2];
  if(!r){out.push({k,status:'MISSING'});continue;}
  const st=r.ok?(h.ok?'PASS':'IMPROVED'):h.ok?'NEW':worseBy[id](r.m,h.m)?'WORSE':'HISTORICAL';
  out.push({k,status:st,same:JSON.stringify(r.m)===JSON.stringify(h.m),m:r.m,h:h.m});}
 for(const k of Object.keys(rows))if(!hist.rows[k])out.push({k,status:'UNEXPECTED',m:rows[k].m});
 return out;
}
const brief=(id,m)=>{if(!m)return '';switch(id){
 case 'M-OVERFLOW':return `widen ${m.widen}px, ${m.past} past the edge${m.past?' (worst '+m.worst+'px: '+m.ex.slice(0,2).join(', ')+')':''}`;
 case 'M-NOSCROLL':return `taller by ${m.scrollY}px`;
 case 'M-LIBHEAD':return m.missing?'header missing':`header y=${m.y}..${m.bottom}, close hit ${m.closeHit}`;
 case 'M-HIT':{const bad=m.controls.filter(c=>!c.ok);return bad.length?`${bad.length}/${m.controls.length}: `+bad.slice(0,3).map(c=>`${c.c} ${c.w}×${c.h}${c.inside?'':' off-screen'}${c.hit?'':' not hit'}`).join('; '):`${m.controls.length} controls ok`;}
 case 'M-TEXT':return m.count?`${m.count} nodes < 13 px, min ${m.min}px, deficit ${m.deficit} (${m.hist})`:'no text < 13 px';
 default:return '';}};
function oracleRun(root,out,timeout){
 const r=spawnSync(process.execPath,[ORACLE,`--root=${root}`,`--out=${out}`],{encoding:'utf8',timeout,env:{...process.env,HTTPS_PROXY:'',HTTP_PROXY:'',https_proxy:'',http_proxy:''}});
 const line=(r.stdout||'').trim().split('\n').pop()||'';const mm=/(\d+)\/(\d+) cases agree; mismatches: (.*)$/.exec(line);
 return mm?{agree:+mm[1],total:+mm[2],mismatches:mm[3]==='none'?[]:mm[3].split(', ')}:{error:(r.error?r.error.message:'exit '+r.status)+' '+((r.stderr||'').trim().split('\n').pop()||'').slice(0,160)};}
const filesOf=root=>Object.fromEntries(['index.html','styles.css','game.js','tutorial.js','locales/en.js'].map(f=>[f,fs.existsSync(path.join(root,f))?sha(fs.readFileSync(path.join(root,f))):null]));

// ---------- controls ----------
// A UI copy of ROOT: index.html, styles.css, game.js, tutorial.js, manifest.json, locales are copied (mutable);
// everything else (assets…) is a symlink. The repository is never modified.
function uiCopy(css,mut){const d=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-ctl-'));
 for(const e of fs.readdirSync(ROOT)){if(e==='.git')continue;const s=path.join(ROOT,e),t=path.join(d,e);
  if(['index.html','styles.css','game.js','tutorial.js','manifest.json'].includes(e))fs.copyFileSync(s,t);else if(e==='locales')fs.cpSync(s,t,{recursive:true});else fs.symlinkSync(s,t);}
 if(css)fs.appendFileSync(path.join(d,'styles.css'),'\n/* control */\n'+css+'\n');if(mut)mut(d);return d;}
const once=(f,a,b)=>{const s=fs.readFileSync(f,'utf8'),n=s.split(a).length-1;if(n!==1)throw Error(`anchor found ${n} times`);fs.writeFileSync(f,s.replace(a,b));};
const self=(args,env={},timeout=400000)=>spawnSync(process.execPath,[__filename,...args],{encoding:'utf8',maxBuffer:1<<26,timeout,env:{...process.env,...env}});
const report=o=>{try{return JSON.parse(fs.readFileSync(path.join(o,'ui-matrix.json'),'utf8'));}catch{return null;}};
const hc=(j,id,...st)=>st.reduce((a,s)=>a+((j.byCheck[id]||{})[s]||0),0);
function controls(){
 const C=[
  ['P0 unchanged UI','',null,0,j=>!j.counts.NEW&&!j.counts.WORSE&&j.identical===j.total,'measurements identical to UI_HIST'],
  ['P1 library header fixed in landscape','@media(max-height:520px){#ov{align-items:flex-start!important}}',null,0,j=>hc(j,'M-LIBHEAD','IMPROVED')===4&&!j.counts.NEW&&!j.counts.WORSE,'M-LIBHEAD IMPROVED ×4'],
  ['P2 menu button 44 px in landscape (no layout shift)','@media(orientation:landscape){#menuBtn{min-width:44px!important;min-height:44px!important}}',null,0,
   j=>!j.counts.NEW&&!j.counts.WORSE&&j.classified.filter(c=>c.k.includes('M-HIT')&&c.status==='HISTORICAL'&&!c.same).length===4,'M-HIT: 4 landscape rows a smaller historical defect, nothing worse'],
  ['P3 hand card names 9 → 11 px','#hand .hc .nm{font-size:11px!important}',null,0,
   j=>!j.counts.NEW&&!j.counts.WORSE&&j.classified.filter(c=>c.k.includes('M-TEXT')&&c.m&&c.h&&c.m.deficit<c.h.deficit).length>=12,'M-TEXT: smaller deficit, nothing worse'],
  ['N1 body min-width 520 px','body{min-width:520px!important}',null,1,j=>hc(j,'M-OVERFLOW','NEW')>=28,'M-OVERFLOW NEW'],
  ['N1b board min-width 640 px','#board{min-width:640px!important}',null,1,j=>hc(j,'M-OVERFLOW','NEW')===10&&j.classified.filter(c=>c.k.includes('M-OVERFLOW match')&&c.status==='NEW').length===10,'M-OVERFLOW NEW in the 10 portrait matches'],
  ['N1c end button pushed past the right edge','#end{position:relative!important;left:100vw!important}',null,1,j=>hc(j,'M-HIT','WORSE')>=12&&hc(j,'M-OVERFLOW','NEW')>=14,'M-HIT WORSE (off-screen), M-OVERFLOW NEW'],
  ['N1d end button covered by another layer','#bottom::after{content:"";position:fixed;inset:0;z-index:2147483647}',null,1,j=>hc(j,'M-HIT','WORSE','NEW')===14,'M-HIT WORSE (not hit)'],
  ['N2 hand card text 12 → 6 px','#hand .hc .nm,#hand .hc *{font-size:6px!important}',null,1,j=>hc(j,'M-TEXT','WORSE')>=12&&!hc(j,'M-TEXT','PASS','IMPROVED'),'M-TEXT WORSE (min 6 px, deficit up)'],
  ['N4 end/menu 44 px in portrait push the hand down','#end,#menuBtn{min-width:44px!important;min-height:44px!important}',null,1,j=>hc(j,'M-NOSCROLL','WORSE','NEW')>=4,'M-NOSCROLL WORSE/NEW (a fix that regresses layout)'],
  ['N3 one viewport throws (incomplete)','',d=>once(path.join(d,'game.js'),'function startMatch(',"function startMatch(){if(innerWidth===320)throw Error('control: startMatch at 320');return startMatch_.apply(this,arguments);}function startMatch_("),1,j=>j.incomplete>0,'INCOMPLETE'],
 ];
 let fail=0;const rows=[];
 for(const [name,css,mut,exp,test,what] of C){const d=uiCopy(css,mut),o=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-ctl-out-'));
  const t=Date.now(),r=self([`--root=${d}`,`--out=${o}`,'--no-oracle']),j=report(o);
  const ok=r.status===exp&&!!j&&test(j);if(!ok)fail++;
  rows.push(`| ${name} | exit ${exp}, ${what} | ${r.status} | ${j?Object.entries(j.counts).filter(([,v])=>v).map(([k,v])=>k+' '+v).join(', ')+(j.incomplete?', INCOMPLETE '+j.incomplete:''):((r.stdout||'')+(r.stderr||'')).trim().split('\n').pop().slice(0,100)} | ${Math.round((Date.now()-t)/1000)} s | ${ok?'PASS':'FAIL'} |`);
  process.stderr.write(rows[rows.length-1]+'\n');
  fs.rmSync(d,{recursive:true,force:true});fs.rmSync(o,{recursive:true,force:true});}
 // tool integrity: a copy of the tool with a tampered UI_HIST record or oracle stops before any browser; --record
 // never writes over an existing file
 {const t=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-tool-'));
  const lay=(hist,orc)=>{for(const [f,src] of [['scripts/check-ui-matrix-browser.cjs',__filename],['docs/ui-2.0/ui-matrix-hist.json',HIST],['tools/ui-2.0/label-pixel-oracle.cjs',ORACLE]]){fs.mkdirSync(path.dirname(path.join(t,f)),{recursive:true});fs.copyFileSync(src,path.join(t,f));}
   if(hist)fs.writeFileSync(path.join(t,'docs/ui-2.0/ui-matrix-hist.json'),hist(fs.readFileSync(HIST,'utf8')));if(orc)fs.appendFileSync(path.join(t,'tools/ui-2.0/label-pixel-oracle.cjs'),'\n');};
  const run=a=>{const q=Date.now(),r=spawnSync(process.execPath,[path.join(t,'scripts/check-ui-matrix-browser.cjs'),`--root=${ROOT}`,...a],{encoding:'utf8',timeout:60000});return {r,ms:Date.now()-q,last:((r.stdout||'')+(r.stderr||'')).trim().split('\n').pop()};};
  for(const [name,h,o,a,exp,re] of [
   ['T1 UI_HIST record edited (one measurement)',x=>x.replace('"scrollY": 77','"scrollY": 177'),false,[],1,/ui-matrix-hist\.json SHA-256/],
   ['T2 oracle changed by one byte',null,true,[],1,/label-pixel-oracle\.cjs SHA-256/],
   ['T3 --record over an existing file',null,false,[`--record=${path.join(t,'docs/ui-2.0/ui-matrix-hist.json')}`],2,/refusing to write over an existing file/]]){
   lay(h,o);const {r,ms,last}=run(a);const ok=r.status===exp&&re.test(last)&&ms<5000;if(!ok)fail++;
   rows.push(`| ${name} | exit ${exp} before any browser | ${r.status} | ${last.slice(0,70)} | ${ms} ms | ${ok?'PASS':'FAIL'} |`);}
  fs.rmSync(t,{recursive:true,force:true});}
 {const o1=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-r1-')),o2=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-r2-'));
  self([`--out=${o1}`,'--no-oracle']);self([`--out=${o2}`,'--no-oracle']);const a=report(o1),b=report(o2);
  const ok=!!a&&!!b&&JSON.stringify(a.rows)===JSON.stringify(b.rows)&&Object.keys(a.rows).length===98;if(!ok)fail++;
  rows.push(`| R reproducibility | two runs: identical measurements in all 98 rows | — | ${a&&b?Object.keys(a.rows).filter(k=>JSON.stringify(a.rows[k])===JSON.stringify(b.rows[k])).length+'/'+Object.keys(a.rows).length+' identical':'—'} | — | ${ok?'PASS':'FAIL'} |`);
  fs.rmSync(o1,{recursive:true,force:true});fs.rmSync(o2,{recursive:true,force:true});}
 console.log('| Control | Expected | Exit | Classification | Time | Result |\n|---|---|---|---|---|---|');for(const r of rows)console.log(r);
 console.log(fail?`FAIL: ${fail} control(s) not as expected`:`PASS: measurement controls ${C.length}/${C.length}, tool integrity 3/3, reproducibility`);process.exit(fail?1:0);
}
async function launchControls(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-launch-'));
 const wrap=(n,body)=>{const f=path.join(dir,n);fs.writeFileSync(f,'#!/bin/sh\n'+body+'\n');fs.chmodSync(f,0o755);return f;};
 const C=[
  ['N7 missing browser binary',path.join(dir,'no-such-chrome'),[],20000],
  ['N8 wrapper whose target is missing (exit 127)',wrap('chromium-wrapper','exec /usr/lib/chromium/no-such-chromium "$@"'),[],20000],
  ['N8b wrapper that prints an error and exits 1',wrap('exit1','echo broken >&2; exit 1'),[],20000],
  ['N9 process without DevTools (never answers)',wrap('silent','exec sleep 600'),[],30000],
  ['N9b process that closes the DevTools pipe and keeps running',wrap('closer','exec 3>&- 4>&-; exec sleep 600'),[],30000],
  ['N10 run bound exceeded (working Chrome)',null,['--bound=4000'],20000],
 ];
 let fail=0;const rows=[];
 for(const [name,bin,extra,limit] of C){const t=Date.now();
  const r=spawnSync(process.execPath,[__filename,'--no-oracle',`--out=${dir}/out`,...extra],{encoding:'utf8',timeout:limit+15000,env:{...process.env,...(bin?{CHROME_BIN:bin}:{})}});
  const ms=Date.now()-t;await sleep(500);
  const left=spawnSync('pgrep',['-af',`${dir}|ui-matrix-chrome-`],{encoding:'utf8'}).stdout.trim().split('\n').filter(l=>l&&!/pgrep/.test(l));
  const last=((r.stdout||'')+(r.stderr||'')).trim().split('\n').pop()||'';
  const ok=r.status===2&&/^NOT RUN/.test(last)&&ms<limit&&!left.length&&!/EPIPE|Error: write|\n\s+at /.test(r.stderr||'');if(!ok)fail++;
  rows.push(`| ${name} | NOT RUN, exit 2, < ${limit/1000} s, no leftovers | ${r.status} | ${ms} ms | ${left.length?left.join('; ').slice(0,80):'none'} | ${last.slice(0,100)} | ${ok?'PASS':'FAIL'} |`);
  for(const l of left){try{process.kill(+l.split(' ')[0],'SIGKILL');}catch{}}}
 fs.rmSync(dir,{recursive:true,force:true});
 console.log('| Control | Expected | Exit | Time | Leftover processes | Last line | Result |\n|---|---|---|---|---|---|---|');for(const r of rows)console.log(r);
 console.log(fail?`FAIL: ${fail} launch control(s) not as expected`:`PASS: launch controls ${C.length}/${C.length} — bounded NOT RUN (exit 2), no leftover processes`);process.exit(fail?1:0);
}

// ---------- main ----------
(async()=>{
 const oracleSha=fs.existsSync(ORACLE)?sha(fs.readFileSync(ORACLE)):null;
 if(oracleSha!==ORACLE_SHA){console.error(`FAIL: ${path.relative(process.cwd(),ORACLE)} SHA-256 ${oracleSha} is not the pinned ${ORACLE_SHA} (${ORACLE_FROM})`);process.exit(1);}
 if(flag('controls'))return controls();
 if(flag('launch-controls'))return launchControls();
 const record=arg('record',null);let hist=null;
 if(!record){
  if(!fs.existsSync(HIST)){console.error('FAIL: no UI_HIST measurements at '+HIST);process.exit(1);}
  const t=fs.readFileSync(HIST);if(sha(t)!==HIST_SHA){console.error(`FAIL: ${path.relative(REPO,HIST)} SHA-256 ${sha(t)} is not the pinned ${HIST_SHA}`);process.exit(1);}
  hist=JSON.parse(t);if(hist.uiHist!==UI_HIST){console.error('FAIL: UI_HIST measurements of another commit');process.exit(1);}
 }else if(fs.existsSync(path.resolve(record))){console.error('refusing to write over an existing file: '+record);process.exit(2);}
 const OUT=path.resolve(arg('out',fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-'))));fs.mkdirSync(OUT,{recursive:true});
 const t0=Date.now();let run;
 try{run=await measureAll(ROOT,BOUND);}
 catch(e){if(e instanceof NotRun){console.log('NOT RUN: '+e.message);process.exit(2);}console.error('FAIL: '+(e&&e.message||e));process.exit(1);}
 if(record){
  if(run.tool.length){for(const t of run.tool)console.error('  ✗ '+t);console.error('FAIL: incomplete run, nothing recorded');process.exit(1);}
  const rec={kind:'gifted-ui-matrix-hist',issue:'#89',uiHist:UI_HIST,browser:run.ver,files:filesOf(ROOT),viewports:VIEWPORTS,langs:LANGS,rng:'seeded Math.random per scenario (sha256 of language and viewport), harness only',rows:run.rows};
  fs.writeFileSync(path.resolve(record),JSON.stringify(rec,null,1)+'\n');console.log(`recorded ${Object.keys(run.rows).length} rows of ${ROOT} (${run.ver}) to ${record}`);process.exit(0);}
 const cls=classify(run.rows,hist);let oracle=null;
 if(!flag('no-oracle')){oracle=oracleRun(ROOT,path.join(OUT,'oracle'),Math.max(30000,BOUND-(Date.now()-t0)));
  if(!oracle.error){for(const id of oracle.mismatches)cls.push({k:`ru 390x844 M-CAPTION ${id}`,status:EVIDENCE_MISMATCHES.split(',').includes(id)?'HISTORICAL':'NEW'});
   for(const id of EVIDENCE_MISMATCHES.split(','))if(!oracle.mismatches.includes(id))cls.push({k:`ru 390x844 M-CAPTION ${id}`,status:'IMPROVED'});}}
 const ST=['PASS','IMPROVED','HISTORICAL','WORSE','NEW','MISSING','UNEXPECTED'];
 const counts=Object.fromEntries(ST.map(s=>[s,0]));for(const c of cls)counts[c.status]++;
 const byCheck={};for(const c of cls){const id=c.k.split(' ')[2];byCheck[id]=byCheck[id]||Object.fromEntries(ST.map(s=>[s,0]));byCheck[id][c.status]++;}
 const measured=cls.filter(c=>c.h),identical=measured.filter(c=>c.same).length;
 console.log(`${run.ver}; root ${ROOT}; ${Math.round((Date.now()-t0)/1000)} s; RNG seeded per scenario; compared with UI_HIST ${UI_HIST.slice(0,7)} (${path.relative(REPO,HIST)}, SHA-256 verified)`);
 console.log('| Где | Проверка | Экран | Статус | Измерение | UI_HIST |\n|---|---|---|---|---|---|');
 for(const c of cls){const [lang,vp,id,scr]=c.k.split(' ');console.log(`| ${lang} ${vp} | ${id} | ${scr} | ${c.status} | ${id==='M-CAPTION'?'rule ≠ pixels':brief(id,c.m)} | ${c.h?(c.same?'identical':brief(id,c.h)):''} |`);}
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
