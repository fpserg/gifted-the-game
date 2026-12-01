// Secondary Inspector, PR #83 (L1a) — independent mobile acceptance in a local headless Chrome.
// Not part of the repository. The PR checkout is served read-only over http://127.0.0.1 (secure context for the
// service worker); the browser cannot resolve any other host. Usage:
//   node mobile.cjs --root=<checkout> --out=<dir> [--chrome=/usr/bin/google-chrome] [--only=walk|lang|pwa]
'use strict';
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const A=Object.fromEntries(process.argv.slice(2).map(a=>a.replace(/^--/,'').split('=')));
let ROOT=path.resolve(A.root);const BASE=A.base?path.resolve(A.base):null;const OUT=path.resolve(A.out),CHROME=A.chrome||'/usr/bin/google-chrome',ONLY=A.only||'all';
fs.mkdirSync(path.join(OUT,'shots'),{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ALLVP={'390x844':{id:'390x844',width:390,height:844},'360x740':{id:'360x740',width:360,height:740},'320x568':{id:'320x568',width:320,height:568},'844x390':{id:'844x390',width:844,height:390}};
const VIEWPORTS=(A.vps||'390x844,360x740,320x568,844x390').split(',').map(k=>ALLVP[k]);
const DSF=2;// CSS layout is defined by the CSS viewport; DSF only changes raster density (2 keeps screenshots small)
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const SEED=A.seed?+A.seed:null;
const results={head:null,chrome:null,startedAt:new Date().toISOString(),walks:[],lang:[],pwa:null,errors:[]};

// ---------- static server (read-only), request log ----------
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
let serverUp=true;const reqLog=[];
const bytesLog=[];
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');let p=decodeURIComponent(u.pathname);if(p.endsWith('/'))p+='index.html';
 reqLog.push(p);
 const f=path.join(ROOT,p);if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});bytesLog.push([p+u.search,fs.statSync(f).size]);fs.createReadStream(f).pipe(res);
});

// ---------- CDP over a pipe ----------
function cdpPipe(wr,rd){let id=0,buf='';const pending=new Map(),listeners=[];
 rd.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);
  if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.rej(new Error(m.error.message)):p.res(m.result);}else if(m.method)listeners.forEach(f=>f(m));}});
 return {send:(method,params={},sessionId)=>new Promise((res,rej)=>{const i=++id;pending.set(i,{res,rej});wr.write(JSON.stringify({id:i,method,params,...(sessionId?{sessionId}:{})})+'\0');}),on:f=>listeners.push(f)};}
async function launch(userDir){
 const chrome=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  `--user-data-dir=${userDir}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe']});
 let stderr='';chrome.stderr.on('data',d=>{stderr+=d;});
 const cdp=cdpPipe(chrome.stdio[3],chrome.stdio[4]);
 const ver=await cdp.send('Browser.getVersion');results.chrome=ver.product;
 return {chrome,cdp,close:async()=>{const ex=new Promise(r=>chrome.once('exit',r));try{await Promise.race([cdp.send('Browser.close'),sleep(3000)]);}catch{}await Promise.race([ex,sleep(5000)]);if(chrome.exitCode===null)chrome.kill();await ex;}};
}
async function openPage(b,vp,deviceLang){
 const {targetId}=await b.cdp.send('Target.createTarget',{url:'about:blank'});
 const {sessionId:s}=await b.cdp.send('Target.attachToTarget',{targetId,flatten:true});
 const errors=[];
 b.cdp.on(m=>{if(m.sessionId!==s)return;if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value??a.description).join(' '));
  if(m.method==='Log.entryAdded'&&m.params.entry.level==='error'&&!/favicon/.test(m.params.entry.url||''))errors.push('log: '+m.params.entry.text+' '+(m.params.entry.url||''));});
 for(const d of ['Runtime.enable','Page.enable','Log.enable','Network.enable'])await b.cdp.send(d,{},s);
 await b.cdp.send('Emulation.setDeviceMetricsOverride',{width:vp.width,height:vp.height,deviceScaleFactor:DSF,mobile:true,screenOrientation:vp.width>vp.height?{type:'landscapePrimary',angle:90}:{type:'portraitPrimary',angle:0}},s);
 await b.cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5},s);
 await b.cdp.send('Emulation.setUserAgentOverride',{userAgent:UA,acceptLanguage:deviceLang,platform:'iPhone'},s);
 try{await b.cdp.send('Emulation.setLocaleOverride',{locale:deviceLang.split(',')[0]},s);}catch{}
 if(SEED!==null)await b.cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{let x=${SEED}>>>0;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);})();`},s);
 const ev=async(expression)=>{const r=await b.cdp.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s);
  if(r.exceptionDetails)throw new Error(`page: ${r.exceptionDetails.exception?.description||r.exceptionDetails.text}`);return r.result.value;};
 const until=async(expr,ms=30000)=>{const t=Date.now();while(Date.now()-t<ms){try{if(await ev(expr))return;}catch{}await sleep(50);}throw new Error(`timeout waiting for ${expr}`);};
 // real touch taps at the element centre (tests hit-testing as well as handlers)
 const unreachable=[];
 const tap=async sel=>{const r=await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'nearest',inline:'nearest'});const b=e.getBoundingClientRect();
   const x=b.left+b.width/2,y=b.top+b.height/2,h=document.elementFromPoint(x,y);return {x,y,hit:!!h&&(h===e||e.contains(h)),w:b.width,h:b.height};})()`);
  if(!r)return false;if(!r.hit){unreachable.push(sel);return {blocked:sel};}
  await b.cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x,y:r.y}]},s);await b.cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]},s);await sleep(60);return true;};
 const shot=async(name)=>{const {data}=await b.cdp.send('Page.captureScreenshot',{format:'png'},s);const f=path.join(OUT,'shots',name+'.png');fs.writeFileSync(f,Buffer.from(data,'base64'));return path.basename(f);};
 const ax=async()=>{const {nodes}=await b.cdp.send('Accessibility.getFullAXTree',{},s);
  return nodes.filter(n=>!n.ignored&&['button','link','img','image','checkbox','radio','textbox','combobox'].includes(n.role?.value)&&!(n.name?.value||'').trim()).map(n=>`${n.role.value}#${n.backendDOMNodeId}`);};
 const force=async sel=>{const t=await tap(sel);if(t===true)return true;await ev(`document.querySelector(${JSON.stringify(sel)}).click()`);await sleep(80);return 'forced';};
 return {s,ev,until,tap,force,unreachable,shot,ax,errors,nav:url=>b.cdp.send('Page.navigate',{url},s),reload:()=>b.cdp.send('Page.reload',{ignoreCache:false},s)};
}

