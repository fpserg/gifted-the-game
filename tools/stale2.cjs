// SI own PWA probe: install build A, serve build B at the same origin, update + reload; report what CSS the page actually uses.
'use strict';const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const [A,B,OUT]=process.argv.slice(2);const sha=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,16);let ROOT=A;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T={'.ttf':'font/ttf','.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json'};
const server=http.createServer((q,s)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);s.end();return;}s.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});s.end(fs.readFileSync(f));});
function cdp(wr,rd){let id=0,buf='';const pend=new Map();rd.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}}});
 return (method,params={},s)=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});wr.write(JSON.stringify({id:i,method,params,...(s?{sessionId:s}:{})})+'\0');});}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;const ud=fs.mkdtempSync(path.join(os.tmpdir(),'si-pwa-'));
 const c=spawn('/usr/bin/google-chrome',['--headless=new','--disable-gpu','--no-first-run','--no-proxy-server',`--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const send=cdp(c.stdio[3],c.stdio[4]);const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await send('Target.attachToTarget',{targetId,flatten:true});
 await send('Page.enable',{},s);await send('Runtime.enable',{},s);await send('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:2,mobile:true},s);
 const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const load=async()=>{await send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html`},s);for(let i=0;i<100&&!(await ev("document.readyState==='complete'&&!!document.getElementById('splashPlay')").catch(()=>false));i++)await sleep(100);};
 const state=`(async()=>{const ks=await caches.keys();const css=[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.getAttribute('href'));
  const t=await (await fetch(css[0])).text();const reg=await navigator.serviceWorker.getRegistration();
  // live rule: the dense-portrait lane gap rule as loaded in the page's stylesheet
  let rule='';for(const sh of document.styleSheets){try{for(const r of sh.cssRules){if(r.media&&/max-height: 760px/.test(r.media.mediaText))for(const x of r.cssRules)if(/nth-child\\(3\\)\\) \\.lane/.test(x.selectorText))rule=x.cssText;}}catch(e){}}
  const entries=[];for(const k of ks){const c=await caches.open(k);for(const rq of await c.keys()){const b=await (await c.match(rq)).arrayBuffer();const d=await crypto.subtle.digest('SHA-256',b);entries.push([k,new URL(rq.url).pathname+new URL(rq.url).search,[...new Uint8Array(d)].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('')]);}}
  const scripts=[...document.scripts].map(x=>x.getAttribute('src')).filter(Boolean);
  return {caches:ks,cssHref:css,cssText:t,rule,entries,scripts,controller:!!navigator.serviceWorker.controller,waiting:!!(reg&&reg.waiting),installing:!!(reg&&reg.installing)};})()`;
 const out={};
 await load();await ev(`(async()=>{await navigator.serviceWorker.ready;for(let i=0;i<100&&!navigator.serviceWorker.controller;i++)await new Promise(q=>setTimeout(q,100));return 1})()`);await load();
 await ev(`(()=>{localStorage.setItem('gifted-tutorial-v1','done');localStorage.setItem('tutorialCompleted','true');localStorage.setItem('gifted-lang','en');return 1})()`);await load();
 let a=await ev(state);out.installed={caches:a.caches,css:a.cssHref,cssSha:sha(a.cssText),rule:a.rule,controller:a.controller};
 ROOT=B;await load();await ev(`(async()=>{const r=await navigator.serviceWorker.getRegistration();try{await r.update();}catch(e){}return 1})()`);await sleep(4000);await load();await sleep(500);await load();
 a=await ev(state);out.afterUpdate={caches:a.caches,css:a.cssHref,cssSha:sha(a.cssText),rule:a.rule,controller:a.controller,waiting:a.waiting,installing:a.installing,scripts:a.scripts};
 // every cached entry must equal the byte content of build B (no mixed shell)
 const fileSha=(root,p)=>{let f=p.split('?')[0];if(f.endsWith('/'))f+='index.html';const fp=path.join(root,f);return fs.existsSync(fp)?sha(fs.readFileSync(fp)):'missing';};
 out.afterUpdate.mixed=a.entries.filter(([k,u,h])=>h!==fileSha(B,u)).map(e=>e.join(' '));out.afterUpdate.nEntries=a.entries.length;
 // offline reload: stop serving, reload, page still works with B's stylesheet
 ROOT='/nonexistent';await load();const off=await ev(`(async()=>{const css=[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.getAttribute('href'));const t=await (await fetch(css[0])).text();return {css,len:t.length,t:t,play:!!document.getElementById('splashPlay')};})()`);
 const prog=await ev(`({t1:localStorage.getItem('gifted-tutorial-v1'),t2:localStorage.getItem('tutorialCompleted'),lang:localStorage.getItem('gifted-lang'),LANG:typeof LANG!=='undefined'?LANG:null,splashEn:(document.getElementById('splashPlay')||{}).getAttribute&&document.getElementById('splashPlay').getAttribute('aria-label'),noRecommend:!document.querySelector('.menu-recommendation')})`);out.progress=prog;
 out.offline={css:off.css,cssSha:sha(off.t),play:off.play};
 out.files={A_css:sha(fs.readFileSync(path.join(A,'styles.css'))),B_css:sha(fs.readFileSync(path.join(B,'styles.css'))),A_sw:sha(fs.readFileSync(path.join(A,'service-worker.js'))),B_sw:sha(fs.readFileSync(path.join(B,'service-worker.js')))};
 out.usesNewCss=out.afterUpdate.cssSha===out.files.B_css&&out.offline.cssSha===out.files.B_css&&out.offline.play&&out.afterUpdate.mixed.length===0;out.staleOldCss=out.afterUpdate.cssSha===out.files.A_css&&out.files.A_css!==out.files.B_css;
 console.log(JSON.stringify(out,null,1));fs.writeFileSync(OUT,JSON.stringify(out,null,1));c.kill();server.close();process.exit(0);})().catch(e=>{console.error(e.stack);process.exit(1);});
