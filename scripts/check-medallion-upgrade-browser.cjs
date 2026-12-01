#!/usr/bin/env node
// #77 L1b, MAJOR of the PR #84 inspection: no double captions on the main-menu medallions when the game is
// updated. Real headless Chrome (CDP), a local server that switches between builds, real HTTP cache, real
// service workers, offline. For every medallion button the visible captions are counted:
//   - the HTML label, if it is rendered (display, visibility, opacity, colour);
//   - every rendered art layer (the <img> in the DOM and a CSS background image) whose pixels are the L1a art
//     with the baked-in word, classified in the page by comparing a thumbnail with the two reference arts.
// Exactly one visible caption per button is required in every scenario:
//   cold      fresh browser, new build
//   http      L1a build loaded without a service worker (HTTP cache, max-age like GitHub Pages), then the new build
//   upgrade   L1a build with its service worker, then the new build online: first and second load, the new worker,
//             and after the HTTP cache expired (the L1b art must then be shown)
//   artfail   L1a service worker active, new build, the network fails every medallion image (old worker falls back
//             to its offline copy of the L1a art)
//   offline   L1a build with its service worker, server gone: the cached L1a game
//   newoff    after the upgrade, server gone: with the HTTP cache still fresh and after it expired (the new worker's
//             own offline shell must be the new build: L1b art)
//   noart     fresh browser, new build, every medallion image missing: text fallback
//   oldpage   an L1a page still served from a cache (old HTML/CSS/JS) whose art is fetched from the new server
//             (the L1a worker refetches medallions network-first): the L1a URLs must still give the L1a art
//   old       fresh browser, L1a build (no regression of the old build)
// Usage: node scripts/check-medallion-upgrade-browser.cjs [--new=<git ref>|--new-dir=<dir>] [--old=<git ref>] [--expect-fail] [--controls]
// Default: new = the working tree, old = main ec3b9ba (L1a). --expect-fail: a negative control that must FAIL.
// Browser: CHROME_BIN or the first existing of google-chrome(-stable), chromium(-browser). A preflight launch must
// start and answer DevTools within --launch-timeout-ms (30 s); otherwise NOT RUN, exit 2, with the reason (missing
// binary, exit code and stderr of a wrapper without its binary, no DevTools endpoint, no websocket). After a
// successful start every DevTools call is bounded by --cdp-timeout-ms (30 s) and the run by --max-ms (20 min): a
// timeout there is an incomplete run, FAIL, exit 1. A run that did not finish is never a PASS and never a detected
// defect of a negative control. --preflight-only: only the browser preflight. --label-controls: the caption visibility
// rule on 16 direct cases in the browser (positive and negative). --launch-controls: controls of that
// diagnosis with fake broken browsers (bounded time, exit code, message, no leftover processes) and a working one.
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),crypto=require('crypto'),{spawn,execFileSync}=require('child_process');
const ROOT=path.resolve(__dirname,'..');
const args=process.argv.slice(2),arg=n=>(args.find(a=>a.startsWith(`--${n}=`))||'').slice(n.length+3)||null;
const OLD_REF=arg('old')||'ec3b9ba6c6659f66a4ceca57eb3f59d6578047b9',NEW_REF=arg('new'),NEW_DIR=arg('new-dir'),EXPECT_FAIL=args.includes('--expect-fail');
// --launch-controls: the diagnosis of a browser that does not work must be bounded and honest.
if(process.argv.includes('--launch-controls')){
 const {spawnSync}=require('child_process');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'medallion-launch-'));const marker=path.basename(dir);// in every fake's command line
 const exe=(name,body)=>{const f=path.join(dir,name);fs.writeFileSync(f,body,{mode:0o755});return f;};
 // a wrapper whose real binary is missing (like /usr/bin/chromium without /usr/lib/chromium/chromium)
 const wrapper=exe('chromium-wrapper','#!/bin/sh\necho "chromium: cannot exec /usr/lib/chromium/chromium" >&2\nexec /usr/lib/chromium/chromium-missing-'+marker+' "$@"\n');
 // a process that starts and never opens the DevTools endpoint
 const silent=exe('chrome-silent','#!/usr/bin/env node\nsetTimeout(()=>{},3600000);\n');
 // a process that answers the DevTools HTTP endpoint but never completes the websocket
 const halfway=exe('chrome-halfway','#!/usr/bin/env node\nconst http=require("http"),net=require("net");const port=+process.argv.find(a=>a.startsWith("--remote-debugging-port=")).split("=")[1];\nconst tcp=net.createServer(()=>{}).listen(0,"127.0.0.1",()=>{http.createServer((q,r)=>{r.writeHead(200,{"content-type":"application/json"});r.end(JSON.stringify(q.url.startsWith("/json/version")?{Browser:"fake"}:{webSocketDebuggerUrl:"ws://127.0.0.1:"+tcp.address().port+"/devtools/page/x"}));}).listen(port,"127.0.0.1");});\nsetTimeout(()=>{},3600000);// '+marker+'\n');
 const L='--launch-timeout-ms=4000';
 const cases=[
  ['positive: working browser (preflight)',{},['--preflight-only'],0,/^BROWSER OK: /m,60000],
  ['no browser binary',{CHROME_BIN:path.join(dir,'missing-chrome')},[],2,/NOT RUN: no browser binary/,15000],
  ['wrapper without its binary',{CHROME_BIN:wrapper},[L],2,/NOT RUN: no working browser.*exited with code 127.*cannot exec/,15000],
  ['starts, never opens DevTools',{CHROME_BIN:silent},[L],2,/NOT RUN: no working browser.*DevTools endpoint: no answer within 4000 ms/,20000],
  ['DevTools endpoint, websocket never opens',{CHROME_BIN:halfway},[L],2,/NOT RUN: no working browser.*DevTools websocket/,20000],
  ['negative control without a working browser is not "detected"',{CHROME_BIN:wrapper},[L,'--expect-fail','--new=01d3d099d3579069e4d6f28382bf60c3b796f392'],2,/NOT RUN: no working browser/,15000],
  ['controls without a working browser are NOT RUN',{CHROME_BIN:wrapper,MEDALLION_LAUNCH_TIMEOUT_MS:'4000'},['--controls'],2,/NOT RUN: \d+ control\(s\) without a working browser/,180000],
  ['working browser, DevTools calls time out: FAIL, not PASS',{},['--cdp-timeout-ms=1'],1,/FAIL: incomplete run/,240000],
  ['working browser, run exceeds its limit: FAIL, not PASS',{},['--max-ms=8000'],1,/FAIL: incomplete run, exceeded 8000 ms/,60000],
 ];
 const rows=[];
 for(const [name,env,extra,code,re,bound] of cases){
  const t0=Date.now();const r=spawnSync(process.execPath,[__filename,...extra],{env:{...process.env,...env},encoding:'utf8',timeout:bound,killSignal:'SIGKILL',maxBuffer:64<<20});
  const ms=Date.now()-t0,out=(r.stdout||'')+(r.stderr||''),line=(out.split('\n').find(l=>re.test(l))||out.trim().split('\n').pop()||'').trim();
  const ok=!r.signal&&r.status===code&&re.test(out)&&ms<bound;
  rows.push([name,ok?'OK':'FAIL',`exit ${r.signal?'killed after '+bound+' ms':r.status} (expected ${code}), ${ms} ms: ${line.slice(0,200)}`]);
 }
 const left=spawnSync('pgrep',['-f',marker],{encoding:'utf8'}).stdout.trim();
 rows.push(['no leftover processes of the fake browsers',left?'FAIL':'OK',left?'pids '+left.replace(/\n/g,' '):'none']);
 if(left)spawnSync('pkill',['-9','-f',marker]);
 fs.rmSync(dir,{recursive:true,force:true});
 console.log('| Launch control | Result | Observed |\n|---|---|---|');for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${r[2].replace(/\|/g,'\\|')} |`);
 const bad=rows.filter(r=>r[1]!=='OK');
 if(bad.length){console.error(`FAIL: ${bad.length} launch control(s) not as expected`);process.exit(1);}
 console.log(`PASS: ${rows.length} launch controls (bounded NOT RUN for broken browsers, FAIL for incomplete runs, positive preflight)`);process.exit(0);
}
const CHILD_MS=(+(process.env.MEDALLION_MAX_MS||0)||20*60000)+120000;
// --controls: the defective PR #84 HEAD and mutations of this tree must each FAIL (children with --expect-fail).
const CONTROLS=[
 ['PR #84 HEAD 01d3d09 (new art at the L1a URL)',{ref:'01d3d099d3579069e4d6f28382bf60c3b796f392'}],
 ['the DOM <img> (L1a art) is shown again',{file:'styles.css',from:'.menu-action img{display:none!important;}',to:'.menu-action img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;}'}],
 ['the L1b art named by the L1a URL (no unique version)',{file:'styles.css',from:'#splashPlay{--menu-art:url("assets/ui/menu-game-l1b.webp?v=l1b-1");}',to:'#splashPlay{--menu-art:url("assets/ui/menu-game-v2.webp?v=approved-medallions-1");}'}],
 ['the label hidden over the art',{file:'styles.css',from:'.menu-action.art-ready .menu-action-fallback,.menu-action#firstBattle.art-ready .menu-action-fallback{visibility:visible;',to:'.menu-action.art-ready .menu-action-fallback,.menu-action#firstBattle.art-ready .menu-action-fallback{visibility:hidden;'}],
 ['the L1b art replaces the L1a file at the old URL',{copy:[['assets/ui/menu-game-l1b.webp','assets/ui/menu-game-v2.webp'],['assets/ui/menu-tutorial-l1b.webp','assets/ui/menu-tutorial-v2.webp']]}],

 ['the label colour transparent: rgba(255,224,138,0) (RGB not zero)',{file:'styles.css',from:'background:radial-gradient(closest-side,#000b,#0007 62%,#0000);color:#ffe08a;',to:'background:radial-gradient(closest-side,#000b,#0007 62%,#0000);color:rgba(255,224,138,0);'}],
 ['the label text fill transparent',{file:'styles.css',from:'background:radial-gradient(closest-side,#000b,#0007 62%,#0000);color:#ffe08a;',to:'background:radial-gradient(closest-side,#000b,#0007 62%,#0000);color:#ffe08a;-webkit-text-fill-color:transparent;'}],
 ['the label hidden by an ancestor opacity',{file:'styles.css',from:'.menu-action{container-type:inline-size;}',to:'.menu-action{container-type:inline-size;}.splash-actions{opacity:0;}'}],
];
if(process.argv.includes('--controls')){
 const rows=[];const base=fs.mkdtempSync(path.join(os.tmpdir(),'medallion-controls-'));
 const child=extra=>{try{return {code:0,out:execFileSync(process.execPath,[__filename,...extra],{encoding:'utf8',maxBuffer:64<<20,stdio:['ignore','pipe','pipe'],timeout:CHILD_MS,killSignal:'SIGKILL'})};}catch(e){return {code:e.signal?'timeout':e.status,out:(e.stdout||'')+(e.stderr||'')};}};
 const run=extra=>child([...extra,'--expect-fail']);
 const pos=child([]);
 rows.push(['positive: this tree',pos.code===0?'PASS':pos.code===2?'NOT RUN':'FAIL',(pos.out.trim().split('\n').pop()||'').slice(0,200)]);
 for(const [name,c] of CONTROLS){
  let extra;
  if(c.ref)extra=['--new='+c.ref];
  else{const dir=path.join(base,'m'+rows.length);fs.mkdirSync(dir);
   execFileSync('sh',['-c','git -C "$0" ls-files -z | (cd "$0" && xargs -0 tar -cf - --) | tar -xf - -C "$1"',ROOT,dir]);
   for(const f of ['styles.css','game.js','index.html','service-worker.js','assets/ui/menu-game-l1b.webp','assets/ui/menu-tutorial-l1b.webp','assets/ui/menu-game-v2.webp','assets/ui/menu-tutorial-v2.webp'])fs.copyFileSync(path.join(ROOT,f),path.join(dir,f));
   if(c.file){const fp=path.join(dir,c.file),t=fs.readFileSync(fp,'utf8');if(t.split(c.from).length!==2){rows.push([name,'FAIL','mutation anchor not found once']);continue;}fs.writeFileSync(fp,t.replace(c.from,()=>c.to));}
   for(const [a,b2] of c.copy||[])fs.copyFileSync(path.join(dir,a),path.join(dir,b2));
   extra=['--new-dir='+dir];}
  const r=run(extra);const line=r.out.split('\n').filter(l=>/✗|PASS \(negative|FAIL \(negative/.test(l));
  rows.push([name,r.code===0?'DETECTED':r.code===2?'NOT RUN':'NOT DETECTED',(line.find(l=>/✗/.test(l))||line.pop()||r.out.slice(-200)).trim().slice(0,220)]);
 }
 fs.rmSync(base,{recursive:true,force:true});
 console.log('| Control | Result | First failing measurement |\n|---|---|---|');for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${r[2].replace(/\|/g,'\\|')} |`);
 const bad=rows.filter((r,i)=>i?r[1]!=='DETECTED':r[1]!=='PASS'),nr=bad.filter(r=>r[1]==='NOT RUN');
 if(bad.length>nr.length){console.error(`FAIL: ${bad.length-nr.length} control(s) not as expected`);process.exit(1);}
 if(nr.length){console.log(`NOT RUN: ${nr.length} control(s) without a working browser; not a PASS`);process.exit(2);}
 console.log(`PASS: positive and ${CONTROLS.length}/${CONTROLS.length} negative controls detected`);process.exit(0);
}
// ---------- browser launch: bounded, diagnosed ----------
// A browser that cannot start (missing binary, a wrapper without its binary, a process that never opens the
// DevTools endpoint or never answers it) is NOT RUN, exit 2, within LAUNCH_MS; it is never a PASS and never counts
// as a detected defect. Once a browser has started, any later timeout (CDP_MS per DevTools call, MAX_MS for the
// whole run) is an incomplete run: FAIL, exit 1.
const num=(n,d)=>{const v=+(arg(n)||process.env['MEDALLION_'+n.toUpperCase().replace(/-/g,'_')]||d);return v>0?v:d;};
const LAUNCH_MS=num('launch-timeout-ms',30000),CDP_MS=num('cdp-timeout-ms',30000),MAX_MS=num('max-ms',20*60000);
const CANDIDATES=process.env.CHROME_BIN?[process.env.CHROME_BIN]:['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'];
class LaunchError extends Error{}
const notRun=msg=>{console.log('NOT RUN: '+msg);process.exit(2);};
const withTimeout=(p,ms,what)=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error(`timeout ${ms} ms: ${what}`)),ms);p.then(v=>{clearTimeout(t);res(v);},e=>{clearTimeout(t);rej(e);});});
async function launch(bin,dir){
 const ud=fs.mkdtempSync(path.join(dir,'profile-')),dbg=9400+Math.floor(Math.random()*500);
 let exited=null,err='';
 const proc=spawn(bin,['--headless=new','--disable-gpu','--no-sandbox','--no-first-run','--hide-scrollbars','--no-proxy-server','--disable-background-networking','--disable-component-update','--disable-sync','--disable-features=Translate',`--remote-debugging-port=${dbg}`,`--user-data-dir=${ud}`,'about:blank'],{stdio:['ignore','ignore','pipe'],detached:true});
 proc.stderr.on('data',d=>{err=(err+d).slice(-1500);});
 proc.on('exit',(code,sig)=>{exited={code,sig};});proc.on('error',e=>{exited={code:null,sig:null,error:e.message};});
 const kill=()=>{try{process.kill(-proc.pid,'SIGKILL');}catch{try{proc.kill('SIGKILL');}catch{}}};
 const fail=stage=>{kill();const why=exited?(exited.error||`process exited ${exited.code===null?'by signal '+exited.sig:'with code '+exited.code}`):`no answer within ${LAUNCH_MS} ms`;
  throw new LaunchError(`${bin}: ${stage}: ${why}${err.trim()?' — stderr: '+err.trim().split('\n').slice(-3).join(' | ').slice(0,400):''}`);};
 const deadline=Date.now()+LAUNCH_MS;const left=()=>Math.max(1,deadline-Date.now());
 let ver=null;
 while(!ver){if(exited)fail('start');if(Date.now()>deadline)fail('DevTools endpoint');
  try{ver=await withTimeout(fetch(`http://127.0.0.1:${dbg}/json/version`).then(r=>r.json()),Math.min(2000,left()),'json/version');}catch{await sleep(100);}}
 let t;try{t=await withTimeout(fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`,{method:'PUT'}).then(r=>r.json()),left(),'json/new');}catch{fail('DevTools target');}
 const ws=new WebSocket(t.webSocketDebuggerUrl);
 try{await withTimeout(new Promise((res,rej)=>{ws.onopen=res;ws.onerror=()=>rej(new Error('websocket error'));}),left(),'websocket');}catch{try{ws.close();}catch{}fail('DevTools websocket');}
 let id=0;const pend=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
 ws.onclose=()=>{for(const f of pend.values())f({error:{message:'DevTools connection closed'}});pend.clear();};
 const raw=(method,params,ms)=>withTimeout(new Promise((res,rej)=>{const i=++id;pend.set(i,m=>m.error?rej(new Error(method+': '+m.error.message)):res(m.result));ws.send(JSON.stringify({id:i,method,params}));}),ms,'DevTools '+method);
 const send=(method,params={})=>raw(method,params,CDP_MS);
 try{await withTimeout(raw('Runtime.evaluate',{expression:'1+1',returnByValue:true},left()).then(r=>{if(!r||!r.result||r.result.value!==2)throw Error('bad answer');}),left(),'first evaluation');}catch{try{ws.close();}catch{}fail('first DevTools evaluation');}
 const close=()=>{try{ws.close();}catch{}kill();};
 return {send,close,version:ver.Browser||'?'};
}
// Preflight: the first candidate that exists must actually start and answer; otherwise NOT RUN.
let CHROME=null,CHROME_VERSION=null;
const preflight=async()=>{
 const found=CANDIDATES.filter(f=>fs.existsSync(f));
 if(!found.length)notRun(`no browser binary (${CANDIDATES.join(', ')}); set CHROME_BIN`);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'medallion-preflight-')),why=[];
 try{for(const bin of found){try{const b=await launch(bin,dir);CHROME_VERSION=b.version;b.close();CHROME=bin;return;}catch(e){why.push(e.message);}}}
 finally{await sleep(200);try{fs.rmSync(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}catch{}}
 notRun('no working browser within '+LAUNCH_MS+' ms: '+why.join(' ; '));
};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'medallion-upgrade-'));
const exportRef=(ref,dir)=>{fs.mkdirSync(dir,{recursive:true});const tar=execFileSync('git',['-C',ROOT,'archive','--format=tar',ref],{maxBuffer:256<<20});execFileSync('tar',['-x','-C',dir],{input:tar});return dir;};
const OLD=exportRef(OLD_REF,path.join(tmp,'old'));
const NEW=NEW_DIR?path.resolve(NEW_DIR):NEW_REF?exportRef(NEW_REF,path.join(tmp,'new')):ROOT;
// Reference arts: the L1a art with the baked word (old build) and the approved blank L1b art (by SHA-256).
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const REF={'old-game':fs.readFileSync(path.join(OLD,'assets/ui/menu-game-v2.webp')),'old-tutorial':fs.readFileSync(path.join(OLD,'assets/ui/menu-tutorial-v2.webp'))};
const APPROVED={'new-game':'1d43b9fa173c7ad3f970c4bfa01aff115d07e5f86b3c7cfb0dc8cbd6c69fb115','new-tutorial':'f8db88bfb8c018859626abb3b4d140b04f93479eb94a61dc4086258d7b68ad88'};
for(const f of fs.readdirSync(path.join(NEW,'assets/ui'))){const b=fs.readFileSync(path.join(NEW,'assets/ui',f));for(const [k,h] of Object.entries(APPROVED))if(sha(b)===h)REF[k]=b;}
for(const k of ['new-game','new-tutorial'])if(!REF[k])throw Error(`the new build has no approved L1b art (${k})`);
if(sha(REF['old-game'])===APPROVED['new-game'])throw Error('the old build already has the L1b art');

// ---------- server ----------
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'};
const state={dir:OLD,artDir:null,failArt:false,missingArt:false,log:[]};
const server=http.createServer((q,r)=>{
 let p=decodeURIComponent(q.url.split('?')[0]);
 if(p.startsWith('/__ref/')){const b=REF[p.slice(7)];if(!b){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':'image/webp','cache-control':'no-store'});return r.end(b);}
 if(p==='/')p='/index.html';
 const isArt=/^\/assets\/ui\/menu-/.test(p);
 state.log.push(p);
 if(isArt&&state.failArt){r.writeHead(503);return r.end();}
 if(isArt&&state.missingArt){r.writeHead(404);return r.end();}
 const dir=isArt&&state.artDir?state.artDir:state.dir,f=path.join(dir,p);
 if(!f.startsWith(dir)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
 const body=fs.readFileSync(f),etag='"'+sha(body).slice(0,16)+'"';
 // Like GitHub Pages: every file max-age=600 with an ETag.
 const h={'content-type':TYPES[path.extname(f)]||'application/octet-stream','cache-control':'max-age=600','etag':etag};
 if(q.headers['if-none-match']===etag){r.writeHead(304,h);return r.end();}
 r.writeHead(200,h);r.end(body);
});

// ---------- browser ----------
let port;
async function browser(){
 const {send,close}=await launch(CHROME,tmp);
 const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(expr.slice(0,80)+': '+JSON.stringify(r.exceptionDetails).slice(0,300));return r.result.value;};
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
 await send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',acceptLanguage:'ru-RU',platform:'iPhone'});
 const open=async(how='navigate')=>{
  if(how==='reload')await send('Page.reload',{});else await send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html`});
  for(let i=0;i<60;i++){await sleep(100);try{if(await ev("document.readyState==='complete'&&!!document.querySelector('#splashPlay')"))break;}catch{}}
  await sleep(1200);// images, transitions (0.2 s), art detection
 };
 const swReady=async cacheName=>{for(let i=0;i<100;i++){const s=await ev(`(async()=>{const r=await navigator.serviceWorker.getRegistration();return {active:!!(r&&r.active),controller:!!navigator.serviceWorker.controller,keys:await caches.keys()}})()`);if(s.active&&s.controller&&(!cacheName||s.keys.some(k=>cacheName.test(k))))return s;await sleep(150);}throw Error('service worker not ready');};
 return {send,ev,open,swReady,close};
}
// Count the visible captions per medallion button, in the page.
// Reference thumbnails are computed once while the server is up and passed into every later measurement.
const REFS_JS=`(async()=>{const thumb=src=>new Promise(res=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src=src;});
 const out={};for(const k of ['old-game','old-tutorial','new-game','new-tutorial']){const im=await thumb('/__ref/'+k+'?'+Math.random());if(!im)throw Error('reference '+k);
  const c=document.createElement('canvas');c.width=c.height=24;const g=c.getContext('2d');g.drawImage(im,0,0,24,24);out[k]=[...g.getImageData(0,0,24,24).data];}return out;})()`;