// ---------- in-page audit ----------
const AUDIT=`((lang)=>{
 const W=innerWidth,H=innerHeight,out={lang:document.documentElement.lang,docOverflowX:document.documentElement.scrollWidth>W+1,offscreen:[],clipped:[],tinyText:[],smallTargets:[],leaks:[],placeholders:[],lowContrast:[],overlay:!document.getElementById('ov').classList.contains('hide')};
 const vis=e=>{const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
 const scroller=e=>{for(let p=e.parentElement;p;p=p.parentElement){const cs=getComputedStyle(p);if(/(auto|scroll)/.test(cs.overflowX+cs.overflowY))return p;}return null;};
 const label=e=>(e.id?'#'+e.id:e.tagName.toLowerCase())+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\\s+/).slice(0,2).join('.'):'')+' «'+(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\\s+/g,' ').slice(0,40)+'»';
 const ownText=e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
 const hidden=e=>e.closest('#app')&&out.overlay&&!document.getElementById('ov').contains(e);// page behind an open dialog
 const all=[...document.querySelectorAll('body *')].filter(e=>!['SCRIPT','STYLE','svg','path'].includes(e.tagName)&&vis(e));
 for(const e of all){
  if(hidden(e))continue;
  const r=e.getBoundingClientRect(),cs=getComputedStyle(e),sc=scroller(e);
  const txt=ownText(e)||/^(BUTTON|A)$/.test(e.tagName)||e.getAttribute('role')==='button';
  if(txt&&!sc&&(r.right>W+1||r.left<-1)&&cs.position!=='fixed')out.offscreen.push(label(e)+' ['+Math.round(r.left)+'..'+Math.round(r.right)+']');
  if(ownText(e)){
   const clipX=e.scrollWidth>e.clientWidth+1&&/(hidden|clip)/.test(cs.overflowX),clipY=e.scrollHeight>e.clientHeight+1&&/(hidden|clip)/.test(cs.overflowY);
   const ell=cs.textOverflow==='ellipsis'&&e.scrollWidth>e.clientWidth+1,clamp=cs.webkitLineClamp&&cs.webkitLineClamp!=='none'&&e.scrollHeight>e.clientHeight+1;
   if(clipX||clipY||ell||clamp)out.clipped.push(label(e)+(ell?' [ellipsis]':clamp?' [line-clamp]':' [overflow]'));
   const fs=parseFloat(cs.fontSize);if(fs<10)out.tinyText.push(label(e)+' '+fs+'px');
   // contrast on a solid background (skips text over images/gradients)
   let bg=null;for(let p=e;p;p=p.parentElement){const c=getComputedStyle(p);if(c.backgroundImage!=='none'){bg=null;break;}const m=c.backgroundColor.match(/rgba?\\(([^)]+)\\)/);if(m){const v=m[1].split(',').map(Number);if((v[3]??1)>0.95){bg=v;break;}}}
   const fg=cs.color.match(/rgba?\\(([^)]+)\\)/);if(bg&&fg){const f=fg[1].split(',').map(Number);
    const L=v=>{const c=v.slice(0,3).map(x=>{x/=255;return x<=0.03928?x/12.92:((x+0.055)/1.055)**2.4;});return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];};
    const a=L(f),b2=L(bg),ratio=(Math.max(a,b2)+0.05)/(Math.min(a,b2)+0.05),large=fs>=24||(fs>=18.66&&+cs.fontWeight>=700);
    if(ratio<(large?3:4.5))out.lowContrast.push(label(e)+' '+ratio.toFixed(2));}
  }
  if(/^(BUTTON|A|INPUT|SELECT)$/.test(e.tagName)||e.getAttribute('role')==='button'){if(r.width<24||r.height<24)out.smallTargets.push(label(e)+' '+Math.round(r.width)+'×'+Math.round(r.height));}
 }
 // visible text and accessible strings
 const strs=[document.body.innerText];document.querySelectorAll('[aria-label],[alt],[title]').forEach(e=>{if(e.closest('#app')&&out.overlay&&!document.getElementById('ov').contains(e))return;if(!vis(e)&&e.tagName!=='IMG')return;strs.push(e.getAttribute('aria-label')||'',e.getAttribute('alt')||'',e.getAttribute('title')||'');});
 const text=strs.join('\\n');
 if(lang==='en'){const m=text.match(/[^\\n]*[А-Яа-яЁё][^\\n]*/g);if(m)out.leaks=[...new Set(m.map(x=>x.trim().slice(0,80)))];}
 else{const ok=new Set(['Game','of','Gifts','GAME','OF','GIFTS','Language','English']);const m=(text.match(/[A-Za-z]{3,}/g)||[]).filter(w=>!ok.has(w));if(m.length)out.leaks=[...new Set(m)].slice(0,20);}
 out.placeholders=[...new Set((text.match(/\\{\\w+\\}|\\bundefined\\b|\\bNaN\\b|\\[object Object\\]/g)||[]))];
 out.end=(()=>{const e=document.getElementById('end');if(!e||!vis(e)||out.overlay)return null;const b=e.getBoundingClientRect(),h=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return {inView:b.bottom<=H+1&&b.top>=-1,hit:!!h&&(h===e||e.contains(h)),w:Math.round(b.width),h:Math.round(b.height)};})();
 const R=id=>{const e=document.getElementById(id);if(!e||!vis(e))return null;const b=e.getBoundingClientRect();return [Math.round(b.top),Math.round(b.bottom),Math.round(b.height)];};
 out.layout={H,scrollH:document.documentElement.scrollHeight,bottom:R('bottom'),hand:R('hand'),info:R('info'),board:R('board'),coach:R('coach'),ovbox:R('ovbox')};
 return out;})`;

