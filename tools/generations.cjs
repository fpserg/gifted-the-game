// Secondary Inspector, PR #84: independent check of mixed generations (not part of the repository).
// The generation of every rendered medallion layer is identified by the SHA-256 of the bytes the page actually
// received (Page.getResourceContent), not by pixels. A caption = the HTML label if rendered + every rendered
// layer whose bytes are the L1a art with the baked word. Exactly one caption per button is required.
// Usage: node generations.cjs --new=<dir> --old=<dir> --out=<dir> [--chrome=/usr/bin/google-chrome] [--tag=name]
'use strict';
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const A=Object.fromEntries(process.argv.slice(2).map(a=>a.replace(/^--/,'').split('=')));
const NEW=path.resolve(A.new),OLD=path.resolve(A.old),OUT=path.resolve(A.out),CHROME=A.chrome||'/usr/bin/google-chrome',TAG=A.tag||'run';
fs.mkdirSync(OUT,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const KNOWN={'f154e0556349bef3ba05e991ef8335a8c357360a69241b5ab0d4a2badb7a9c4d':'L1a-game(word)','3a4713a1':'L1a-tutorial(word)',
 '1d43b9fa173c7ad3f970c4bfa01aff115d07e5f86b3c7cfb0dc8cbd6c69fb115':'L1b-game(blank)','f8db88bfb8c018859626abb3b4d140b04f93479eb94a61dc4086258d7b68ad88':'L1b-tutorial(blank)'};
const gen=h=>{for(const [k,v] of Object.entries(KNOWN))if(h.startsWith(k))return v;return 'unknown:'+h.slice(0,12);};
// ---------- server like GitHub Pages: max-age=600 + ETag; switchable roots per path ----------
let route=p=>NEW,swAllowed=true,up=true;
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');let p=decodeURIComponent(u.pathname);if(p.endsWith('/'))p+='index.html';
 if(p==='/service-worker.js'&&!swAllowed){res.writeHead(404);res.end();return;}
 const root=route(p),f=path.join(root,p);
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404);res.end();return;}
 const body=fs.readFileSync(f),etag='"'+crypto.createHash('sha1').update(body).digest('hex')+'"';
 if(req.headers['if-none-match']===etag){res.writeHead(304,{ETag:etag,'Cache-Control':'max-age=600'});res.end();return;}
 res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'max-age=600',ETag:etag});res.end(body);
});
const start=()=>new Promise(r=>server.listen(PORT,'127.0.0.1',r));let PORT=0;
const stop=()=>new Promise(r=>{up=false;server.close(()=>r());server.closeAllConnections();});
// ---------- CDP over a pipe ----------
function cdpPipe(wr,rd){let id=0,buf='';const pending=new Map();
 rd.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.rej(new Error(m.error.message)):p.res(m.result);}}});
 return {send:(method,params={},sessionId)=>new Promise((res,rej)=>{const i=++id;pending.set(i,{res,rej});wr.write(JSON.stringify({id:i,method,params,...(sessionId?{sessionId}:{})})+'\0');})};}
