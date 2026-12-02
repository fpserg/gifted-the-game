#!/usr/bin/env node
// UI 2.0 P0 (#89): UI-C level 2 — the CURRENT UI (UI_HIST) in real headless Chrome, RU and EN, over the size and
// orientation matrix of UI-00 §6.3, plus the independent caption pixel oracle. Read-only; not in CI.
// Viewports: 390×844, 375×667, 360×740, 320×568, 430×932 (portrait), 844×390, 667×375 (landscape).
// Measured per viewport and language, on the splash, the library and a match in the planning phase:
//   M-OVERFLOW   no horizontal overflow of the document (scrollWidth ≤ innerWidth) on every screen
//   M-NOSCROLL   the match field does not scroll vertically (document height ≤ viewport)
//   M-HIT        the visible controls of the match (end, menu, hand cards, lanes) are at least 44×44 CSS px
//   M-LIBHEAD    the library header (title and close button) is inside the viewport and is the element hit there
//   M-TEXT       visible text of the match is at least 13 px (count of smaller text nodes)
//   M-SAFEAREA   env(safe-area-inset-*) cannot be emulated in headless Chrome: NOT RUN
// Every failed measurement of the current UI is reported as a HISTORICAL DEFECT with its numbers — never as PASS;
// the defects known before P0 (UI-00: HD-LANDSCAPE-LIBRARY) are marked as confirmed. The run exits 0 when it
// completed and reported everything (P0 documents the current UI, which this package may not change), 1 when the
// tool itself failed (a check could not run), 2 = NOT RUN (no working Chrome, bounded). --strict: any defect → 1.
// Caption visibility: the pixel oracle tools/ui-2.0/label-pixel-oracle.cjs is a verbatim copy of evidence commit
// 8c5e0da9731441cb08154d862788b5deb897caba:tools/matrix.cjs; its SHA-256 is verified before it runs. Its rule-vs-
// pixel mismatches are the known MINOR-A/B of #53 (7327825785): reported as HISTORICAL DEFECT HD-CAPTION-RULE.
// Usage: node scripts/check-ui-matrix-browser.cjs [--root=<dir>] [--out=<dir>] [--strict] [--no-oracle]
'use strict';
const {spawn,spawnSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;};
const ROOT=path.resolve(arg('root',path.join(__dirname,'..'))),OUT=path.resolve(arg('out',fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-'))));
const CHROME=process.env.CHROME_BIN||'/usr/bin/google-chrome';
const ORACLE=path.join(__dirname,'..','tools','ui-2.0','label-pixel-oracle.cjs');
const ORACLE_SHA='58a29651657cbefb07c8c4ebc86f22c08741193af35e6ad0218e38cdf7e2a8b4',ORACLE_FROM='8c5e0da9731441cb08154d862788b5deb897caba:tools/matrix.cjs';
// Rule-vs-pixel mismatches recorded by the evidence commit at PR #86 HEAD 58cb918 (results/label-visibility-matrix.json, Chrome 153):
const EVIDENCE_MISMATCHES='P03,V01,V02,V03,V04,V06,V07,H01,H02,H03,H04,H08,H07';
const VIEWPORTS=[[390,844],[375,667],[360,740],[320,568],[430,932],[844,390],[667,375]];
const BOUND=Number(arg('bound','240000'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const notRun=m=>{console.log('NOT RUN: '+m);process.exit(2);};
// ---- oracle integrity first (before any browser) ----
const oracleSha=fs.existsSync(ORACLE)?sha(fs.readFileSync(ORACLE)):null;
if(oracleSha!==ORACLE_SHA){console.error(`FAIL: ${path.relative(process.cwd(),ORACLE)} SHA-256 ${oracleSha} is not the pinned ${ORACLE_SHA} (${ORACLE_FROM})`);process.exit(1);}
if(!fs.existsSync(CHROME))notRun('no Chrome at '+CHROME);
const server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
 if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}
 const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json','.svg':'image/svg+xml'};
 res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
function cdpPipe(wr,rd){let id=0,buf='';const pending=new Map();
 rd.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}}});
 return (method,params={},sessionId,ms=30000)=>new Promise((res,rej)=>{const i=++id;const t=setTimeout(()=>{pending.delete(i);rej(Error('timeout '+method));},ms);
  pending.set(i,{res:v=>{clearTimeout(t);res(v);},rej:e=>{clearTimeout(t);rej(e);}});wr.write(JSON.stringify({id:i,method,params,...(sessionId?{sessionId}:{})})+'\0');});}