// ---------- medallion label: geometry, fit, hit target, pixel contrast ----------
async function medallions(P,b,vp,lang){
 const m=await P.ev(`[...document.querySelectorAll('.menu-action')].map(btn=>{const lab=btn.querySelector('.menu-action-fallback');const r=btn.getBoundingClientRect(),l=lab.getBoundingClientRect(),cs=getComputedStyle(lab);
  const rg=document.createRange();rg.selectNodeContents(lab);const t=rg.getBoundingClientRect();
  const h=document.elementFromPoint(l.left+l.width/2,l.top+l.height/2);
  return {id:btn.id,text:lab.textContent.trim(),aria:btn.getAttribute('aria-label'),artReady:btn.classList.contains('art-ready'),bg:getComputedStyle(btn).backgroundImage.slice(0,80),
   btn:[r.left,r.top,r.width,r.height].map(Math.round),label:[l.left,l.top,l.width,l.height].map(v=>Math.round(v*10)/10),text_box:[t.left,t.top,t.width,t.height],
   fontPx:parseFloat(cs.fontSize),color:cs.color,fits:lab.scrollWidth<=lab.clientWidth+0.5,inside:l.left>=r.left-0.5&&l.right<=r.right+0.5&&l.top>=r.top-0.5&&l.bottom<=r.bottom+0.5,
   inViewport:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,offsetX:Math.round(((l.left+l.width/2)-(r.left+r.width/2))*10)/10,offsetY:Math.round(((l.top+l.height/2)-(r.top+r.height/2))*10)/10,
   widthShare:Math.round(t.width/r.width*100)/100,hitButton:!!h&&btn.contains(h),focusable:btn.tabIndex>=0};})`);
 for(const x of m){const clip={x:x.btn[0],y:x.btn[1],width:x.btn[2],height:x.btn[3],scale:2};
  const a=await b.cdp.send('Page.captureScreenshot',{format:'png',clip},P.s);
  await P.ev(`(()=>{const l=document.querySelector('#${x.id} .menu-action-fallback');l.dataset.c=l.style.cssText;l.style.setProperty('color','transparent','important');l.style.setProperty('text-shadow','none','important');})()`);
  await sleep(80);const bgs=await b.cdp.send('Page.captureScreenshot',{format:'png',clip},P.s);
  await P.ev(`(()=>{const l=document.querySelector('#${x.id} .menu-action-fallback');l.style.cssText=l.dataset.c;l.style.setProperty('color','#ff00ff','important');l.style.setProperty('text-shadow','none','important');})()`);
  await sleep(80);const mk=await b.cdp.send('Page.captureScreenshot',{format:'png',clip},P.s);
  await P.ev(`(()=>{const l=document.querySelector('#${x.id} .menu-action-fallback');l.style.cssText=l.dataset.c;})()`);
  const base=`${vp.id}-${lang}-medal-${x.id}`;fs.mkdirSync(path.join(OUT,'medal'),{recursive:true});
  fs.writeFileSync(path.join(OUT,'medal',base+'-with.png'),Buffer.from(a.data,'base64'));fs.writeFileSync(path.join(OUT,'medal',base+'-bg.png'),Buffer.from(bgs.data,'base64'));fs.writeFileSync(path.join(OUT,'medal',base+'-mask.png'),Buffer.from(mk.data,'base64'));x.files=base;}
 console.log('  medallions',vp.id,lang,m.map(x=>`${x.id} ${x.text} btn ${x.btn[2]}x${x.btn[3]} font ${x.fontPx} share ${x.widthShare} fits ${x.fits} off ${x.offsetX},${x.offsetY} hit ${x.hitButton} ready ${x.artReady}`).join(' | '));
 return m;
}
// ---------- screen walk for one viewport and one language ----------
async function walk(vp,lang){
 const userDir=fs.mkdtempSync(path.join(os.tmpdir(),'m83-'));const b=await launch(userDir);
 const P=await openPage(b,vp,lang==='en'?'en-US,en':'ru-RU,ru');const rec={vp:vp.id,lang,screens:[],errors:P.errors};results.walks.push(rec);
 let n=0;
 const screen=async(name,extra={})=>{await sleep(250);const a=await P.ev(AUDIT+`(${JSON.stringify(lang)})`);a.axUnnamed=await P.ax();
  const file=await P.shot(`${vp.id}-${lang}-${String(++n).padStart(2,'0')}-${name}`);rec.screens.push({name,file,...a,...extra});
  const bad=[a.docOverflowX&&'docOverflowX',a.offscreen.length&&'offscreen '+a.offscreen.length,a.clipped.length&&'clipped '+a.clipped.length,a.leaks.length&&'leaks '+a.leaks.length,a.placeholders.length&&'placeholders',a.axUnnamed.length&&'unnamed '+a.axUnnamed.length,a.lang!==lang&&'html lang '+a.lang].filter(Boolean);
  console.log(`  ${vp.id} ${lang} ${name}${bad.length?'  !! '+bad.join(', '):''}`);};
 try{
  await P.nav(`http://127.0.0.1:${server.address().port}/index.html`);
  await P.until(`typeof splashScreen==='function'&&!!document.getElementById('splashPlay')`);
  await P.until(`[...document.querySelectorAll('.menu-action img')].every(i=>i.complete)`,10000).catch(()=>{});
  rec.detected={LANG:await P.ev("typeof LANG==='string'?LANG:'(no i18n)'"),stored:await P.ev(`localStorage.getItem('gifted-lang')`),navigator:await P.ev('navigator.languages')};
  await P.until(`[...document.querySelectorAll('.menu-action')].every(b=>b.classList.contains('art-ready'))`,10000).catch(()=>{});await sleep(400);
  await screen('splash');
  rec.medallions=await medallions(P,b,vp,lang);
  const hasLang=await P.ev(`!!document.getElementById('langBtn')`);
  if(hasLang){await P.tap('#langBtn');await P.until(`!!document.getElementById('settingsBack')`);await screen('settings');
  await P.tap('#settingsBack');await P.until(`!!document.getElementById('splashPlay')`);}
  await P.tap('#splashPlay');await P.until(`!!document.getElementById('startMatch')`);await screen('hero-pick');
  await P.ev(`[document.getElementById('ov'),document.getElementById('ovbox')].forEach(o=>o.scrollTop=1e6)`);await screen('hero-pick-bottom');await P.ev(`[document.getElementById('ov'),document.getElementById('ovbox')].forEach(o=>o.scrollTop=0)`);
  if(hasLang){await P.tap('#langBtn');await P.until(`!!document.getElementById('settingsBack')`);await P.tap('#settingsBack');}
  rec.settingsBackToPick=await P.ev(`!!document.getElementById('startMatch')`);
  await P.tap('#pickLib');await P.until(`!!document.getElementById('libx')`);await screen('library');
  await P.ev(`[document.getElementById('ov'),document.getElementById('ovbox')].forEach(o=>o.scrollTop=o.scrollHeight)`);await screen('library-eng-end');
  await P.ev(`[document.getElementById('ov'),document.getElementById('ovbox')].forEach(o=>o.scrollTop=0)`);
  // the library has a faction switch: take the other heroes too (first screen)
  for(const f of ['ast','kee','loc']){const ok=await P.force(`.tab[data-t="${f}"]`);if(ok){await sleep(150);await screen('library-'+f);await P.ev(`[document.getElementById('ov'),document.getElementById('ovbox')].forEach(o=>o.scrollTop=o.scrollHeight)`);await screen('library-'+f+'-end');}else rec.tabFail=(rec.tabFail||[]).concat(f);}
  await P.force('#libx');await P.until(`!!document.getElementById('startMatch')||!!document.getElementById('splashPlay')`);
  if(!(await P.ev(`!!document.getElementById('startMatch')`))){await P.tap('#splashPlay');await P.until(`!!document.getElementById('startMatch')`);}
  // a normal match as the Astromancer (her cards produce target choices)
  await P.tap('.hero[data-f="ast"]');await P.until(`!!document.getElementById('startMatch')`);await P.tap('#startMatch');await P.until(`G&&G.phase==='plan'`);
  await P.ev('FAST=true');
  rec.langBtnHiddenInMatch=await P.ev(`(()=>{const e=document.getElementById('langBtn');if(!e)return 'absent';const cs=getComputedStyle(e);return cs.display==='none'||cs.visibility==='hidden'||e.getBoundingClientRect().width===0;})()`);
  await screen('match-plan');
  // card info by tap
  const uid0=await P.ev(`G.hand.p[0].uid`);await P.tap(`#hand .hc[data-uid="${uid0}"]`);await screen('match-card-selected');
  await P.tap(`#hand .hc[data-uid="${uid0}"]`);
  await P.tap('#libBtn');await P.until(`!!document.getElementById('libx')`);await screen('match-library');await P.force('#libx');await P.until(`document.getElementById('ov').classList.contains('hide')`,5000).catch(()=>{});
  const choiceShots=new Set();let menuShown=false,turnShots=0;
  const choose=async()=>{const kind=await P.ev(`(()=>{if(document.querySelector('.astro-inline-option'))return 'option';if(document.querySelector('.astro-card-target'))return 'card';if(document.querySelector('.lane.astro-lane-target'))return 'lane';return 'none';})()`);
   const title=await P.ev(`astroChoice&&astroChoice.title||''`);
   if(!choiceShots.has(kind+title)&&choiceShots.size<6){choiceShots.add(kind+title);await screen('choice-'+kind,{choiceTitle:title});}
   for(const sel of ['.astro-inline-option','.astro-card-target','.lane.astro-lane-target']){const t=await P.tap(sel);if(t===true)return;if(t&&t.blocked){rec.blockedTargets=(rec.blockedTargets||0)+1;await P.ev(`document.querySelector(${JSON.stringify(sel)}).click()`);return;}}
   throw new Error('choice without a target');};
  for(let guard=0;guard<400;guard++){
   const ph=await P.ev('G?G.phase:"none"');if(ph==='over')break;
   if(await P.ev('!!astroChoice')){await choose();continue;}
   if(ph==='plan'){
    const turn=await P.ev('G.turn');
    if(turn===2&&!menuShown){menuShown=true;await P.tap('#menuBtn');await P.until(`!!document.getElementById('confirmGameHome')`,5000);await screen('match-menu-dialog');
     await P.tap('#cancelGameHome');await sleep(150);}
    for(let k=0;k<8;k++){const uid=await P.ev(`(()=>{const c=G.hand.p.find(c=>effCost('p',c)<=G.turn-G.spent.p);return c?c.uid:null;})()`);if(uid===null)break;
     await P.tap(`#hand .hc[data-uid="${uid}"]`);if(k===0&&turnShots<1){turnShots++;await screen('match-lane-highlight');}
     const t=await P.tap('#board .lane.can');if(t!==true){await P.tap(`#hand .hc[data-uid="${uid}"]`);break;}
     while(await P.ev('!!astroChoice'))await choose();}
    if(turn===4)await screen('match-turn4-before-end');
    const e=await P.tap('#end');if(e!==true)throw new Error('end turn not tappable: '+JSON.stringify(e));
   }
   await sleep(60);
  }
  await P.until(`!!document.getElementById('resultHome')`,15000);await screen('result',{result:await P.ev('G.result')});
  await P.ev(`[document.getElementById('ov'),document.getElementById('ovbox')].forEach(o=>o.scrollTop=1e6)`);await screen('result-bottom');
  await P.tap('#resultHome');await P.until(`!!document.getElementById('firstBattle')`,5000);
  // lesson
  await P.tap('#firstBattle');await P.until(`!!document.getElementById('lessonStart')`);await screen('lesson-intro');
  await P.tap('#lessonStart');await P.until(`gameMode==='tutorial'&&G&&G.phase==='plan'`);await P.ev('FAST=true');await screen('lesson-turn1');
  // a wrong move shows the lesson error message
  const wrong=await P.ev(`(()=>{const r=Tutorial.round();const c=G.hand.p.find(c=>c.def.id!==r[0]);return c?c.uid:null;})()`);
  if(wrong!==null){await P.tap(`#hand .hc[data-uid="${wrong}"]`);await P.tap(`#board .lane[data-l="${await P.ev('Tutorial.round()[1]')}"]`);await screen('lesson-error');await P.tap(`#hand .hc[data-uid="${wrong}"]`).catch(()=>{});}
  let reviews=0;
  for(let guard=0;guard<200;guard++){
   if(await P.ev(`!!document.getElementById('lessonHome')`))break;
   const st=await P.ev(`tutorialState&&tutorialState.step`),ph=await P.ev('G&&G.phase');
   if(st==='review'){reviews++;if(reviews<=2||reviews===6)await screen('lesson-review-'+reviews);await P.tap('#lessonNext');await sleep(100);continue;}
   if(ph!=='plan'){await sleep(80);continue;}
   if(st==='card'){const [id,lane]=await P.ev('Tutorial.round()');const uid=await P.ev(`(()=>{const s=G.sel;const c=G.hand.p.find(c=>c.def.id===${JSON.stringify(id)});return c?c.uid:null;})()`);
    if(await P.ev('G.sel')!==uid)await P.tap(`#hand .hc[data-uid="${uid}"]`);
    if(reviews===0&&!(await P.ev('tutorialState.undone')))await screen('lesson-place');
    await P.tap(`#board .lane[data-l="${lane}"]`);continue;}
   if(st==='undo'){await screen('lesson-undo');await P.tap('.lesson-target');await sleep(100);if(await P.ev(`tutorialState.step==='undo'`))await P.tap('#hand');continue;}
   if(st==='ready'){if(reviews===0)await screen('lesson-ready');
    if(reviews===2){await P.tap('#lessonExit');await P.until(`!!document.getElementById('lessonStay')`,5000);await screen('lesson-exit-dialog');await P.tap('#lessonStay');await sleep(100);}
    await P.tap('#end');await sleep(100);continue;}
   await sleep(80);
  }
  await P.until(`!!document.getElementById('lessonHome')`,15000);await screen('lesson-final');
  await P.tap('#lessonHome');await P.until(`!!document.getElementById('splashPlay')`,5000);await screen('splash-after-lesson');
  rec.tutorialCompleted=await P.ev(`localStorage.getItem('tutorialCompleted')`);
 }catch(e){rec.fatal=e.message;console.log('  FATAL',vp.id,lang,e.message);try{await P.shot(`${vp.id}-${lang}-zz-fatal`);}catch{}}
 finally{rec.unreachable=[...new Set(P.unreachable)];await b.close();fs.rmSync(userDir,{recursive:true,force:true});}
}

