// GIFTED-004E (#48), stage B2: smoke test of the UI port in a real headless Chrome (not part of CI).
// Usage: node docs/audit-004e/b2-browser-smoke.cjs [--chrome=/usr/bin/google-chrome] [--matches=3]
// Opens index.html over file://, then plays normal matches for the human seat only by DOM clicks
// (hand card -> highlighted lane, end of turn, Astromancer choices on highlighted cards/lanes/options).
// The opponent is the game's own AI. Checks: the browser installs UI_VIEW; no page errors; each match
// reaches the result dialog; "Главное меню" from the result and from the in-match menu returns to
// G=null / normal mode / no match hooks; the lesson installs its hooks and leaving it clears them; in
// the plan phase the opponent's hand and face-down cards are not in the visible page text.
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const A=Object.fromEntries(process.argv.slice(2).map(a=>a.replace(/^--/,'').split('=')));
const CHROME=A.chrome||'/usr/bin/google-chrome',MATCHES=+(A.matches||3),ROOT=path.resolve(__dirname,'..','..');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function cdpPipe(wr,rd){let id=0,buf='';const pending=new Map(),listeners=[];
 rd.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);
  if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.rej(new Error(m.error.message)):p.res(m.result);}else if(m.method)listeners.forEach(f=>f(m));}});
 return {send:(method,params={},sessionId)=>new Promise((res,rej)=>{const i=++id;pending.set(i,{res,rej});wr.write(JSON.stringify({id:i,method,params,...(sessionId?{sessionId}:{})})+'\0');}),on:f=>listeners.push(f)};}