const MEASURE=String.raw`(()=>{
 const vw=innerWidth,vh=innerHeight,de=document.scrollingElement||document.documentElement;
 const vis=e=>{if(!e)return false;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0;};
 const small=[];const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=walk.nextNode())){const t=n.textContent.trim();if(!t)continue;const e=n.parentElement;if(!vis(e))continue;const fs=parseFloat(getComputedStyle(e).fontSize);
  const r=e.getBoundingClientRect();if(r.bottom<0||r.top>vh||r.right<0||r.left>vw)continue;if(fs<13)small.push(fs+'px '+t.slice(0,24));}
 const hit=[];for(const sel of ['#end','#menuBtn','#hand .hc','#board .lane'])for(const e of document.querySelectorAll(sel)){if(!vis(e))continue;const r=e.getBoundingClientRect();if(r.width<44||r.height<44)hit.push(sel+' '+Math.round(r.width)+'×'+Math.round(r.height));}
 return {overflowX:de.scrollWidth-vw,scrollY:de.scrollHeight-vh,small:small.length,smallEx:small.slice(0,3),hit,hitN:document.querySelectorAll('#end,#menuBtn,#hand .hc,#board .lane').length};})()`;
const LIBHEAD=String.raw`(()=>{const h=document.querySelector('.lhead'),x=document.getElementById('libx');if(!h||!x)return {missing:true};
 const r=h.getBoundingClientRect(),c=x.getBoundingClientRect(),cx=c.left+c.width/2,cy=c.top+c.height/2;
 const top=cx>=0&&cy>=0&&cx<innerWidth&&cy<innerHeight?document.elementFromPoint(cx,cy):null;
 return {y:Math.round(r.top),bottom:Math.round(r.bottom),inside:r.top>=0&&r.bottom<=innerHeight,closeHit:!!top&&(top===x||x.contains(top)),overflowX:(document.scrollingElement.scrollWidth-innerWidth)};})()`;