// ---------- language choice, switch and persistence ----------
async function langChecks(vp){
 const out={vp:vp.id,cases:[]};results.lang.push(out);const url=`http://127.0.0.1:${server.address().port}/index.html`;
 const detect=async(deviceLang)=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'m83l-'));const b=await launch(d);const P=await openPage(b,vp,deviceLang);
  await P.nav(url);await P.until(`typeof LANG==='string'&&!!document.getElementById('splashPlay')`);
  const r={device:deviceLang,navigator:await P.ev('navigator.languages'),LANG:await P.ev('LANG'),htmlLang:await P.ev('document.documentElement.lang'),stored:await P.ev(`localStorage.getItem('gifted-lang')`),btn:await P.ev(`document.querySelector('#langBtn .lang-code').textContent`),errors:P.errors};
  await b.close();fs.rmSync(d,{recursive:true,force:true});return r;};
 for(const [dev,exp] of [['en-US,en','en'],['ru-RU,ru','ru'],['de-DE,de','en'],['uk-UA,ru,en','ru'],['fr-FR,en-GB','en']]){const r=await detect(dev);r.expected=exp;r.pass=r.LANG===exp&&r.htmlLang===exp&&r.stored===null&&r.btn===exp.toUpperCase()&&!r.errors.length;out.cases.push(r);console.log(`  ${vp.id} detect ${dev} -> ${r.LANG} ${r.pass?'ok':'!!'}`);}
 // manual switch and persistence across reload and browser restart (same profile)
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'m83p-'));let b=await launch(d);let P=await openPage(b,vp,'en-US,en');const steps=[];
 const snap=async(label)=>({label,LANG:await P.ev('LANG'),html:await P.ev('document.documentElement.lang'),stored:await P.ev(`localStorage.getItem('gifted-lang')`),btn:await P.ev(`document.querySelector('#langBtn .lang-code').textContent`),
  menu:await P.ev(`document.getElementById('menuBtn').textContent`),cards:await P.ev(`document.getElementById('libBtn').textContent`),end:await P.ev(`document.getElementById('end').textContent`),
  heading:await P.ev(`(document.querySelector('#ovbox h2')||{}).textContent||''`),playAria:await P.ev(`(document.getElementById('splashPlay')||{getAttribute:()=>null}).getAttribute('aria-label')`),tutorialCompleted:await P.ev(`localStorage.getItem('tutorialCompleted')`)});
 try{
  await P.nav(url);await P.until(`!!document.getElementById('splashPlay')`);
  await P.ev(`localStorage.setItem('tutorialCompleted','true')`);// progress marker that a language change must keep
  await P.reload();await P.until(`!!document.getElementById('splashPlay')`);steps.push(await snap('device en, no choice'));
  await P.tap('#langBtn');await P.until(`!!document.querySelector('.lang-option[data-lang="ru"]')`);await P.shot(`${vp.id}-lang-01-settings-en`);
  await P.tap('.lang-option[data-lang="ru"]');await sleep(150);steps.push(await snap('settings: chose Русский'));await P.shot(`${vp.id}-lang-02-settings-after-ru`);
  steps.push({label:'aria-pressed after RU',value:await P.ev(`[...document.querySelectorAll('.lang-option')].map(b=>b.dataset.lang+':'+b.getAttribute('aria-pressed')).join(' ')`)});
  await P.tap('#settingsBack');await P.until(`!!document.getElementById('splashPlay')`);steps.push(await snap('back to splash (RU)'));
  await P.reload();await P.until(`!!document.getElementById('splashPlay')`);steps.push(await snap('reload (device still en)'));
  await b.close();b=await launch(d);P=await openPage(b,vp,'en-US,en');await P.nav(url);await P.until(`!!document.getElementById('splashPlay')`);steps.push(await snap('browser restart, same profile'));
  await P.shot(`${vp.id}-lang-03-after-restart-ru`);
  // from the hero choice: settings -> English -> back returns to the hero choice
  await P.tap('#splashPlay');await P.until(`!!document.getElementById('startMatch')`);await P.tap('#langBtn');await P.until(`!!document.querySelector('.lang-option[data-lang="en"]')`);
  await P.tap('.lang-option[data-lang="en"]');await sleep(150);await P.tap('#settingsBack');await sleep(150);
  steps.push({...(await snap('hero choice: settings -> English -> back')),backToPick:await P.ev(`!!document.getElementById('startMatch')`),startLabel:await P.ev(`document.getElementById('startMatch').textContent`)});
  await P.shot(`${vp.id}-lang-04-pick-after-en`);
  await P.reload();await P.until(`!!document.getElementById('splashPlay')`);steps.push(await snap('reload after English'));
  // a broken stored value falls back to detection; detection does not rewrite it
  await P.ev(`localStorage.setItem('gifted-lang','xx')`);await P.reload();await P.until(`!!document.getElementById('splashPlay')`);steps.push(await snap('stored "xx" (unsupported), device en'));
  out.errors=P.errors;
 }catch(e){out.fatal=e.message;console.log('  FATAL lang',vp.id,e.message);}
 finally{await b.close();fs.rmSync(d,{recursive:true,force:true});}
 out.persistence=steps;
 const g=l=>steps.find(x=>x.label===l)||{};
 out.persistencePass=g('device en, no choice').LANG==='en'&&g('device en, no choice').stored===null&&g('settings: chose Русский').LANG==='ru'&&g('settings: chose Русский').stored==='ru'&&g('settings: chose Русский').html==='ru'&&g('settings: chose Русский').menu==='Меню'
  &&g('reload (device still en)').LANG==='ru'&&g('browser restart, same profile').LANG==='ru'&&g('hero choice: settings -> English -> back').backToPick===true&&g('hero choice: settings -> English -> back').stored==='en'
  &&g('reload after English').LANG==='en'&&g('stored "xx" (unsupported), device en').LANG==='en'&&g('stored "xx" (unsupported), device en').stored==='xx'&&steps.every(x=>x.tutorialCompleted===undefined||x.tutorialCompleted==='true');
 console.log(`  ${vp.id} persistence ${out.persistencePass?'ok':'!!'}`);
}

