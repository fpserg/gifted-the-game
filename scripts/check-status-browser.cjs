#!/usr/bin/env node
// #96 cycle 2 (Architect #7472998086 item 2): the status inspection in a REAL browser (headless Chrome over CDP),
// independent of the fake-DOM events: a real Enter key press on the focused status button and a real touch tap on it,
// RU and EN, all three statuses, with and without a selected playable card. Diagnostic fixture only (the WIP), not
// UI-A acceptance: no layout matrix, no device, no screenshots judged.
// Per probe: the accessible name from Chrome's accessibility tree (role button, name «NAME. STATUS» with the
// historical text), the inspection text (name, rule, status of the UI_HIST board in the same state), and the complete
// state of every top-level binding (scanned from the source, with identity; the same observer as
// check-status-inspection.cjs; only G.info and infoLastHtml may change), localStorage, and the random stream (state
// and draws of the seeded Math.random, read without drawing) — immediately and again after 1.2 s of real time
// (timers, animation frames, microtasks). Controls in the same page: a tap on the lane body places the card; during an
// open choice: «View game board» → tap on a status → nothing changes (choice identity, options, promise), «Return to
// selection» brings the same choice back.
// Usage: node scripts/check-status-browser.cjs <fixture root>   (needs /usr/bin/google-chrome or CHROME_BIN)
'use strict';
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const INSP=require('./check-status-inspection.cjs'),M=require('./ui-status-markup.cjs');
const ROOT=path.resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))||'.');
const CHROME=process.env.CHROME_BIN||'/usr/bin/google-chrome';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function cdp(wr,rd){let id=0,buf='';const pend=new Map();rd.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}}});
 return (method,params={},s)=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});wr.write(JSON.stringify({id:i,method,params,...(s?{sessionId:s}:{})})+'\0');});}