let REFS=null;
// Visibility of the HTML caption (MINOR-1 of the PR #84 inspection, Issue #77 comment 7316243025). Visible only if:
// non-empty text, a non-empty box, computed visibility 'visible' (inheritance from ancestors is already in the
// computed value; a child with an explicit 'visible' is painted under a hidden ancestor), no 'display:none' on the
// element or an ancestor, effective opacity (product over the element and all ancestors) above 0.05, and a text
// colour whose alpha is above 0.05 for both 'color' and '-webkit-text-fill-color' (any rgb()/rgba()/hsl()/color()
// form, e.g. rgba(255, 224, 138, 0) is invisible although its RGB is not zero).
const LABEL_VISIBLE=`function labelVisible(el){
 const no=why=>({visible:false,why});
 if(!el||!el.isConnected)return no('missing');
 if(!(el.textContent||'').trim())return no('empty text');
 const r=el.getBoundingClientRect();if(!(r.width>0&&r.height>0))return no('no box');
 const s=getComputedStyle(el);
 if(s.visibility!=='visible')return no('visibility '+s.visibility);
 const part=v=>{v=String(v).trim();return v.endsWith('%')?parseFloat(v)/100:parseFloat(v);};
 const alpha=c=>{c=String(c||'').trim();if(!c||c==='transparent')return 0;const m=/^[a-z-]+\\((.*)\\)$/i.exec(c);if(!m)return 1;
  const body=m[1];if(body.includes('/'))return part(body.split('/').pop());const p=body.split(',');return p.length===4?part(p[3]):1;};
 const fill=s.getPropertyValue('-webkit-text-fill-color');
 const a=Math.min(alpha(s.color),fill?alpha(fill):1);
 if(!(a>0.05))return no('text colour alpha '+a+' ('+s.color+(fill?' / fill '+fill:'')+')');
 let op=1;
 for(let n=el;n&&n.nodeType===1;n=n.parentElement){const cs=getComputedStyle(n);if(cs.display==='none')return no('display:none on '+n.tagName.toLowerCase()+(n.id?'#'+n.id:''));op*=+cs.opacity;}
 if(!(op>0.05))return no('effective opacity '+op);
 return {visible:true,why:'alpha '+a+', opacity '+op};
}`;
const COUNT=()=>`(async()=>{
 ${LABEL_VISIBLE}
 const thumb=src=>new Promise(res=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src=src;});
 const px=im=>{const c=document.createElement('canvas');c.width=c.height=24;const g=c.getContext('2d');g.drawImage(im,0,0,24,24);return g.getImageData(0,0,24,24).data;};
 const mse=(a,b)=>{let s=0,n=0;for(let i=0;i<a.length;i+=4){const w=Math.min(a[i+3],b[i+3])/255;for(let k=0;k<3;k++){s+=w*(a[i+k]-b[i+k])**2;}n+=w*3;}return n?s/n:1e9;};
 const refs=${JSON.stringify(REFS)};
 const out=[];
 for(const btn of document.querySelectorAll('.menu-action')){
  const kind=btn.id==='splashPlay'?'game':'tutorial',row={id:btn.id,classes:btn.className,layers:[]};
  const lab=btn.querySelector('.menu-action-fallback'),ls=lab&&getComputedStyle(lab);
  row.label=lab?lab.textContent:'';
  const lv=labelVisible(lab);row.labelVisible=lv.visible;row.labelWhy=lv.why;
  const classify=im=>{if(!im||!im.naturalWidth)return 'none';const p=px(im),o=mse(p,refs['old-'+kind]),n=mse(p,refs['new-'+kind]);return o<n*0.6?'L1a-with-word':n<o*0.6?'L1b-blank':'unknown('+Math.round(o)+'/'+Math.round(n)+')';};
  for(const img of btn.querySelectorAll('img')){const s=getComputedStyle(img);const shown=s.display!=='none'&&s.visibility==='visible'&&+s.opacity>0.05&&img.complete&&img.naturalWidth>0;
   row.layers.push({layer:'img '+img.getAttribute('src'),shown,art:shown?classify(img):'hidden'});}
  for(const el of [btn,...btn.querySelectorAll('*')])for(const pseudo of [null,'::before','::after']){const s=getComputedStyle(el,pseudo);const m=[...s.backgroundImage.matchAll(/url\\("?([^")]+)"?\\)/g)].map(x=>x[1]);
   for(const u of m){const shown=s.display!=='none'&&s.visibility==='visible'&&+s.opacity>0.05&&(pseudo?s.content!=='none':true);const im=shown?await thumb(u):null;
    row.layers.push({layer:'background '+(pseudo||el.tagName)+' '+u.replace(location.origin,''),shown:shown&&!!(im&&im.naturalWidth),art:shown?classify(im):'hidden'});}}
  row.captions=(row.labelVisible?1:0)+row.layers.filter(l=>l.shown&&l.art==='L1a-with-word').length;
  row.unknown=row.layers.filter(l=>l.shown&&/^unknown/.test(l.art)).length;
  out.push(row);}
 return out;})()`;