(async()=>{
 const t0=Date.now();const killer=setTimeout(()=>{console.log('NOT RUN: browser run exceeded '+BOUND+' ms');try{c&&c.kill('SIGKILL');}catch{}process.exit(2);},BOUND);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/index.html`;
 const ud=fs.mkdtempSync(path.join(os.tmpdir(),'ui-matrix-chrome-'));
 var c=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',`--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 let exited=false;c.on('exit',()=>{exited=true;});
 const send=cdpPipe(c.stdio[3],c.stdio[4]);let ver;try{ver=(await send('Browser.getVersion',{},undefined,15000)).product;}catch(e){clearTimeout(killer);c.kill('SIGKILL');notRun('Chrome did not answer: '+e.message);}
 const rows=[],defects=[],tool=[];
 for(const lang of ['ru','en'])for(const [w,h] of VIEWPORTS){
  const where=`${lang} ${w}×${h}`;
  try{
   const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await send('Target.attachToTarget',{targetId,flatten:true});
   await send('Page.enable',{},s);await send('Runtime.enable',{},s);
   await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:true},s);
   await send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',acceptLanguage:lang==='en'?'en-US,en':'ru-RU,ru'},s);
   await send('Emulation.setLocaleOverride',{locale:lang==='en'?'en-US':'ru-RU'},s).catch(()=>{});
   const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
   await send('Page.navigate',{url:base},s);
   for(let i=0;i<150&&!(await ev("!!window.document&&!!document.getElementById('splashPlay')").catch(()=>false));i++)await sleep(100);
   await ev(`(()=>{try{localStorage.setItem('gifted-lang',${JSON.stringify(lang)})}catch{}})()`);await send('Page.reload',{},s);await sleep(300);
   for(let i=0;i<150&&!(await ev("!!document.getElementById('splashPlay')").catch(()=>false));i++)await sleep(100);
   const langNow=await ev('typeof LANG==="string"?LANG:null');
   if(langNow!==lang)throw Error('language '+langNow+' instead of '+lang);
   const sp=JSON.parse(JSON.stringify(await ev(MEASURE)));
   rows.push([where,'M-OVERFLOW','splash',sp.overflowX<=0,`overflow ${sp.overflowX}px`]);
   await ev("library('loc','pick')");await sleep(150);const lib=await ev(LIBHEAD);
   rows.push([where,'M-LIBHEAD','library',!lib.missing&&lib.inside&&lib.closeHit,lib.missing?'header missing':`header y=${lib.y}..${lib.bottom}, close button hit ${lib.closeHit}`]);
   rows.push([where,'M-OVERFLOW','library',lib.overflowX<=0,`overflow ${lib.overflowX}px`]);
   await ev("closeOv();pickedHero='eng';heroPick();startMatch(false);render()");await sleep(250);
   const m=await ev(MEASURE);
   rows.push([where,'M-OVERFLOW','match',m.overflowX<=0,`overflow ${m.overflowX}px`]);
   rows.push([where,'M-NOSCROLL','match',m.scrollY<=0,`document taller than viewport by ${m.scrollY}px`]);
   rows.push([where,'M-HIT','match',m.hitN>0&&!m.hit.length,m.hit.length?`${m.hit.length}/${m.hitN} below 44 px: ${m.hit.slice(0,3).join('; ')}`:`${m.hitN} controls ≥ 44 px`]);
   rows.push([where,'M-TEXT','match',m.small===0,m.small?`${m.small} text nodes < 13 px (${m.smallEx.join('; ')})`:'no text < 13 px']);
   await send('Target.closeTarget',{targetId});
  }catch(e){tool.push(where+': '+e.message);}
 }
 rows.push(['all','M-SAFEAREA','—',null,'env(safe-area-inset-*) cannot be emulated in headless Chrome — NOT RUN (physical iPhone: PO)']);
 try{await send('Browser.close');}catch{}await sleep(200);c.kill('SIGKILL');server.close();fs.rmSync(ud,{recursive:true,force:true});
 // caption pixel oracle (verbatim copy, SHA verified above), bounded
 let oracle=null;
 if(!process.argv.includes('--no-oracle')){const od=path.join(OUT,'oracle');
  const r=spawnSync(process.execPath,[ORACLE,`--root=${ROOT}`,`--out=${od}`],{encoding:'utf8',timeout:Math.max(30000,BOUND-(Date.now()-t0)),env:{...process.env,HTTPS_PROXY:'',HTTP_PROXY:'',https_proxy:'',http_proxy:''}});
  const line=(r.stdout||'').trim().split('\n').pop()||'';const mm=/(\d+)\/(\d+) cases agree; mismatches: (.*)$/.exec(line);
  oracle=mm?{agree:+mm[1],total:+mm[2],mismatches:mm[3]==='none'?[]:mm[3].split(', '),browser:line.split(':')[0]}:{error:(r.error?r.error.message:'exit '+r.status)+' '+((r.stderr||'').trim().split('\n').pop()||'').slice(0,160)};}
 clearTimeout(killer);
 // report
 const KNOWN={'M-LIBHEAD':'HD-LANDSCAPE-LIBRARY'};
 console.log(`${ver}; root ${ROOT}; ${Math.round((Date.now()-t0)/1000)} s\n| Где | Проверка | Экран | Итог | Измерение |\n|---|---|---|---|---|`);
 for(const [wh,id,scr,ok,d] of rows){const st=ok===null?'NOT RUN':ok?'PASS':'HISTORICAL DEFECT';console.log(`| ${wh} | ${id} | ${scr} | ${st}${!ok&&ok!==null&&KNOWN[id]?' ('+KNOWN[id]+', confirmed)':''} | ${d} |`);
  if(ok===false)defects.push({where:wh,id,screen:scr,detail:d,known:KNOWN[id]||null});}
 if(oracle){if(oracle.error){tool.push('pixel oracle: '+oracle.error);}
  else{console.log(`caption pixel oracle (${ORACLE_FROM}, SHA-256 verified): ${oracle.agree}/${oracle.total} cases agree; rule-vs-pixel mismatches: ${oracle.mismatches.join(', ')||'none'}`);
   const same=oracle.mismatches.join(',')===EVIDENCE_MISMATCHES;
   console.log(`  mismatch set ${same?'identical to':'DIFFERENT from'} the evidence of 8c5e0da (${EVIDENCE_MISMATCHES})`);
   for(const id of oracle.mismatches)defects.push({where:'390×844 ru',id:'M-CAPTION',screen:'splash',detail:'caption rule disagrees with pixels in case '+id,known:EVIDENCE_MISMATCHES.split(',').includes(id)?'HD-CAPTION-RULE':null});
   for(const id of EVIDENCE_MISMATCHES.split(','))if(!oracle.mismatches.includes(id))console.log(`  case ${id} now agrees (was a mismatch in the evidence)`);}}
 fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,'ui-matrix.json'),JSON.stringify({browser:ver,root:ROOT,rows,defects,oracle,tool},null,1));
 const pass=rows.filter(r=>r[3]===true).length;
 console.log(`PASS ${pass}; HISTORICAL DEFECT ${defects.length} (known ${defects.filter(d=>d.known).length}, new findings ${defects.filter(d=>!d.known).length}); NOT RUN ${rows.filter(r=>r[3]===null).length}; report ${path.join(OUT,'ui-matrix.json')}`);
 if(tool.length){for(const t of tool)console.error('  ✗ '+t);console.error(`FAIL: ${tool.length} measurement(s) could not run`);process.exit(1);}
 if(process.argv.includes('--strict')&&defects.length){console.error('FAIL (--strict): historical defects present');process.exit(1);}
 console.log('COMPLETE: the current UI measured on the whole matrix in RU and EN; defects are listed above, none counted as PASS');process.exit(0);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