(async()=>{
 const userDir=fs.mkdtempSync(path.join(os.tmpdir(),'b2-smoke-'));
 const chrome=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--no-sandbox','--allow-file-access-from-files','--host-resolver-rules=MAP * ~NOTFOUND',
  `--user-data-dir=${userDir}`,'--remote-debugging-pipe','--window-size=420,900','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const cdp=cdpPipe(chrome.stdio[3],chrome.stdio[4]);const errors=[];
 const {targetId}=await cdp.send('Target.createTarget',{url:'about:blank'});
 const {sessionId:s}=await cdp.send('Target.attachToTarget',{targetId,flatten:true});
 cdp.on(m=>{if(m.sessionId!==s)return;if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value??a.description).join(' '));});
 await cdp.send('Runtime.enable',{},s);await cdp.send('Page.enable',{},s);
 const ev=async(expression)=>{const r=await cdp.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw new Error(`page: ${r.exceptionDetails.exception?.description||r.exceptionDetails.text}`);return r.result.value;};
 const until=async(expr,ms=60000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(expr))return;await sleep(50);}throw new Error(`timeout waiting for ${expr}`);};
 const click=sel=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true;})()`);
 const ok=(c,m)=>{if(!c)throw new Error(m);console.log('  ok  '+m);};
 const state=()=>ev(`({g:G===null,mode:gameMode,hooks:matchHooks===NO_MATCH_HOOKS?'none':matchHooks===TUTORIAL_HOOKS?'tutorial':'other'})`);
 try{
  await cdp.send('Page.navigate',{url:'file://'+path.join(ROOT,'index.html')},s);
  await until(`typeof UI_VIEW!=='undefined'&&!!document.getElementById('splashPlay')`);
  ok(await ev('matchView===UI_VIEW'),'browser installs UI_VIEW as the match view');
  ok(JSON.stringify(await state())==='{"g":true,"mode":"normal","hooks":"none"}','main menu: no match, normal mode, no hooks');
  await ev('FAST=true');// shorter reveal animations only; no rule depends on it
  let choices=0,hiddenChecks=0;
  for(let m=0;m<MATCHES;m++){
   const hero=['eng','kee','ast'][m%3];
   await click('#splashPlay');await until(`!!document.querySelector('.hero[data-f="${hero}"]')`);
   await click(`.hero[data-f="${hero}"]`);await click('#startMatch');await until(`G&&G.phase==='plan'`);
   ok(JSON.stringify(await state())==='{"g":false,"mode":"normal","hooks":"none"}',`match ${m+1} (${hero}) started: normal mode, no hooks`);
   while(true){
    const ph=await ev('G?G.phase:"none"');
    if(ph==='over')break;
    if(await ev('!!astroChoice')){choices++;
     if(!(await click('.astro-card-target')||await click('.lane.astro-lane-target')||await click('.astro-inline-option')))throw new Error('choice shown without a clickable target');
     await sleep(30);continue;}
    if(ph==='plan'){
     // Hidden information: opponent hand cards and face-down cards are not in the visible text.
     const leak=await ev(`(()=>{const t=document.body.innerText;const pub=new Set(Object.values(FACTIONS).map(f=>f.name));
      const hid=[...G.hand.e,...G.board.flat().filter(c=>c.owner==='e'&&!c.revealed)].map(c=>c.def.name).filter(n=>!pub.has(n)&&!G.hand.p.some(x=>x.def.name===n)&&!G.board.flat().some(x=>x.revealed&&x.def.name===n));
      return hid.filter(n=>t.includes(n));})()`);
     ok(leak.length===0,`match ${m+1} turn ${await ev('G.turn')}: no hidden opponent card in the page text`);hiddenChecks++;
     for(let k=0;k<8;k++){const uid=await ev(`(()=>{const c=G.hand.p.find(c=>effCost('p',c)<=G.turn-G.spent.p);return c?c.uid:null;})()`);if(uid===null)break;
      await click(`#hand .hc[data-uid="${uid}"]`);await sleep(10);if(!await click('#board .lane.can')){await click(`#hand .hc[data-uid="${uid}"]`);break;}await sleep(10);
      while(await ev('!!astroChoice')){choices++;if(!(await click('.astro-card-target')||await click('.lane.astro-lane-target')||await click('.astro-inline-option')))throw new Error('choice without target');await sleep(30);}}
     await click('#end');
    }
    await sleep(40);
   }
   await until(`!!document.getElementById('resultHome')`,10000);
   ok(true,`match ${m+1}: result dialog shown (${await ev("document.querySelector('#ovbox h2').textContent")})`);
   if(m===MATCHES-1){// last match: leave through the in-match menu instead, from a fresh match
    await click('#again');await until(`G&&G.phase==='plan'`);
    await click('#menuBtn');await until(`!!document.getElementById('confirmGameHome')`,5000);await click('#confirmGameHome');
    ok(JSON.stringify(await state())==='{"g":true,"mode":"normal","hooks":"none"}','in-match menu exit: no match, normal mode, no hooks');
   }else{await click('#resultHome');ok(JSON.stringify(await state())==='{"g":true,"mode":"normal","hooks":"none"}',`match ${m+1}: result -> main menu clears the match`);}
  }
  // Lesson: start from the menu, the hooks are installed; leaving it clears them (B1 remark).
  await until(`!!document.getElementById('firstBattle')`,5000);await click('#firstBattle');await sleep(200);
  for(let k=0;k<5&&!(await ev("gameMode==='tutorial'"));k++){await ev(`(()=>{const b=[...document.querySelectorAll('#ovbox button')].find(b=>/начать|в бой|старт|дальше|продолж/i.test(b.textContent));if(b)b.click();})()`);await sleep(200);}
  ok(JSON.stringify(await state())==='{"g":false,"mode":"tutorial","hooks":"tutorial"}','lesson started: tutorial mode with TUTORIAL_HOOKS');
  await ev('Tutorial.menu()');
  ok(JSON.stringify(await state())==='{"g":true,"mode":"normal","hooks":"none"}','leaving the lesson: no match, normal mode, no hooks');
  ok(errors.length===0,`no page errors (${errors.length})`);
  console.log(`PASS: B2 browser smoke (${MATCHES} normal matches by DOM clicks, ${choices} human-seat choices, ${hiddenChecks} hidden-information checks, lesson hooks lifecycle) in ${(await cdp.send('Browser.getVersion')).product}`);
 }catch(e){console.error('FAIL: '+e.message+(errors.length?'\n page errors: '+errors.join(' | '):''));process.exitCode=1;}
 finally{chrome.kill();await new Promise(r=>chrome.once("exit",r));try{fs.rmSync(userDir,{recursive:true,force:true});}catch{}}
})();