// ---------- PWA in the available scope ----------
async function pwa(vp){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'m83w-'));let b=await launch(d);let P=await openPage(b,vp,'en-US,en');const r={vp:vp.id};results.pwa=r;
 const url=`http://127.0.0.1:${server.address().port}/index.html`;
 try{
  await P.nav(url);await P.until(`!!document.getElementById('splashPlay')`);
  await P.until(`navigator.serviceWorker.ready.then(()=>true)`,20000);
  await P.until(`navigator.serviceWorker.controller!==null||(location.reload(),false)`,20000).catch(()=>{});
  await P.reload();await P.until(`!!document.getElementById('splashPlay')`);
  r.medallionBytes=bytesLog.filter(([u])=>/menu-(game|tutorial)/.test(u));
  r.controlled=await P.ev('!!navigator.serviceWorker.controller');r.splashCaptions=await P.ev(`[...document.querySelectorAll('.menu-action')].map(b=>b.id+':'+b.classList.contains('art-ready')+':'+getComputedStyle(b.querySelector('.menu-action-fallback')).visibility+':'+getComputedStyle(b.querySelector('img')).display)`);r.secure=await P.ev('isSecureContext');
  r.caches=await P.ev(`caches.keys()`);
  r.cachedShell=await P.ev(`caches.open('game-of-gifts-v12-l1b').then(c=>c.keys()).then(k=>k.map(x=>new URL(x.url).pathname+new URL(x.url).search))`);
  try{const m=await b.cdp.send('Page.getAppManifest',{},P.s);r.manifest={url:m.url,errors:m.errors,parsed:m.data?JSON.parse(m.data):null};}catch(e){r.manifest={error:e.message};}
  try{r.installability=(await b.cdp.send('Page.getInstallabilityErrors',{},P.s)).installabilityErrors;}catch(e){r.installability='n/a: '+e.message;}
  // offline: stop the server, reload; the app must start from the cache in English
  await new Promise(res=>{serverUp=false;server.close(()=>res());server.closeAllConnections&&server.closeAllConnections();});
  await P.reload();await P.until(`!!document.getElementById('splashPlay')`,20000);
  r.offline={ready:await P.ev(`[...document.querySelectorAll('.menu-action')].map(b=>b.id+':'+b.classList.contains('art-ready'))`),LANG:await P.ev('LANG'),enLoaded:await P.ev(`typeof GIFTED_LOCALES==='object'&&!!GIFTED_LOCALES.en`),heading:await P.ev(`document.querySelector('#splashPlay').getAttribute('aria-label')`),errors:P.errors.slice()};
  await P.shot(`${vp.id}-pwa-01-offline-splash-en`);
  await P.tap('#splashPlay');await P.until(`!!document.getElementById('startMatch')`,5000);await P.shot(`${vp.id}-pwa-02-offline-pick-en`);
  r.offline.pick=await P.ev(`document.querySelector('#ovbox h2').textContent`);
  // standalone display mode (emulated media feature)
  try{await b.cdp.send('Emulation.setEmulatedMedia',{features:[{name:'display-mode',value:'standalone'}]},P.s);r.standaloneMatches=await P.ev(`matchMedia('(display-mode: standalone)').matches`);
   await P.tap('#pickHome');await sleep(200);await P.shot(`${vp.id}-pwa-03-standalone-splash-en`);
   r.standaloneAudit=await P.ev(AUDIT+`('en')`);}catch(e){r.standalone='n/a: '+e.message;}
 }catch(e){r.fatal=e.message;console.log('  FATAL pwa',e.message);}
 finally{await b.close();fs.rmSync(d,{recursive:true,force:true});}
}

