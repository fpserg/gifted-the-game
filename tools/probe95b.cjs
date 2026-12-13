// Secondary Inspector, PR #95 (UI-A): generic scenario probe — loads a tree, starts a match, runs a scenario
// script (JS in page), returns its JSON result and saves a screenshot.
// Measures, on the splash and in a match at 390x844 RU, the document scrollWidth (what M-OVERFLOW reads), the
// body scrollWidth and the visible elements whose box extends past the right edge; saves screenshots.
// Usage: node clip-probe.cjs --root=<tree> --out=<dir> --tag=<name> [--w=390 --h=844]
'use strict';
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const A=Object.fromEntries(process.argv.slice(2).map(a=>a.replace(/^--/,'').split('=')));
const ROOT=path.resolve(A.root),OUT=path.resolve(A.out),W=+(A.w||390),H=+(A.h||844);fs.mkdirSync(OUT,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
 if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}
 const T={'.ttf':'font/ttf','.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json'};res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
function cdp(wr,rd){let id=0,buf='';const pend=new Map();rd.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}}});
 return (method,params={},s)=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});wr.write(JSON.stringify({id:i,method,params,...(s?{sessionId:s}:{})})+'\0');});}
const PROBE=`(()=>{const vw=innerWidth,de=document.scrollingElement||document.documentElement;const out=[];
 for(const e of document.querySelectorAll('body *')){const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')continue;const r=e.getBoundingClientRect();if(!(r.width>0&&r.height>0))continue;
  if(r.right>vw+1&&r.top<innerHeight&&r.bottom>0)out.push((e.id?'#'+e.id:e.tagName.toLowerCase()+(typeof e.className==='string'&&e.className?'.'+e.className.split(' ')[0]:''))+' right='+Math.round(r.right));}
 return {innerWidth:vw,docScrollWidth:de.scrollWidth,bodyScrollWidth:document.body.scrollWidth,bodyOverflowX:getComputedStyle(document.body).overflowX,beyondRight:out.length,examples:out.slice(0,6)};})()`;
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const ud=fs.mkdtempSync(path.join(os.tmpdir(),'probe95-'));
 const c=spawn('/usr/bin/google-chrome',['--headless=new','--disable-gpu','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',`--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const send=cdp(c.stdio[3],c.stdio[4]);const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await send('Target.attachToTarget',{targetId,flatten:true});
 await send('Page.enable',{},s);await send('Runtime.enable',{},s);await send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:2,mobile:true},s);
 if(A.sa){const [t,r,b,l]=A.sa.split(',').map(Number);await send('Emulation.setSafeAreaInsetsOverride',{insets:{top:t,right:r,bottom:b,left:l}},s);}
 await send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',acceptLanguage:(A.lang==='en'?'en-US,en':'ru-RU,ru')},s);
 await send('Page.addScriptToEvaluateOnNewDocument',{source:'(()=>{let x=20261204;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);})();'},s);
 const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/index.html`},s);
 for(let i=0;i<100&&!(await ev("!!document.getElementById('splashPlay')").catch(()=>false));i++)await sleep(100);
 await ev(`localStorage.setItem('gifted-lang',${JSON.stringify(A.lang||'ru')})`);await send('Page.reload',{},s);await sleep(300);
 for(let i=0;i<100&&!(await ev("!!document.getElementById('splashPlay')").catch(()=>false));i++)await sleep(100);await sleep(500);
 await ev("document.fonts.ready.then(()=>1)");
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5},s);
 const script=fs.readFileSync(A.script,'utf8');let res=await ev(script);await sleep(250);
 if(A.after){const tap=async(x,y)=>{await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1,radiusX:3,radiusY:3}]},s);await sleep(40);await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]},s);await sleep(160);};
  const swipe=async(x0,y0,x1,y1,steps=10)=>{await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x0,y:y0,id:1}]},s);for(let i=1;i<=steps;i++){await sleep(16);await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x0+(x1-x0)*i/steps,y:y0+(y1-y0)*i/steps,id:1}]},s);}await sleep(30);await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]},s);await sleep(200);};
  const key=async(k,code,kc)=>{await send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code,windowsVirtualKeyCode:kc,text:k===' '?' ':(k==='Enter'?'\r':'')},s);await send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code,windowsVirtualKeyCode:kc},s);await sleep(120);};
  const shot=async name=>fs.writeFileSync(path.join(OUT,A.tag+'-'+name+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).data,'base64'));
  const metrics=async(w,h)=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:true},s);await sleep(400);};
  res={setup:res,after:await require(path.resolve(A.after))({send,s,ev,sleep,tap,swipe,key,shot,metrics,W,H,A})};}
 const shot=Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).data,'base64');fs.writeFileSync(path.join(OUT,A.tag+'.png'),shot);
 console.log(A.tag,JSON.stringify(res));fs.writeFileSync(path.join(OUT,A.tag+'.json'),JSON.stringify(res,null,1));
 try{await send('Browser.close');}catch{}await sleep(200);c.kill('SIGKILL');server.close();fs.rmSync(ud,{recursive:true,force:true});process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
