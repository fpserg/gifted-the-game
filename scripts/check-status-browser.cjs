#!/usr/bin/env node
// #96 cycles 2–3 (Architect #7472998086, #7474236556): the status inspection and the legal placement in a REAL browser
// (headless Chrome over CDP), independent of fake-DOM events: a real Enter key press on the focused status button and
// a real touch tap on it, RU and EN, all three statuses, with and without a selected card. Diagnostic fixture only (the
// WIP), not UI-A acceptance: no layout matrix, no device.
// Observer and comparator: scripts/state-compare.cjs (complete decision, bounded printing). Observed bindings come from
// the browser engine: Runtime.globalLexicalScopeNames + own properties of window that a fresh window does not have
// (re-read at every observation), deep with identity; AI_PUBLIC_HISTORY.get(G); localStorage; the seeded random stream
// (state and draws, read without drawing). Built-ins/host objects are intrinsic (not traversed); only G.info and
// infoLastHtml may differ. The timer queue cannot be listed in a browser: delayed effects are checked by observing
// again after 1.2 s of real time (timers, animation frames, microtasks).
// Per probe: accessible name from Chrome's accessibility tree (button «NAME. STATUS», the glyph mark hidden); the
// inspection text (name, rule, status of the UI_HIST board); state unchanged immediately and after 1.2 s.
// Placement: a real tap on the body of lane 2 against the expected transition computed in a SECOND page with the same
// seed and setup by the explicit rule script (check-status-inspection.cjs EXPECTED_PLACE), compared in full.
// Choice: «View game board» → tap on a status → nothing changes → «Return to selection» → the same pending choice.
// Usage: node scripts/check-status-browser.cjs <fixture root>   (needs /usr/bin/google-chrome or CHROME_BIN)
'use strict';
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const INSP=require('./check-status-inspection.cjs'),M=require('./ui-status-markup.cjs'),SC=require('./state-compare.cjs');
const ROOT=path.resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))||'.');
const CHROME=process.env.CHROME_BIN||'/usr/bin/google-chrome';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function cdp(wr,rd){let id=0,buf='';const pend=new Map();rd.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}}});
 return (method,params={},s)=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});wr.write(JSON.stringify({id:i,method,params,...(s?{sessionId:s}:{})})+'\0');});}
