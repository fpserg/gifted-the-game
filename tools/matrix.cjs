// Secondary Inspector, PR #86: labelVisible() of the PR against an independent pixel oracle, in the real game page.
// Not part of the repository. For every CSS case the medallion caption of #splashPlay is rendered over the L1b art;
// oracle "visible" = the pixels of the caption area change when only the paint of the caption TEXT is removed
// (colour, -webkit-text-fill-color, -webkit-text-stroke-color transparent, no text-shadow; the dark backing and the
// layout stay). Verdict of the PR = its own LABEL_VISIBLE
// source, extracted verbatim from scripts/check-medallion-upgrade-browser.cjs of the checkout.
// Usage: node matrix.cjs --root=<checkout> --out=<dir>
'use strict';
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const A=Object.fromEntries(process.argv.slice(2).map(a=>a.replace(/^--/,'').split('=')));
const ROOT=path.resolve(A.root),OUT=path.resolve(A.out),CHROME=A.chrome||'/usr/bin/google-chrome';fs.mkdirSync(path.join(OUT,'cases'),{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// the PR's rule, verbatim (template literal evaluated exactly as the script does)
const src=fs.readFileSync(path.join(ROOT,'scripts/check-medallion-upgrade-browser.cjs'),'utf8');
const m=/const LABEL_VISIBLE=(`[\s\S]*?`);\n/.exec(src);if(!m)throw Error('LABEL_VISIBLE not found');
const LABEL_VISIBLE=eval(m[1]);
const L='#splashPlay .menu-action-fallback',B='#splashPlay',W='.splash-actions';
// [id, description, CSS, what a person sees (documented expectation, the oracle decides)]
const CASES=[
 ['P00','unchanged L1b caption',''],
 ['P01','caption opacity .5',`${L}{opacity:.5}`],
 ['P02','ancestor .5 × caption .5 (effective .25)',`${W}{opacity:.5}${L}{opacity:.5}`],
 ['P03','ancestor .3 × caption .3 (effective .09)',`${W}{opacity:.3}${L}{opacity:.3}`],
 ['P04','ancestor .25 × caption .2 (effective .05, at the threshold)',`${W}{opacity:.25}${L}{opacity:.2}`],
 ['P05','ancestor .2 × caption .2 (effective .04)',`${W}{opacity:.2}${L}{opacity:.2}`],
 ['P06','button opacity .1 × caption .4 (effective .04)',`${B}{opacity:.1}${L}{opacity:.4}`],
 ['P07','colour alpha .1, shadows kept',`${L}{color:rgba(255,224,138,.1)!important}`],
 ['P08','colour alpha 0, shadows removed (M1)',`${L}{color:rgba(255,224,138,0)!important;text-shadow:none!important}`],
 ['V01','colour alpha 0, the existing dark outline and glow kept',`${L}{color:rgba(255,224,138,0)!important}`],
 ['V02','fill transparent, visible -webkit-text-stroke 1px gold, no shadow',`${L}{-webkit-text-fill-color:transparent!important;-webkit-text-stroke:1px #ffe08a;text-shadow:none!important}`],
 ['V03','colour transparent, crisp gold text-shadow copy',`${L}{color:transparent!important;text-shadow:0 0 0 #ffe08a!important}`],
 ['V04','colour transparent, -webkit-text-fill-color gold (fill wins)',`${L}{color:transparent!important;-webkit-text-fill-color:#ffe08a!important}`],
 ['V05','colour gold, fill transparent, stroke transparent, no shadow',`${L}{-webkit-text-fill-color:transparent!important;-webkit-text-stroke:1px transparent;text-shadow:none!important}`],
 ['V06','colour alpha .02 + visible stroke 1.5px gold',`${L}{color:rgba(255,224,138,.02)!important;-webkit-text-stroke:1.5px #ffe08a;text-shadow:none!important}`],
 ['V07','gradient text: background-clip:text, fill transparent',`${L}{background:linear-gradient(#fff3c4,#e0a83a)!important;-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}`,'background:none!important;'],
 ['H01','ancestor filter: opacity(0)',`${W}{filter:opacity(0)}`],
 ['H02','caption filter: opacity(0)',`${L}{filter:opacity(0)}`],
 ['H03','caption clip-path: inset(50%)',`${L}{clip-path:inset(50%)}`],
 ['H04','opaque layer over the caption (button ::after, z-index)',`${B}{position:relative}${B}::after{content:"";position:absolute;inset:0;border-radius:50%;background:#123;z-index:5}`],
 ['H05','button visibility hidden, caption visibility visible',`${B}{visibility:hidden}${L}{visibility:visible!important}`],
 ['H06','caption transform: scale(0)',`${L}{transform:scale(0)}`],
 ['H08','ancestor filter: opacity(.3) × caption opacity .2 (effective .06)',`${W}{filter:opacity(.3)}${L}{opacity:.2}`],
 ['H07','caption moved outside a clipping button',`${B}{overflow:hidden}${L}{position:relative;left:400px}`],
];
const server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
 if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}
 const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json'};res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);});
function cdpPipe(wr,rd){let id=0,buf='';const pending=new Map();rd.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.rej(new Error(m.error.message)):p.res(m.result);}}});
 return (method,params={},sessionId)=>new Promise((res,rej)=>{const i=++id;pending.set(i,{res,rej});wr.write(JSON.stringify({id:i,method,params,...(sessionId?{sessionId}:{})})+'\0');});}