const results=[];
async function measure(b,scenario,step,expectArt){
 if(!REFS)REFS=await b.ev(REFS_JS);
 const rows=await b.ev(COUNT());
 for(const r of rows){
  const ok=r.captions===1&&!r.unknown&&(!expectArt||r.layers.some(l=>l.shown&&l.art===expectArt));
  results.push({scenario,step,id:r.id,ok,captions:r.captions,label:r.labelVisible?r.label:'(hidden)',art:r.layers.filter(l=>l.shown).map(l=>l.art).join('+')||'none',detail:`label: ${r.labelVisible?'visible':'hidden'} (${r.labelWhy}); `+r.layers.map(l=>`${l.layer}: ${l.art}`).join('; ')});
 }
 if(rows.length!==2)results.push({scenario,step,id:'-',ok:false,captions:'-',label:'-',art:'-',detail:'expected 2 medallion buttons, found '+rows.length});
}
const S={
 async cold(){state.dir=NEW;const b=await browser();try{await b.open();await measure(b,'cold','new build','L1b-blank');}finally{b.close();}},
 async http(){state.dir=OLD;const b=await browser();try{await b.send('Network.setBypassServiceWorker',{bypass:true});
  await b.ev("navigator.serviceWorker&&navigator.serviceWorker.getRegistrations().then(r=>Promise.all(r.map(x=>x.unregister())))").catch(()=>{});
  await b.open();await measure(b,'http','L1a build (no worker)');state.dir=NEW;await b.open('reload');await measure(b,'http','new build, reload, L1a art in HTTP cache');
  await b.open();await measure(b,'http','new build, navigation, HTTP cache');}finally{b.close();}},
 async upgrade(){state.dir=OLD;const b=await browser();try{await b.open();await b.swReady(/v11/);await b.open();await measure(b,'upgrade','L1a build with its worker');
  state.dir=NEW;await b.open();await measure(b,'upgrade','new build, first load (old worker)');await sleep(1500);await b.open();await measure(b,'upgrade','new build, second load');
  await b.swReady(/v1[2-9]|v[2-9]\d/);await b.open();await measure(b,'upgrade','new build, new worker, HTTP cache still fresh');
  await down();await b.open();await measure(b,'newoff','server gone, new worker, HTTP cache still fresh');
  await b.send('Network.clearBrowserCache');await b.open();await measure(b,'newoff','server gone, new worker, HTTP cache expired','L1b-blank');
  await listen();await b.open();await measure(b,'upgrade','new build online, HTTP cache expired','L1b-blank');}finally{b.close();}},
 async artfail(){state.dir=OLD;const b=await browser();try{await b.open();await b.swReady(/v11/);await b.open();
  state.dir=NEW;state.failArt=true;await b.open();await measure(b,'artfail','new build, images fail, old worker');await b.open();await measure(b,'artfail','new build, images fail, second load');
  await b.send('Network.clearBrowserCache');await b.open();await measure(b,'artfail','new build, images fail, old worker, HTTP cache expired');}finally{state.failArt=false;b.close();}},
 async offline(){state.dir=OLD;const b=await browser();try{await b.open();await b.swReady(/v11/);await b.open();state.dir=NEW;
  await down();await b.open();await measure(b,'offline','server gone, L1a worker offline');await listen();}finally{b.close();}},
 async noart(){state.dir=NEW;state.missingArt=true;const b=await browser();try{await b.open();await measure(b,'noart','new build, images missing');}finally{state.missingArt=false;b.close();}},
 async oldpage(){state.dir=OLD;state.artDir=NEW;const b=await browser();try{await b.open();await measure(b,'oldpage','L1a page (cached HTML), art refetched from the new server','L1a-with-word');}finally{state.artDir=null;b.close();}},
 async old(){state.dir=OLD;const b=await browser();try{await b.open();await measure(b,'old','L1a build, fresh','L1a-with-word');}finally{b.close();}},
};
const down=()=>new Promise(r=>{server.close(()=>r());server.closeAllConnections();});
const listen=()=>new Promise(r=>{server.listen(port||0,'127.0.0.1',()=>{port=server.address().port;r();});});
(async()=>{
 await preflight();
 if(args.includes('--preflight-only')){console.log(`BROWSER OK: ${CHROME} (${CHROME_VERSION})`);process.exit(0);}
 if(args.includes('--label-controls')){
  // Direct controls of labelVisible() in the real browser: every case must be classified as expected.
  const CASES=[
   ['positive: the L1b caption colour','<span class="t" style="color:#ffe08a">ИГРА</span>',true],
   ['positive: half-transparent colour','<span class="t" style="color:rgba(255,224,138,.5)">PLAY</span>',true],
   ['rgba(255,224,138,0): RGB not zero, alpha 0','<span class="t" style="color:rgba(255,224,138,0)">ИГРА</span>',false],
   ['rgb(255 224 138 / 0%) (modern syntax)','<span class="t" style="color:rgb(255 224 138 / 0%)">ИГРА</span>',false],
   ['hsla(45,100%,77%,0)','<span class="t" style="color:hsla(45,100%,77%,0)">ИГРА</span>',false],
   ['color: transparent','<span class="t" style="color:transparent">ИГРА</span>',false],
   ['-webkit-text-fill-color: transparent','<span class="t" style="color:#ffe08a;-webkit-text-fill-color:transparent">ИГРА</span>',false],
   ['own opacity 0','<span class="t" style="color:#ffe08a;opacity:0">ИГРА</span>',false],
   ['ancestor opacity 0','<div style="opacity:0"><button><span class="t" style="color:#ffe08a">ИГРА</span></button></div>',false],
   ['ancestor opacity 0.2 × own 0.2 (effective 0.04)','<div style="opacity:.2"><span class="t" style="color:#ffe08a;opacity:.2">ИГРА</span></div>',false],
   ['ancestor visibility hidden (inherited)','<div style="visibility:hidden"><span class="t" style="color:#ffe08a">ИГРА</span></div>',false],
   ['positive: ancestor visibility hidden, caption visibility visible (painted by CSS)','<div style="visibility:hidden"><span class="t" style="color:#ffe08a;visibility:visible">ИГРА</span></div>',true],
   ['own visibility hidden','<span class="t" style="color:#ffe08a;visibility:hidden">ИГРА</span>',false],
   ['ancestor display none','<div style="display:none"><span class="t" style="color:#ffe08a">ИГРА</span></div>',false],
   ['empty text','<span class="t" style="color:#ffe08a;display:inline-block;width:40px;height:10px"> </span>',false],
   ['zero box','<span class="t" style="color:#ffe08a;display:inline-block;width:0;height:0;overflow:hidden">ИГРА</span>',false],
  ];
  const b=await launch(CHROME,tmp);const rows=[];
  try{
   for(const [name,html,want] of CASES){
    const r=await withTimeout(b.send('Runtime.evaluate',{expression:`(()=>{${LABEL_VISIBLE};document.body.innerHTML=${JSON.stringify(html)};return labelVisible(document.querySelector('.t'));})()`,returnByValue:true}),CDP_MS,'label case');
    const v=r.result.value;rows.push([name,v.visible===want?'OK':'FAIL',`${v.visible?'visible':'hidden'} (${v.why}), expected ${want?'visible':'hidden'}`]);
   }
  }finally{b.close();}
  await sleep(300);try{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:10,retryDelay:200});}catch{}
  console.log('| Label case | Result | Observed |\n|---|---|---|');for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${r[2]} |`);
  const bad=rows.filter(r=>r[1]!=='OK');
  if(bad.length){console.error(`FAIL: ${bad.length} label visibility case(s) misclassified`);process.exit(1);}
  console.log(`PASS: ${rows.length} label visibility cases (${CASES.filter(c=>c[2]).length} positive, ${CASES.filter(c=>!c[2]).length} negative) in ${CHROME_VERSION}`);process.exit(0);
 }
 const watchdog=setTimeout(()=>{console.error(`FAIL: incomplete run, exceeded ${MAX_MS} ms (browser ${CHROME}); not a PASS`);process.exit(1);},MAX_MS);watchdog.unref();
 await listen();
 for(const [name,fn] of Object.entries(S)){try{await fn();}catch(e){results.push({scenario:name,step:'error',id:'-',ok:false,infra:true,captions:'-',label:'-',art:'-',detail:e.message});if(!server.listening)await listen();}}
 await down();await sleep(300);try{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:10,retryDelay:200});}catch(e){console.log('note: temporary files left: '+e.message);}
 console.log('| Scenario | Step | Button | Captions | HTML label | Rendered art |\n|---|---|---|---|---|---|');
 for(const r of results)console.log(`| ${r.scenario} | ${r.step} | ${r.id} | ${r.captions}${r.ok?'':' ✗'} | ${r.label} | ${r.art} |`);
 const bad=results.filter(r=>!r.ok);
 for(const r of bad)console.log(`  ✗ ${r.scenario} / ${r.step} / ${r.id}: ${r.detail}`);
 const what=`new=${NEW_DIR||NEW_REF||'working tree'} old=${OLD_REF.slice(0,7)}, browser ${CHROME_VERSION}`;
 const infra=results.filter(r=>r.infra);
 // Errors of the run itself (browser, DevTools, timeouts) are never a detected defect and never a PASS.
 if(infra.length){console.error(`FAIL: incomplete run, ${infra.length} scenario(s) did not run to the end (${what}): `+infra.map(r=>r.scenario+': '+r.detail).join(' ; '));process.exit(1);}
 if(EXPECT_FAIL){if(bad.length){console.log(`PASS (negative control): ${bad.length} failing measurement(s) detected for ${what}`);process.exit(0);}console.error(`FAIL (negative control): no defect detected for ${what}`);process.exit(1);}
 if(bad.length){console.error(`FAIL: ${bad.length} measurement(s) without exactly one visible caption (${what})`);process.exit(1);}
 console.log(`PASS: exactly one visible caption on both medallions in ${results.length} measurements, ${Object.keys(S).length} scenarios (${what})`);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