(async()=>{
 for(const f of ['index.html','game.js','tutorial.js','styles.css','locales/en.js'])if(!fs.existsSync(path.join(ROOT,f))){console.error(`INTEGRITY FAIL: incomplete fixture: ${f} missing in ${ROOT}`);process.exit(2);}
 if(!fs.existsSync(CHROME)){console.error('INTEGRITY FAIL: no browser at '+CHROME);process.exit(2);}
 let hist;try{hist=INSP.histFiles();}catch{console.error('INTEGRITY FAIL: UI_HIST not available in git objects');process.exit(2);}
 const names=INSP.topLevelNames(fs.readFileSync(path.join(ROOT,'tutorial.js'),'utf8')+'\n'+fs.readFileSync(path.join(ROOT,'game.js'),'utf8'));
 const server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}
  const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json','.ttf':'font/ttf'};
  res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const ud=fs.mkdtempSync(path.join(os.tmpdir(),'status-browser-'));
 const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',`--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const send=cdp(ch.stdio[3],ch.stdio[4]);const rows=[];const ok=(c,m)=>rows.push([c?'PASS':'FAIL',m]);
 try{
  for(const lang of ['ru','en']){
   const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await send('Target.attachToTarget',{targetId,flatten:true});
   await send('Page.enable',{},s);await send('Runtime.enable',{},s);await send('DOM.enable',{},s);await send('Accessibility.enable',{},s);
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},s);
   await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5},s);
   await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{let x=4242,d=0;Math.random=()=>{d++;return (x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296;};Object.defineProperty(window,'__RNG',{get:()=>({x,draws:d})});try{localStorage.setItem('gifted-lang',${JSON.stringify(lang)});}catch{}})();`},s);
   const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
   await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/index.html`},s);
   for(let i=0;i<100&&!(await ev("typeof newGame==='function'&&!!document.getElementById('board')").catch(()=>false));i++)await sleep(100);
   await ev(INSP.OBS_SRC);
   const obs=async(excl=INSP.PRESENTATION)=>JSON.parse(await ev(`JSON.stringify({o:JSON.parse(__OBS(${JSON.stringify(names)},${JSON.stringify(excl)},true)),rng:window.__RNG,st:JSON.stringify(Object.entries(localStorage).sort())})`));
   const setup=async sel=>{await ev(`pickedHero='eng';heroPick();startMatch(false);${INSP.SETUP(sel)}`);await sleep(300);};
   const rect=async sel=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};})()`);
   const tap=async(x,y)=>{await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1,radiusX:2,radiusY:2}]},s);await sleep(50);await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]},s);await sleep(250);};
   const enter=async()=>{await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'},s);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13},s);await sleep(250);};
   const axName=async sel=>{const {root}=await send('DOM.getDocument',{depth:0},s);const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:sel},s);if(!nodeId)return null;
    const {nodes}=await send('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false},s);const n=nodes.find(x=>!x.ignored)||nodes[0];return {role:n.role&&n.role.value,name:n.name&&n.name.value,ignored:!!n.ignored};};
   for(const sel of [true,false]){
    const expect=INSP.historicalLane(hist,lang,sel);
    for(const l of [0,1,2])for(const how of ['Enter','touch']){
     const tag=`${lang} lane ${l} ${['own','foe','off'][l]}, ${sel?'card selected':'no selection'}, ${how}`;
     await setup(sel);const e=expect[l],st=M.TEXTS[lang][M.SIDES[['own','foe','off'][l]].key];
     const bsel=`#board button.loc-status[data-l="${l}"]`;
     const ax=await axName(bsel),mk=await axName(`#board span.st-mark[data-l="${l}"]`);
     ok(ax&&ax.role==='button'&&ax.name===`${e.name}. ${st}`&&mk&&mk.ignored,`${tag}: accessible name (Chrome AX tree) ${ax?`${ax.role} «${ax.name}»`:'— button missing'}; glyph mark hidden from AT: ${mk?mk.ignored:'missing'}`);
     const o0=await obs();
     if(how==='Enter'){await ev(`document.querySelector(${JSON.stringify(bsel)}).focus()`);const f=await ev(`document.activeElement===document.querySelector(${JSON.stringify(bsel)})`);ok(f,`${tag}: the status button takes keyboard focus`);await enter();}
     else{const r=await rect(bsel);await sleep(100);const o0b=await obs();ok(!INSP.diff(o0.o.out,o0b.o.out).length,`${tag}: (scroll into view changes no state)`);await tap(r.x,r.y);}
     const info=await ev('G.info')||'';
     ok(info.includes(e.name)&&info.includes(e.rule)&&info.includes(e.status),`${tag}: inspection shows «${e.name}», its rule and «${e.status}»`);
     const o1=await obs();const d1=INSP.diff(o0.o.out,o1.o.out);
     ok(!o1.o.missing.length&&!d1.length,`${tag}: game state unchanged (all ${names.length} bindings, identity)${d1.length?' — '+d1.slice(0,3).join('; '):''}${o1.o.missing.length?' — unread: '+o1.o.missing.join(','):''}`);
     ok(o1.rng.x===o0.rng.x&&o1.rng.draws===o0.rng.draws&&o1.st===o0.st,`${tag}: RNG stream (state, ${o0.rng.draws}→${o1.rng.draws} draws) and storage unchanged`);
     await sleep(1200);const o2=await obs();const d2=INSP.diff(o0.o.out,o2.o.out);
     ok(!d2.length&&o2.rng.x===o0.rng.x&&o2.st===o0.st,`${tag}: after 1.2 s (timers, frames, microtasks) still unchanged${d2.length?' — '+d2.slice(0,3).join('; '):''}`);
    }
   }
   // control: a tap on the body of the playable lane places the selected card for its cost
   {await setup(true);const b=await ev("JSON.stringify({uid:G.sel,cost:effCost('p',G.hand.p[0]),spent:G.spent.p})").then(JSON.parse);
    const r=await rect('#board .lane[data-l="2"] > .slots:last-child');await tap(r.x,r.y);
        const a=await ev("JSON.stringify({lane:G.board[2].map(c=>({uid:c.uid,owner:c.owner,pending:c.pending})),spent:G.spent.p,inHand:G.hand.p.some(c=>c.uid===G.sel)})").then(JSON.parse);
    const last=a.lane[a.lane.length-1]||{};ok(last.uid===b.uid&&last.owner==='p'&&last.pending&&a.spent===b.spent+b.cost,`${lang}: control — a real tap on the lane 2 body places card ${b.uid} on lane 2 for ${b.cost} energy (${b.spent}→${a.spent})`);}
   // open choice: view board → tap a status → nothing; return → the same choice
   {await setup(true);await ev("globalThis.__res='pending';globalThis.__ch=null;matchView.chooseCard('list-card','Астромантка: выбери карту',G.hand.e.slice(0,3),true).then(v=>{__res=v&&v.uid;});__ch=astroChoice;1");await sleep(200);
    const v=await rect('#viewBoardBtn');ok(!!v&&v.w>0,`${lang} choice: «View game board» present`);
    const o0=await obs([]);await tap(v.x,v.y);const viewing=await ev("document.body.classList.contains('gg-view-board')");ok(viewing,`${lang} choice: board view opened by a real tap`);
    const r=await rect('#board button.loc-status[data-l="0"]');await tap(r.x,r.y);await sleep(600);
    const o1=await obs([]);const d=INSP.diff(o0.o.out,o1.o.out);
    ok(!d.length&&o1.rng.draws===o0.rng.draws&&await ev("astroChoice===__ch&&__res==='pending'"),`${lang} choice: tap on a status while viewing the board changes nothing (choice identity, options, promise pending, state, RNG)${d.length?' — '+d.slice(0,3).join('; '):''}`);
    const bk=await rect('#backToChoiceBtn');await tap(bk.x,bk.y);
    ok(!(await ev("document.body.classList.contains('gg-view-board')"))&&await ev("astroChoice===__ch&&__res==='pending'&&!!document.querySelector('.astro-inline')"),`${lang} choice: «Return to selection» brings back the same pending choice`);}
   await send('Target.closeTarget',{targetId});
  }
 }catch(e){ok(false,'browser run failed: '+(e&&e.message));}
 finally{ch.kill('SIGKILL');server.close();fs.rmSync(ud,{recursive:true,force:true});}
 for(const [st,m] of rows)console.log(`  ${st} ${m}`);
 const bad=rows.filter(r=>r[0]==='FAIL').length;
 if(bad||!rows.length){console.error(`FAIL: ${bad} browser check(s)`);process.exit(1);}
 console.log(`PASS: status inspection in Chrome — ${rows.length} checks, RU/EN, Enter and touch (diagnostic fixture; not UI-A acceptance)`);
 process.exit(0);
})();