async function browser(){
 const ud=fs.mkdtempSync(path.join(os.tmpdir(),'g84-'));
 const c=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',`--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const cdp=cdpPipe(c.stdio[3],c.stdio[4]);const ver=(await cdp.send('Browser.getVersion')).product;
 const {targetId}=await cdp.send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await cdp.send('Target.attachToTarget',{targetId,flatten:true});
 for(const d of ['Page.enable','Runtime.enable','Network.enable'])await cdp.send(d,{},s);
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},s);
 await cdp.send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',acceptLanguage:'ru-RU,ru'},s);
 const ev=async e=>{const r=await cdp.send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const until=async(e,ms=20000)=>{const t=Date.now();while(Date.now()-t<ms){try{if(await ev(e))return true;}catch{}await sleep(100);}return false;};
 return {ver,cdp,s,ev,until,close:async()=>{try{await cdp.send('Browser.close');}catch{}await sleep(300);c.kill('SIGKILL');fs.rmSync(ud,{recursive:true,force:true});}};
}
const URL0=()=>`http://127.0.0.1:${server.address().port}/index.html`;
const rows=[];let shotN=0;
async function measure(B,scenario,step){
 const ok=await B.until(`!!document.getElementById('splashPlay')&&[...document.querySelectorAll('.menu-action img')].every(i=>i.complete)`,15000);
 await sleep(700);// art-ready, transitions
 const layers=await B.ev(`[...document.querySelectorAll('.menu-action')].map(b=>{
  const vis=e=>{for(let x=e;x;x=x.parentElement){const c=getComputedStyle(x);if(c.display==='none'||c.visibility==='hidden'||+c.opacity===0)return false;}const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
  const lab=b.querySelector('.menu-action-fallback'),lc=getComputedStyle(lab);const col=lc.color.match(/[\\d.]+/g).map(Number);
  const labelShown=vis(lab)&&(col[3]===undefined||col[3]>0.05)&&lab.textContent.trim().length>0;
  const img=b.querySelector('img');const imgShown=!!img&&vis(img)&&img.naturalWidth>0;
  const bg=getComputedStyle(b).backgroundImage,m=/url\\("?(.*?)"?\\)/.exec(bg);
  return {id:b.id,label:labelShown?lab.textContent.trim():null,img:imgShown?img.currentSrc:null,bg:m&&vis(b)?m[1]:null,artReady:b.classList.contains('art-ready'),artLoaded:b.classList.contains('art-loaded')};})`);
 const {frameTree}=await B.cdp.send('Page.getResourceTree',{},B.s);const fid=frameTree.frame.id;
 const bytes=async u=>{try{const r=await B.cdp.send('Page.getResourceContent',{frameId:fid,url:u},B.s);return gen(crypto.createHash('sha256').update(Buffer.from(r.content,r.base64Encoded?'base64':'utf8')).digest('hex'));}catch(e){return 'unavailable';}};
 for(const l of layers){l.imgGen=l.img?await bytes(l.img):null;l.bgGen=l.bg?await bytes(l.bg):null;
  l.captions=(l.label?1:0)+(l.imgGen&&/word/.test(l.imgGen)?1:0)+(l.bgGen&&/word/.test(l.bgGen)?1:0);
  const unknown=[l.imgGen,l.bgGen].some(g=>g&&!/L1/.test(g));l.ok=ok&&!unknown&&l.captions===1;}
 const css=await B.ev(`[...document.styleSheets].map(s=>s.href&&new URL(s.href).search).join(' ')`),ctrl=await B.ev(`!!navigator.serviceWorker&&!!navigator.serviceWorker.controller`);
 const {data}=await B.cdp.send('Page.captureScreenshot',{format:'png',clip:{x:0,y:540,width:390,height:304,scale:1}},B.s);
 const file=`${TAG}-${String(++shotN).padStart(2,'0')}-${scenario}-${step.replace(/[^a-z0-9]+/gi,'_')}.png`;fs.writeFileSync(path.join(OUT,file),Buffer.from(data,'base64'));
 for(const l of layers){rows.push({scenario,step,css,controlled:ctrl,file,...l});console.log(`${l.ok?'ok  ':'BAD '}${scenario.padEnd(8)} ${step.padEnd(44)} ${l.id.padEnd(11)} captions=${l.captions} label=${l.label||'-'} img=${l.imgGen||'-'} bg=${l.bgGen||'-'} css=${css} sw=${ctrl}`);}
}
const go=async(B,u)=>{await B.cdp.send('Page.navigate',{url:u||URL0()},B.s);};
const reload=async B=>{await B.cdp.send('Page.reload',{},B.s);};
(async()=>{
 await start();PORT=server.address().port;let B;
 // cold: fresh browser, new build
 route=()=>NEW;swAllowed=true;B=await browser();console.log('browser',B.ver);await go(B);await measure(B,'cold','new build');await B.close();
 // http: L1a without a worker, then the new build from the server with the L1a art fresh in the HTTP cache
 route=()=>OLD;swAllowed=false;B=await browser();await go(B);await measure(B,'http','L1a, no worker');
 route=()=>NEW;await reload(B);await measure(B,'http','new build, reload');await go(B);await measure(B,'http','new build, navigation');await B.close();
 // upgrade: L1a with its worker, then the new build
 route=()=>OLD;swAllowed=true;B=await browser();await go(B);await B.until(`navigator.serviceWorker.ready.then(()=>true)`);await reload(B);await B.until(`!!navigator.serviceWorker.controller`);
 await measure(B,'upgrade','L1a with worker');
 route=()=>NEW;await reload(B);await measure(B,'upgrade','new build, first load');
 await reload(B);await measure(B,'upgrade','new build, second load');
 await B.until(`caches.keys().then(k=>k.includes('game-of-gifts-v12-l1b')&&k.length===1)`,20000);await reload(B);await measure(B,'upgrade','new worker active');
 // newoff: server gone with the new worker
 await stop();await reload(B);await measure(B,'newoff','server gone, new worker');await B.close();
 await new Promise(r=>{up=true;server.listen(PORT,'127.0.0.1',r);});
 // oldpage: L1a HTML/CSS/JS with art from the new server
 route=p=>p.startsWith('/assets/')?NEW:OLD;swAllowed=false;B=await browser();await go(B);await measure(B,'oldpage','L1a page, art from new server');await B.close();
 // noart: new build, no medallion art at all
 route=p=>/menu-(game|tutorial)/.test(p)?'/nonexistent':NEW;B=await browser();await go(B);await measure(B,'noart','new build, art missing');await B.close();
 // old: L1a build
 route=()=>OLD;swAllowed=true;B=await browser();await go(B);await measure(B,'old','L1a build');await B.close();
 server.close();
 fs.writeFileSync(path.join(OUT,TAG+'-rows.json'),JSON.stringify(rows,null,1));
 const bad=rows.filter(r=>!r.ok);console.log(`${bad.length?'FAIL':'PASS'}: ${rows.length-bad.length}/${rows.length} measurements with exactly one caption (${TAG})`);process.exit(bad.length?1:0);
})().catch(e=>{console.error('ERROR',e);process.exit(3);});