async function upgrade(vp){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'m83u-'));const b=await launch(d);const P=await openPage(b,vp,'en-US,en');const r={vp:vp.id};results.upgrade=r;
 const url=`http://127.0.0.1:${server.address().port}/index.html`;const keep=ROOT;
 try{
  ROOT=BASE;await P.nav(url);await P.until(`!!document.getElementById('splashPlay')`);await P.until(`navigator.serviceWorker.ready.then(()=>true)`,20000);
  await P.reload();await P.until(`!!document.getElementById('splashPlay')&&!!navigator.serviceWorker.controller`,20000);
  await P.ev(`localStorage.setItem('tutorialCompleted','true')`);
  r.before={caches:await P.ev('caches.keys()'),i18n:await P.ev(`typeof LANG==='string'?LANG:null`),title:await P.ev(`document.getElementById('splashPlay').getAttribute('aria-label')`)};
  ROOT=keep;// the site is updated to the PR build
  await P.reload();await P.until(`!!document.getElementById('splashPlay')`,20000);
  await P.until(`navigator.serviceWorker.getRegistration().then(g=>!!g&&!!g.active&&!g.installing&&!g.waiting)`,20000).catch(()=>{});
  await P.until(`caches.keys().then(k=>k.length===1&&k[0]==='game-of-gifts-v12-l1b')`,20000).catch(()=>{});
  r.afterFirst={LANG:await P.ev(`typeof LANG==='string'?LANG:'(old build)'`),caches:await P.ev('caches.keys()')};
  await P.reload();await P.until(`!!document.getElementById('splashPlay')`,20000);
  r.afterSecond={LANG:await P.ev(`typeof LANG==='string'?LANG:'(old build)'`),caches:await P.ev('caches.keys()'),enCached:await P.ev(`caches.open('game-of-gifts-v12-l1b').then(c=>Promise.all([c.match('./locales/en.js?v=l10n-1'),c.match('./assets/ui/menu-game-l1b.webp?v=l1b-1'),c.match('./styles.css?v=l1b-1')])).then(x=>x.every(Boolean)).then(x=>!!x)`),
   playAria:await P.ev(`document.getElementById('splashPlay').getAttribute('aria-label')`),ready:await P.ev(`[...document.querySelectorAll('.menu-action')].map(b=>b.id+':'+b.classList.contains('art-ready')+':'+getComputedStyle(b.querySelector('.menu-action-fallback')).visibility)`),stored:await P.ev(`localStorage.getItem('gifted-lang')`),tutorialCompleted:await P.ev(`localStorage.getItem('tutorialCompleted')`),errors:P.errors.slice()};
  await P.shot(`${vp.id}-pwa-04-after-update-en`);
 }catch(e){r.fatal=e.message;}finally{ROOT=keep;await b.close();fs.rmSync(d,{recursive:true,force:true});}
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 if(ONLY==='upgrade')await upgrade(VIEWPORTS[0]);
 if(ONLY==='medal')for(const vp of VIEWPORTS)for(const lang of ['ru','en']){const d=fs.mkdtempSync(path.join(os.tmpdir(),'m84m-'));const b=await launch(d);const P=await openPage(b,vp,lang==='en'?'en-US,en':'ru-RU,ru');
  await P.nav(`http://127.0.0.1:${server.address().port}/index.html`);await P.until(`!!document.getElementById('splashPlay')`);
  await P.until(`[...document.querySelectorAll('.menu-action')].every(b=>b.classList.contains('art-ready'))`,10000).catch(()=>{});await sleep(500);
  (results.medal=results.medal||[]).push({vp:vp.id,lang,m:await medallions(P,b,vp,lang)});await P.shot(`${vp.id}-${lang}-splash`);await b.close();fs.rmSync(d,{recursive:true,force:true});}
 if(ONLY==='dbglib'){for(const vp of VIEWPORTS){const d=fs.mkdtempSync(path.join(os.tmpdir(),'m84d-'));const b=await launch(d);const P=await openPage(b,vp,'ru-RU,ru');
  await P.nav(`http://127.0.0.1:${server.address().port}/index.html`);await P.until(`!!document.getElementById('splashPlay')`);await P.tap('#splashPlay');await P.until(`!!document.getElementById('pickLib')`);
  console.log(vp.id,'pickLib',JSON.stringify(await P.tap('#pickLib')));await P.until(`!!document.getElementById('libx')`);
  const probe=sel=>P.ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});const b=e.getBoundingClientRect();const h=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return {rect:[b.left,b.top,b.width,b.height].map(Math.round),hit:h&&(h.id||h.className||h.tagName),ovScroll:document.getElementById('ov').scrollTop,boxScroll:document.getElementById('ovbox').scrollTop,inner:[innerWidth,innerHeight]};})()`);
  console.log(' top: libx',JSON.stringify(await probe('#libx')),'tab',JSON.stringify(await probe('.tab[data-t="ast"]')));
  console.log(' tap tab ast',JSON.stringify(await P.tap('.tab[data-t="ast"]')));
  await P.ev(`[document.getElementById('ov'),document.getElementById('ovbox')].forEach(o=>o.scrollTop=o.scrollHeight)`);
  console.log(' after scroll end: libx',JSON.stringify(await probe('#libx')));
  console.log(' tap libx',JSON.stringify(await P.tap('#libx')),'closed',await P.ev(`!document.getElementById('libx')`));
  await b.close();}}
 if(ONLY==='lessonerr')for(const vp of VIEWPORTS)for(const lang of ['ru','en']){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'m83e-'));const b=await launch(d);const P=await openPage(b,vp,lang==='en'?'en-US,en':'ru-RU,ru');const r={vp:vp.id,lang};(results.lessonErr=results.lessonErr||[]).push(r);
  try{await P.nav(`http://127.0.0.1:${server.address().port}/index.html`);await P.until(`!!document.getElementById('firstBattle')`);
   await P.tap('#firstBattle');await P.until(`!!document.getElementById('lessonStart')`);await P.tap('#lessonStart');await P.until(`gameMode==='tutorial'&&G&&G.phase==='plan'`);
   // the right card into a revealed but wrong location is impossible on turn 1 (one location); use the engine hook path the UI uses
   const [id,lane]=await P.ev('Tutorial.round()');const uid=await P.ev(`G.hand.p.find(c=>c.def.id===${JSON.stringify(id)}).uid`);
   await P.tap(`#hand .hc[data-uid="${uid}"]`);
   const wrongLane=await P.ev(`[0,1,2].find(l=>l!==${lane})`);const t=await P.tap(`#board .lane[data-l="${wrongLane}"]`);
   r.tapWrongLane=t;r.error=await P.ev(`tutorialState.error`);r.info=await P.ev(`document.getElementById('info').innerText`);r.coach=await P.ev(`document.getElementById('coach').innerText`);
   await sleep(200);const a=await P.ev(AUDIT+`(${JSON.stringify(lang)})`);r.audit={offscreen:a.offscreen,clipped:a.clipped,leaks:a.leaks,placeholders:a.placeholders,docOverflowX:a.docOverflowX,coach:a.layout.coach,H:a.layout.H};
   r.file=await P.shot(`${vp.id}-${lang}-lesson-error-play`);
  }catch(e){r.fatal=e.message;}finally{await b.close();fs.rmSync(d,{recursive:true,force:true});}
 }
 results.head=A.head||null;
 if(ONLY==='all'||ONLY==='lang')for(const vp of VIEWPORTS)await langChecks(vp);
 if(ONLY==='all'||ONLY==='walk')for(const vp of VIEWPORTS)for(const lang of (A.langs||'ru,en').split(','))await walk(vp,lang);
 if(ONLY==='all'||ONLY==='pwa')await pwa(VIEWPORTS[0]);
 if(serverUp)server.close();
 results.finishedAt=new Date().toISOString();
 fs.writeFileSync(path.join(OUT,'results.json'),JSON.stringify(results,null,1));
 console.log('done; screenshots:',fs.readdirSync(path.join(OUT,'shots')).length);
})().catch(e=>{console.error('FATAL',e);process.exit(1);});