// PNG decode via the browser itself is not needed: compare raw RGBA from a canvas-free path -> use Page.captureScreenshot as PNG and decode with zlib
const zlib=require('node:zlib');
function decodePNG(buf){let o=8,w,h,data=[];while(o<buf.length){const len=buf.readUInt32BE(o),type=buf.toString('ascii',o+4,o+8),d=buf.subarray(o+8,o+8+len);
  if(type==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);if(d[8]!==8||(d[9]!==6&&d[9]!==2))throw Error('png format');var ch=d[9]===6?4:3;}
  else if(type==='IDAT')data.push(d);else if(type==='IEND')break;o+=12+len;}
 const raw=zlib.inflateSync(Buffer.concat(data)),bpp=ch,stride=w*bpp,out=Buffer.alloc(w*h*bpp);let prev=Buffer.alloc(stride);
 for(let y=0;y<h;y++){const f=raw[y*(stride+1)],line=raw.subarray(y*(stride+1)+1,(y+1)*(stride+1)),cur=Buffer.alloc(stride);
  for(let x=0;x<stride;x++){const a=x>=bpp?cur[x-bpp]:0,b=prev[x],c=x>=bpp?prev[x-bpp]:0;let v=line[x];
   if(f===1)v+=a;else if(f===2)v+=b;else if(f===3)v+=(a+b)>>1;else if(f===4){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?b:c;}cur[x]=v&255;}
  cur.copy(out,y*stride);prev=cur;}
 return {w,h,ch,px:out};}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}/index.html`;
 const ud=fs.mkdtempSync(path.join(os.tmpdir(),'m86-'));
 const c=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',`--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const send=cdpPipe(c.stdio[3],c.stdio[4]);const ver=(await send('Browser.getVersion')).product;
 const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await send('Target.attachToTarget',{targetId,flatten:true});
 await send('Page.enable',{},s);await send('Runtime.enable',{},s);
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},s);
 await send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',acceptLanguage:'ru-RU,ru'},s);
 const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 await send('Page.navigate',{url},s);
 for(let i=0;i<200;i++){try{if(await ev(`!!document.getElementById('splashPlay')&&document.getElementById('splashPlay').classList.contains('art-ready')&&document.getElementById('firstBattle').classList.contains('art-ready')`))break;}catch{}await sleep(100);}
 await sleep(800);
 // disable animations/transitions so both screenshots are comparable
 await ev(`(()=>{const st=document.createElement('style');st.textContent='*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}';document.head.appendChild(st);})()`);
 const rect=await ev(`(()=>{const b=document.querySelector('#splashPlay').getBoundingClientRect();return {x:b.left-4,y:b.top-4,w:b.width+8,h:b.height+8};})()`);
 const clip={x:Math.max(0,rect.x),y:Math.max(0,rect.y),width:rect.w,height:rect.h,scale:1};
 const snap=async()=>{await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');const {data}=await send('Page.captureScreenshot',{format:'png',clip},s);return Buffer.from(data,'base64');};
 const rows=[];
 for(const [id,desc,css,killExtra] of CASES){
  await ev(`(()=>{let st=document.getElementById('__case');if(!st){st=document.createElement('style');st.id='__case';document.head.appendChild(st);}st.textContent=${JSON.stringify(css)};let h=document.getElementById('__hide');if(h)h.remove();})()`);
  const rule=await ev(`(()=>{${LABEL_VISIBLE};return labelVisible(document.querySelector(${JSON.stringify(L)}));})()`);
  const a=await snap();
  await ev(`(()=>{const h=document.createElement('style');h.id='__hide';h.textContent=${JSON.stringify(L+','+L+' *{color:transparent!important;-webkit-text-fill-color:transparent!important;-webkit-text-stroke-color:transparent!important;text-shadow:none!important;'+(killExtra||'')+'}')};document.head.appendChild(h);})()`);
  const b=await snap();
  const A_=decodePNG(a),B_=decodePNG(b);let changed=0,maxd=0;
  for(let i=0;i<A_.px.length;i+=A_.ch){const d=Math.max(Math.abs(A_.px[i]-B_.px[i]),Math.abs(A_.px[i+1]-B_.px[i+1]),Math.abs(A_.px[i+2]-B_.px[i+2]));if(d>maxd)maxd=d;if(d>24)changed++;}
  const oracle=changed>=20;
  fs.writeFileSync(path.join(OUT,'cases',`${id}-shown.png`),a);fs.writeFileSync(path.join(OUT,'cases',`${id}-caption-hidden.png`),b);
  const agree=oracle===rule.visible;
  rows.push({id,desc,css,rule:rule.visible,why:rule.why,oracle,changedPx:changed,maxDelta:maxd,agree});
  console.log(`${agree?'agree   ':'MISMATCH'} ${id} rule=${rule.visible?'visible':'hidden '} pixels=${oracle?'visible':'hidden '} (${String(changed).padStart(5)} px Δ>24, max Δ ${String(maxd).padStart(3)})  ${desc}  [${rule.why}]`);
 }
 await ev(`document.getElementById('__case').textContent='';(document.getElementById('__hide')||{remove(){}}).remove()`);
 fs.writeFileSync(path.join(OUT,'matrix.json'),JSON.stringify({head:A.head||null,browser:ver,viewport:'390x844@2',rows},null,1));
 console.log(`${ver}: ${rows.filter(r=>r.agree).length}/${rows.length} cases agree; mismatches: ${rows.filter(r=>!r.agree).map(r=>r.id).join(', ')||'none'}`);
 try{await send('Browser.close');}catch{}await sleep(300);c.kill('SIGKILL');server.close();fs.rmSync(ud,{recursive:true,force:true});process.exit(0);
})().catch(e=>{console.error('ERROR',e);process.exit(3);});