const OWN=['__RNG','__OBS','__INTR','__intr','__ids','__nid'];
(async()=>{
 for(const f of ['index.html','game.js','tutorial.js','styles.css','locales/en.js'])if(!fs.existsSync(path.join(ROOT,f))){console.error(`INTEGRITY FAIL: incomplete fixture: ${f} missing in ${ROOT}`);process.exit(2);}
 if(!fs.existsSync(CHROME)){console.error('INTEGRITY FAIL: no browser at '+CHROME);process.exit(2);}
 let hist;try{hist=INSP.histFiles();}catch{console.error('INTEGRITY FAIL: UI_HIST not available in git objects');process.exit(2);}
 const server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}
  const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json','.ttf':'font/ttf'};
  res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const ud=fs.mkdtempSync(path.join(os.tmpdir(),'status-browser-'));
 const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',`--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const send=cdp(ch.stdio[3],ch.stdio[4]);const rows=[];const ok=(c,m)=>rows.push([c?'PASS':'FAIL',m]);
 async function openPage(lang){
  const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await send('Target.attachToTarget',{targetId,flatten:true});
  await send('Page.enable',{},s);await send('Runtime.enable',{},s);await send('DOM.enable',{},s);await send('Accessibility.enable',{},s);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},s);
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5},s);
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{let x=4242,d=0;Math.random=()=>{d++;return (x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296;};Object.defineProperty(window,'__RNG',{get:()=>({x,draws:d}),configurable:true});try{localStorage.setItem('gifted-lang',${JSON.stringify(lang)});}catch{}})();`},s);
  const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/index.html`},s);
  for(let i=0;i<100&&!(await ev("typeof newGame==='function'&&!!document.getElementById('board')").catch(()=>false));i++)await sleep(100);
  const fresh=await ev("(()=>{const f=document.createElement('iframe');document.body.appendChild(f);const n=Object.getOwnPropertyNames(f.contentWindow);f.remove();return n;})()");
  await ev(SC.OBS_SRC);await ev(`__INTR(${JSON.stringify(fresh.filter(n=>!['window','self','frames','globalThis','parent','top'].includes(n)))})`);
  const names=async()=>{const {names:lex}=await send('Runtime.globalLexicalScopeNames',{},s);const props=await ev('Object.getOwnPropertyNames(window)');
   return [...new Set([...lex,...props.filter(n=>!fresh.includes(n))])].filter(n=>!OWN.includes(n)&&!/^__t_/.test(n)).sort();};
  const obs=async(excl=SC.PRESENTATION,identity=true)=>{const n=await names();
   const r=JSON.parse(await ev(`JSON.stringify({o:JSON.parse(__OBS(${JSON.stringify(n)},[['<AI_PUBLIC_HISTORY.get(G)>','AI_PUBLIC_HISTORY.get(G)']],${JSON.stringify(excl)},${identity})),rng:window.__RNG,st:JSON.stringify(Object.entries(localStorage).sort())})`));
   if(!SC.complete(r.o))throw Error('observation incomplete — unreadable: '+[...r.o.missing,...r.o.unreadable].slice(0,5).join(', '));
   return {state:r.o.out,rng:r.rng,storage:r.st,n:n.length};};
  const rect=async sel=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};})()`);
  const front=()=>send('Page.bringToFront',{},s);// input goes only to the foreground page
  const tap=async(x,y)=>{await front();await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1,radiusX:2,radiusY:2}]},s);await sleep(50);await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]},s);await sleep(250);};
  const enter=async()=>{await front();await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'},s);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13},s);await sleep(250);};
  const axName=async sel=>{const {root}=await send('DOM.getDocument',{depth:0},s);const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:sel},s);if(!nodeId)return null;
   const {nodes}=await send('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false},s);const n=nodes.find(x=>!x.ignored)||nodes[0];return {role:n.role&&n.role.value,name:n.name&&n.name.value,ignored:!!n.ignored};};
  const setup=async sel=>{await ev(`pickedHero='eng';heroPick();startMatch(false);${INSP.SETUP(sel)}`);await sleep(300);};
  return {ev,obs,rect,tap,enter,axName,setup,close:()=>send('Target.closeTarget',{targetId})};
 }
 const same=(a,b)=>{const d=SC.compareAll(a.state,b.state),x=[];if(a.rng.x!==b.rng.x||a.rng.draws!==b.rng.draws)x.push(`RNG stream: state ${a.rng.x}→${b.rng.x}, draws ${a.rng.draws}→${b.rng.draws}`);if(a.storage!==b.storage)x.push('storage changed');
  return {ok:!d.length&&!x.length,text:[...(d.length?[SC.format(d)]:[]),...x].join(' | ')};};
 const probe=async(tag,fn)=>{if(process.env.SB_TRACE)console.error('probe '+tag);try{await fn();}catch(e){ok(false,`${tag}: ${e.message}`);}};
 try{
  for(const lang of ['ru','en']){
   const P=await openPage(lang);
   for(const sel of [true,false]){
    const expect=INSP.historicalLane(hist,lang,sel);
    for(const l of [0,1,2])for(const how of ['Enter','touch']){
     const tag=`${lang} lane ${l} ${['own','foe','off'][l]}, ${sel?'card selected':'no selection'}, ${how}`;
     await probe(tag,async()=>{
      await P.setup(sel);const e=expect[l],st=M.TEXTS[lang][M.SIDES[['own','foe','off'][l]].key];
      const bsel=`#board button.loc-status[data-l="${l}"]`;
      const ax=await P.axName(bsel),mk=await P.axName(`#board span.st-mark[data-l="${l}"]`);
      ok(ax&&ax.role==='button'&&ax.name===`${e.name}. ${st}`&&mk&&mk.ignored,`${tag}: accessible name (Chrome AX tree) ${ax?`${ax.role} «${ax.name}»`:'— button missing'}; glyph mark hidden from AT: ${mk?mk.ignored:'missing'}`);
      if(how==='touch'){await P.rect(bsel);await sleep(100);}
      const o0=await P.obs();
      if(how==='Enter'){await P.ev(`document.querySelector(${JSON.stringify(bsel)}).focus()`);ok(await P.ev(`document.activeElement===document.querySelector(${JSON.stringify(bsel)})`),`${tag}: the status button takes keyboard focus`);await P.enter();}
      else{const r=await P.rect(bsel);await P.tap(r.x,r.y);}
      const info=await P.ev('G.info')||'';
      ok(info.includes(e.name)&&info.includes(e.rule)&&info.includes(e.status),`${tag}: inspection shows «${e.name}», its rule and «${e.status}»`);
      const s1=same(o0,await P.obs());ok(s1.ok,`${tag}: game state unchanged (all ${o0.n} bindings, identity, RNG, storage)${s1.ok?'':' — '+s1.text}`);
      await sleep(1200);const s2=same(o0,await P.obs());ok(s2.ok,`${tag}: after 1.2 s (timers, frames, microtasks) still unchanged${s2.ok?'':' — '+s2.text}`);
     });
    }
   }
   // placement: real tap vs expected transition in a second page (same seed, same setup, explicit rule script)
   await probe(`${lang} placement`,async()=>{
    // two FRESH pages with identical history (same seed, same setup): A gets the real tap, E the expected transition
    const A=await openPage(lang),E=await openPage(lang);await A.setup(true);await E.setup(true);
    const r=await A.rect('#board .lane[data-l="2"] > .slots:last-child');await sleep(100);await E.rect('#board .lane[data-l="2"] > .slots:last-child');await sleep(100);
    const p0=await A.obs(),e0=await E.obs();const s0=same(e0,p0);ok(s0.ok,`${lang} placement: both pages start from the same state${s0.ok?'':' — '+s0.text}`);
    const uid=await A.ev('G.sel');await A.tap(r.x,r.y);const k=await E.ev(INSP.EXPECTED_PLACE(2));await sleep(250);
    const e1=await E.obs(),p1=await A.obs();
    ok(SC.compareAll(e0.state,e1.state).length>=6&&k>0,`${lang} placement: expected transition is not trivial (${SC.compareAll(e0.state,e1.state).length} differences, cost ${k})`);
    ok(await A.ev(`G.board[2].at(-1).uid===${uid}&&!G.hand.p.some(c=>c.uid===${uid})`),`${lang} placement: a real tap moved card ${uid} from the hand to lane 2`);
    const s=same(e1,p1);ok(s.ok,`${lang} placement: state = expected transition exactly (all bindings, identity, RNG, storage)${s.ok?'':' — '+s.text}`);
    await sleep(1200);const s2=same(await E.obs(),await A.obs());ok(s2.ok,`${lang} placement: after 1.2 s still = expected transition${s2.ok?'':' — '+s2.text}`);
    await A.close();await E.close();
   });
   // open choice: view board → tap a status → nothing; return → the same choice
   await probe(`${lang} choice`,async()=>{
    await P.setup(true);await P.ev("globalThis.__t_res='pending';globalThis.__t_ch=null;matchView.chooseCard('list-card','Астромантка: выбери карту',G.hand.e.slice(0,3),true).then(v=>{__t_res=v&&v.uid;});__t_ch=astroChoice;1");await sleep(200);
    const v=await P.rect('#viewBoardBtn');ok(!!v&&v.w>0,`${lang} choice: «View game board» present`);
    await P.tap(v.x,v.y);ok(await P.ev("document.body.classList.contains('gg-view-board')"),`${lang} choice: board view opened by a real tap`);
    const r=await P.rect('#board button.loc-status[data-l="0"]');await sleep(100);const o0=await P.obs([]);await P.tap(r.x,r.y);await sleep(600);
    const s=same(o0,await P.obs([]));const kept=await P.ev("astroChoice===__t_ch&&__t_res==='pending'");
    ok(s.ok&&kept,`${lang} choice: tap on a status while viewing the board changes nothing (choice identity, options, promise pending, state, RNG)${s.ok?'':' — '+s.text}${kept?'':' — choice changed'}`);
    const bk=await P.rect('#backToChoiceBtn');await P.tap(bk.x,bk.y);
    ok(!(await P.ev("document.body.classList.contains('gg-view-board')"))&&await P.ev("astroChoice===__t_ch&&__t_res==='pending'&&!!document.querySelector('.astro-inline')"),`${lang} choice: «Return to selection» brings back the same pending choice`);
   });
   await P.close();
  }
 }catch(e){ok(false,'browser run failed: '+(e&&e.message));}
 finally{const exited=new Promise(r=>ch.once('exit',r));ch.kill('SIGKILL');server.close();await Promise.race([exited,sleep(3000)]);
  try{fs.rmSync(ud,{recursive:true,force:true,maxRetries:5,retryDelay:200});}catch{/* a browser profile left in the temp dir does not change the result */}}
 for(const [st,m] of rows)console.log(`  ${st} ${m}`);
 const bad=rows.filter(r=>r[0]==='FAIL').length;
 if(bad||!rows.length){console.error(`FAIL: ${bad} browser check(s)`);process.exit(1);}
 console.log(`PASS: status inspection and placement in Chrome — ${rows.length} checks, RU/EN, Enter and touch (diagnostic fixture; not UI-A acceptance)`);
 process.exit(0);
})();
