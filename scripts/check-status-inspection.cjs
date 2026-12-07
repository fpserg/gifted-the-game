#!/usr/bin/env node
// #96 (UI-CONTRACT), cycles 2–3 (PI #7472962820, #7474201744; Architect #7472998086, #7474236556, #7474127755):
// complete-state proof that the authorised lane status control only inspects, and that a legal placement is exactly
// the expected transition. Diagnostic, read-only; runs the code of a given tree in a fake DOM (no game change).
//
// Observer and comparator: scripts/state-compare.cjs. Every binding of the JS engine's global scope (lexical names via
// the V8 inspector + global object properties; built-ins and harness host objects excluded), deep, with object
// identity; the AI public history of the live match (AI_PUBLIC_HISTORY.get(G), read without creating it); the pending
// timer/frame queue with function identity; localStorage; the seeded random stream (state and draws, read without
// drawing — Math.random is the only random source: rng.next() calls it). Every comparison evaluates ALL differences;
// only the printed text is shortened. An incomplete observation (unreadable binding, accessor) fails the probe.
// Presentation excluded by exact path only: G.info and infoLastHtml.
//
// Inspection probes: RU and EN; own blocked / opponent blocked / rule disabled; with and without a selected card;
// 1 and 2 taps. Before/after in the same context (identity), after deterministic draining of timers and microtasks
// (the queue must then be empty), and against a PAIRED context (same seed and setup; it receives the same tap on an
// empty board area — the click guard reads the clock once) including 8 sacrificial engine draws. The inspection text
// must be the name, rule and status of the tapped lane on the UNCHANGED UI_HIST board. Choices through the real UI port
// (list-card, board-card, lane; a lane choice whose target is tapped = tapping the lane body) and a choice reached by
// the engine in a real match (played to the result, compared with the paired match).
// Placement proof: a tap on the body of lane 2 with a card selected must give EXACTLY the expected transition, derived
// independently in a separate context by an explicit script of the rule (not the click handler, not place()): the
// selected card (same object) leaves the hand (others keep order and identity) and is appended to lane 2 with lane=2,
// pending=true, paid=its cost, usedDisc/usedSurcharge per the rule; spent += cost; discount/surcharge consumed per the
// rule; selection cleared. Everything else — every other card, both decks, UID, journal, AI history, storage, timers,
// random stream — identical. Compared in full, immediately and after draining.
// Applicability: with --expect-status (always in --controls) the authorised status control MUST be present on all
// three lanes in both languages; otherwise its absence is reported as "historical presentation" and the lane checks
// of check-status-contract.cjs apply instead.
// Usage: node scripts/check-status-inspection.cjs <root> [--expect-status] [--controls]
'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),vm=require('vm');
const RU=require('./check-ru-preservation.cjs'),M=require('./ui-status-markup.cjs'),SC=require('./state-compare.cjs');
const REPO=path.join(__dirname,'..');
const REQUIRED=['G','UID','rng','logLines','astroChoice','tutorialState','tutorialStep','tutorialActive','gameMode','matchView','AI_PUBLIC_HISTORY','suppressClickUntil'];
const LANGS={ru:{navigator:{language:'ru-RU',languages:['ru-RU']},withEn:false},en:{navigator:{language:'en-US',languages:['en-US']},withEn:true}};
const read=(dir,f)=>fs.existsSync(path.join(dir,f))?fs.readFileSync(path.join(dir,f),'utf8'):null;

// source scan kept only as a cross-check of the engine names (it cannot see e.g. `let x;`)
function topLevelNames(src){
 const names=new Set();
 for(const line of src.split('\n')){
  let m=/^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/.exec(line);if(m){names.add(m[1]);continue;}
  m=/^(?:let|const|var)\s+([^]*)$/.exec(line);if(!m)continue;
  const s=m[1];let depth=0,q=null,want=true;
  for(let i=0;i<s.length;i++){const ch=s[i];
   if(want&&depth===0&&!q){const r=/^\s*([A-Za-z_$][\w$]*)\s*=/.exec(s.slice(i));if(r)names.add(r[1]);want=false;}
   if(q){if(ch==='\\'){i++;continue;}if(ch===q)q=null;continue;}
   if(ch==='"'||ch==="'"||ch==='`'){q=ch;continue;}
   if('([{'.includes(ch))depth++;else if(')]}'.includes(ch))depth--;
   else if(ch===';'&&depth===0)break;
   else if(ch===','&&depth===0)want=true;}
 }
 return [...names];
}
function makeCtx(src,{seed,navigator}){
 const d=RU.makeDom(),timers=[],storage={};let x=seed>>>0,draws=0,clock=1764000000000;
 const m=Object.create(Math);m.random=()=>{draws++;return (x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296;};
 const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[clock]));}static now(){return clock+=16;}};
 const g={console,Math:m,Date:FakeDate,performance:{now:()=>clock},Promise,setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},
  requestAnimationFrame:fn=>{timers.push(fn);return timers.length;},localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=String(v);},removeItem:k=>{delete storage[k];}},
  document:d.document,window:d.window,location:{href:'about:blank'},Intl,__t_tq:timers};
 if(navigator)g.navigator=navigator;
 const c=SC.createContext(g);vm.runInContext(SC.OBS_SRC,c.ctx);SC.initIntrinsics(c);vm.runInContext(src,c.ctx);
 const run=s=>vm.runInContext(s,c.ctx);
 const flush=()=>{for(let i=0;i<50&&timers.length;i++)timers.splice(0).forEach(fn=>fn());};
 const drain=async()=>{for(let i=0;i<30;i++){await new Promise(r=>setImmediate(r));flush();}};
 const fire=(id,type,ev)=>{for(const f of d.getElementById(id)._on[type]||[])f(ev);};
 const self={run,flush,drain,fire,rng:()=>({x,draws}),timers:()=>timers.length,storage:()=>JSON.stringify(storage),c,names:null};
 self.names=SC.engineNames(c);return self;
}
const EXPRS=n=>[...(n.includes('AI_PUBLIC_HISTORY')?[['<AI_PUBLIC_HISTORY.get(G)>','AI_PUBLIC_HISTORY.get(G)']]:[]),['<timer queue>','__t_tq']];
function observe(c,excl=SC.PRESENTATION,identity=true){
 c.names=SC.engineNames(c.c);// re-read each time: a binding or global created later is observed too
 const r=JSON.parse(c.run(`__OBS(${JSON.stringify(c.names)},${JSON.stringify(EXPRS(c.names))},${JSON.stringify(excl)},${identity})`));
 if(!SC.complete(r))throw Error(`observation incomplete — unreadable: ${[...r.missing,...r.unreadable].slice(0,5).join(', ')}`);
 return {state:r.out,rng:c.rng(),timers:c.timers(),storage:c.storage()};
}
// full comparison of two observations: state (every difference), random stream, storage, timer count
function same(a,b){const d=SC.compareAll(a.state,b.state);const extra=[];
 if(a.rng.x!==b.rng.x||a.rng.draws!==b.rng.draws)extra.push(`RNG stream: state ${a.rng.x}→${b.rng.x}, draws ${a.rng.draws}→${b.rng.draws}`);
 if(a.storage!==b.storage)extra.push('storage changed');if(a.timers!==b.timers)extra.push(`deferred work scheduled: timers ${a.timers}→${b.timers}`);
 return {ok:!d.length&&!extra.length,text:[...(d.length?[SC.format(d)]:[]),...extra].join(' | '),count:d.length,paths:[...d.map(x=>SC.pathStr(x.path)+(x.kind==='identity'?' (identity':'')),...extra]};}
const srcOf=(dir,lang)=>{const g=read(dir,'game.js'),t=read(dir,'tutorial.js'),e=read(dir,'locales/en.js');
 if(!g||!t||(LANGS[lang].withEn&&!e))throw Error(`incomplete fixture ${dir}: game.js/tutorial.js${LANGS[lang].withEn?'/locales/en.js':''} missing`);
 return (LANGS[lang].withEn?e+'\n':'')+t+'\n'+g;};
const SETUP=(sel)=>"FAST=true;newGame('eng');G.locs=LOCS.slice(0,3);G.locRev=[true,true,true];G.turn=3;G.spent={p:0,e:0};G.phase='plan';"+
 "G.blockedUntil.p[0]=G.turn;G.blockedUntil.e[1]=G.turn;G.locDisabledUntil[2]=G.turn;"+
 "G.hand.p.unshift(inst(CARDS.find(d=>d.id==='e1'),'p'));"+(sel?"G.sel=G.hand.p[0].uid;":"G.sel=null;")+"G.info=null;render()";
// the expected placement transition, written from the rule (independent of the click handler and of place())
const EXPECTED_PLACE=(l)=>`(()=>{const c=G.hand.p.find(x=>x.uid===G.sel),i=G.hand.p.indexOf(c);
 const sur=G.surchargeTurn.p===G.turn?(G.surcharge.p||0):0,k=Math.max(0,c.def.cost-(G.discount.p?1:0)+sur);
 c.paid=k;c.usedDisc=!!G.discount.p&&c.def.cost>0;c.usedSurcharge=sur>0;if(c.usedDisc)G.discount.p=0;if(c.usedSurcharge)G.surcharge.p=0;
 G.spent.p+=k;G.hand.p.splice(i,1);c.lane=${l};c.pending=true;G.board[${l}].push(c);G.sel=null;return k;})()`;
const tapStatus=(c,l)=>c.fire('board','click',{target:RU.target({'.loc-status':{dataset:{l:String(l)}},'.lane':{dataset:{l}},'.loc':{dataset:{l}}})});
const tapEmpty=c=>c.fire('board','click',{target:RU.target({})});
const tapLane=(c,l)=>c.fire('board','click',{target:RU.target({'.lane':{dataset:{l}}})});
const statusLanes=c=>[...c.run("document.getElementById('board').innerHTML").matchAll(/<button type="button" class="ln loc-status[^"]*" data-l="(\d)"/g)].map(m=>+m[1]);
function historicalLane(hist,lang,sel){
 const c=makeCtx((LANGS[lang].withEn?hist['locales/en.js']+'\n':'')+hist['tutorial.js']+'\n'+hist['game.js'],{seed:4242,navigator:LANGS[lang].navigator});
 c.run(SETUP(sel));const b=c.run("document.getElementById('board').innerHTML");
 return [0,1,2].map(l=>{const seg=b.split(`<div class="loc`)[l+1]||'';const n=/<div class="ln">([^<]*)<\/div><div class="lt">([^]*?)<br>([^<]*)<\/div>/.exec(seg);return n?{name:n[1],rule:n[2],status:n[3]}:null;});
}

async function inspection(dir,hist,{expectStatus=false}={}){
 const rows=[];const ok=(c,m,s)=>rows.push([c?'PASS':'FAIL',m,s&&!s.ok?s.paths:[]]);
 const probe=async(tag,fn)=>{try{await fn();}catch(e){ok(false,`${tag}: ${e.message}`);}};
 for(const lang of ['ru','en']){
  let src;try{src=srcOf(dir,lang);}catch(e){ok(false,e.message);continue;}
  // observer coverage
  {let c;try{c=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});}catch(e){ok(false,`${lang} observer: ${e.message}`);continue;}
   const miss=REQUIRED.filter(n=>!c.names.includes(n)),scan=topLevelNames(read(dir,'tutorial.js')+'\n'+read(dir,'game.js')).filter(n=>!c.names.includes(n));
   ok(!miss.length&&!scan.length,`${lang} observer: ${c.names.length} engine bindings observed${miss.length?' — required binding(s) missing: '+miss.join(', '):''}${scan.length?' — declared in the source but not seen by the engine: '+scan.join(', '):''}`);
   c.run(SETUP(true));try{observe(c);ok(true,`${lang} observer: observation complete (no unreadable binding or accessor)`);}catch(e){ok(false,`${lang} observer: ${e.message}`);}}
  const lanesHere=(()=>{const c=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});c.run(SETUP(true));return statusLanes(c);})();
  if(!lanesHere.length&&!expectStatus){ok(true,`${lang}: no status control on this code (historical presentation) — inspection probes not applicable`);}
  else{
   ok(JSON.stringify(lanesHere)==='[0,1,2]',`${lang}: status control present on lanes 0, 1, 2 (found: ${JSON.stringify(lanesHere)})`);
   for(const sel of [true,false]){
    const expect=historicalLane(hist,lang,sel);
    for(const l of [0,1,2])for(const taps of [1,2]){
     const tag=`${lang} lane ${l} ${['own','foe','off'][l]}, ${sel?'card selected':'no selection'}, ${taps} tap(s)`;
     await probe(tag,async()=>{
      const A=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator}),B=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});
      A.run(SETUP(sel));B.run(SETUP(sel));await A.drain();await B.drain();
      if(!statusLanes(A).includes(l))throw Error(`no status control on lane ${l} — nothing to inspect`);
      const o0=observe(A);
      for(let i=0;i<taps;i++){tapStatus(A,l);tapEmpty(B);}
      const o1=observe(A),e=expect[l],info=A.run('G.info')||'';
      ok(!!e&&info.includes(e.name)&&info.includes(e.rule)&&info.includes(e.status)&&!expect.some((x,j)=>j!==l&&x&&x.status!==e.status&&info.includes(x.status)),`${tag}: inspection shows «${e&&e.name}», its rule and «${e&&e.status}» (UI_HIST text)`);
      const s1=same(o0,o1);ok(s1.ok,`${tag}: game state unchanged (all bindings, identity, RNG, storage, timers)${s1.ok?'':' — '+s1.text}`,s1);
      await A.drain();await B.drain();
      ok(A.timers()===0,`${tag}: deferred work fully drained (queue ${A.timers()})`);
      const a2=observe(A),s2=same(o0,a2);ok(s2.ok,`${tag}: after deferred work (timers, microtasks): state unchanged${s2.ok?'':' — deferred: '+s2.text}`,s2);
      const sp=same(observe(B,SC.PRESENTATION,false),observe(A,SC.PRESENTATION,false));ok(sp.ok,`${tag}: equal to the paired context without inspection${sp.ok?'':' — '+sp.text}`,sp);
      const sa=A.run('JSON.stringify(Array.from({length:8},()=>rand()))'),sb=B.run('JSON.stringify(Array.from({length:8},()=>rand()))');
      ok(sa===sb,`${tag}: next 8 engine random draws equal to the paired context${sa===sb?'':' — RNG stream differs'}`);
     });
    }
   }
   // placement: exact transition against an independently derived expectation
   {const tag=`${lang} placement: tap on the body of lane 2`;
    await probe(tag,async()=>{
     const A=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator}),E=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});
     A.run(SETUP(true));E.run(SETUP(true));await A.drain();await E.drain();
     const uid=A.run('G.sel'),e0=observe(E);observe(A);
     tapLane(A,2);const k=E.run(EXPECTED_PLACE(2));tapEmpty(E);
     const e1=observe(E),a1=observe(A);
     const nontrivial=SC.compareAll(e0.state,e1.state).length;
     ok(nontrivial>=6&&k>0,`${tag}: expected transition is not trivial (${nontrivial} differences, cost ${k})`);
     ok(A.run(`G.board[2].at(-1).uid===${uid}&&!G.hand.p.some(c=>c.uid===${uid})`),`${tag}: card ${uid} moved from the hand to lane 2`);
     const s=same(e1,a1);ok(s.ok,`${tag}: state = expected transition exactly (all bindings, identity, RNG, storage, timers)${s.ok?'':' — '+s.text}`,s);
     await A.drain();await E.drain();const s2=same(observe(E),observe(A));
     ok(s2.ok,`${tag}: after deferred work still = expected transition${s2.ok?'':' — deferred: '+s2.text}`,s2);
    });}
   // choices open through the real UI port
   for(const [kind,open] of [['list-card',"matchView.chooseCard('list-card',__t_T,G.hand.e.slice(0,3),true)"],['board-card',"(G.board[0].push(Object.assign(inst(CARDS.find(d=>d.id==='k1'),'e'),{lane:0,revealed:true})),G.board[1].push(Object.assign(inst(CARDS.find(d=>d.id==='k2'),'e'),{lane:1,revealed:true})),matchView.chooseCard('board-card',__t_T,[G.board[0].at(-1),G.board[1].at(-1)],true))"],['lane (other lanes are targets)',"matchView.chooseLane(__t_T,[1,2],true)"]]){
    const tag=`${lang} pending choice ${kind}: tap on the lane 0 status`;
    await probe(tag,async()=>{
     const A=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator}),B=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});
     for(const c of [A,B]){c.run(SETUP(true));c.run(`globalThis.__t_T='Астромантка: выбери карту';globalThis.__t_res='pending';globalThis.__t_p=${open};__t_p.then(v=>{__t_res=v&&v.uid?v.uid:v;})`);await c.drain();}
     if(!statusLanes(A).includes(0))throw Error('no status control on lane 0 during the choice');
     const o0=observe(A,[]);tapStatus(A,0);tapEmpty(B);const o1=observe(A,[]);await A.drain();await B.drain();const a2=observe(A,[]);
     const s1=same(o0,o1),s2=same(o0,a2),sp=same(observe(B,[],false),observe(A,[],false)),pend=A.run('__t_res')==='pending';
     ok(s1.ok&&s2.ok&&sp.ok&&pend,`${tag}: choice (identity, kind, title, options in order, resolve) and every other state unchanged, promise still pending${!s1.ok?' — '+s1.text:!s2.ok?' — deferred: '+s2.text:!sp.ok?' — vs paired: '+sp.text:!pend?' — choice resolved':''}`,!s1.ok?s1:!s2.ok?s2:sp);
    });
   }
   {const tag=`${lang} pending lane choice targeting lane 2: tap on its status = tap on its body (modal semantics)`;
    await probe(tag,async()=>{
     const A=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator}),C=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});
     for(const c of [A,C]){c.run(SETUP(true));c.run(`globalThis.__t_res='pending';matchView.chooseLane('Галактика: выбери правило для отключения',[2],true).then(v=>{__t_res=v;})`);await c.drain();}
     tapStatus(A,2);tapLane(C,2);await A.drain();await C.drain();
     const s=same(observe(C,SC.PRESENTATION,false),observe(A,SC.PRESENTATION,false));
     ok(s.ok&&A.run('__t_res')===2&&C.run('__t_res')===2,`${tag}${!s.ok?' — '+s.text:A.run('__t_res')!==2?' — resolved with '+A.run('__t_res'):''}`,s);
    });}
   {const tag=`${lang} engine choice with a status on the board (ast match, seed 4801)`;
    const play=async(c,probeFn)=>{c.run('FAST=true');c.flush();c.run(`pickedHero='ast';heroPick();startMatch(false);render()`);c.flush();let hit=null;
     for(let t=1;t<=6;t++){c.run("setAiStrategy('p','novice');aiPlan('p');render()");
      let done=false,err=null;Promise.resolve(c.run('endTurn()')).then(()=>{done=true;},e=>{err=e;done=true;});
      for(let i=0;i<20000&&!done;i++){await new Promise(r=>setImmediate(r));c.flush();
       if(!done&&c.run('!!astroChoice')){const ls=statusLanes(c);if(!hit&&ls.length)hit=await probeFn(c,ls);
        c.run("finishAstroChoice(astroChoice.kind==='lane'?astroChoice.lanes[0]:astroChoice.cards[0])");}}
      if(err)throw err;}
     c.flush();await c.drain();return hit;};
    await probe(tag,async()=>{
     const A=makeCtx(src,{seed:4801,navigator:LANGS[lang].navigator}),B=makeCtx(src,{seed:4801,navigator:LANGS[lang].navigator});
     let res=null;
     await play(A,async(c,ls)=>{const l=ls.find(x=>!c.run(`astroChoice.kind==='lane'&&astroChoice.lanes.includes(${x})`));if(l===undefined)return null;
      const o0=observe(c,[]);const k=c.run('astroChoice.kind');tapStatus(c,l);const o1=observe(c,[]);res={l,k,s:same(o0,o1)};return res;});
     await play(B,async(c,ls)=>{const l=ls.find(x=>!c.run(`astroChoice.kind==='lane'&&astroChoice.lanes.includes(${x})`));if(l===undefined)return null;tapEmpty(c);return {l};});
     ok(!!res,`${tag}: an engine choice with a non-target status was reached and probed`);
     if(res)ok(res.s.ok,`${tag}: tap on lane ${res.l} status during the ${res.k} choice changes nothing (choice, state, RNG)${res.s.ok?'':' — '+res.s.text}`,res.s);
     const s=same(observe(B,SC.PRESENTATION,false),observe(A,SC.PRESENTATION,false));
     ok(s.ok,`${tag}: the match played to the result equals the paired match without the tap (state, RNG, storage)${s.ok?'':' — '+s.text}`,s);
    });}
  }
 }
 return rows;
}
// ---------- controls ----------
const HANDLER="if(st){G.info=locInspect(+st.dataset.l);render();return;}";
const BOARD="$('board').addEventListener('click',e=>{if(!G||Date.now()<suppressClickUntil)return;";
const PLACE="place('p',sel,l);tutorialEvent('place');G.sel=null;";
const ins=(at,code)=>{const k=at===HANDLER?'if(st){':at===PLACE?PLACE:'return;';return [at,at.replace(k,at===PLACE?PLACE+code:k+code)];};
const MUT=[
 // inspection [name, [from,to], reasons — each must appear in a FAIL line of the given scope]
 ['own deck: a card removed',ins(HANDLER,'G.deck.p.pop();'),['G.deck.p']],
 ['opponent deck: a card removed',ins(HANDLER,'G.deck.e.pop();'),['G.deck.e']],
 ['own deck: order changed',ins(HANDLER,'G.deck.p.push(G.deck.p.shift());'),['G.deck.p']],
 ['opponent deck: order changed',ins(HANDLER,'G.deck.e.reverse();'),['G.deck.e']],
 ['RNG advanced alone (rng.next)',ins(HANDLER,'rng.next();'),['RNG stream']],
 ['RNG advanced alone (Math.random)',ins(HANDLER,'Math.random();'),['RNG stream']],
 ['UID advanced',ins(HANDLER,'UID++;'),['UID']],
 ['card identity replaced (same data)',ins(HANDLER,'G.hand.p[0]=Object.assign({},G.hand.p[0]);'),['identity']],
 ['selection changed',ins(HANDLER,'G.sel=null;'),['G.sel']],
 ['temporary effect changed',ins(HANDLER,'G.surcharge.p=1;'),['G.surcharge']],
 ['journal changed',ins(HANDLER,"logLines.push('x');"),['logLines']],
 ['AI public history changed',ins(HANDLER,'publicHistory().destroyed.e.push(0);'),['AI_PUBLIC_HISTORY']],
 ['progress / storage written',ins(HANDLER,"localStorage.setItem('gifted-tutorial-v1','done');"),['storage changed']],
 ['tutorial progress changed',ins(HANDLER,'tutorialStep++;'),['tutorialStep']],
 ['interaction guard changed',ins(HANDLER,'suppressClickUntil=1;'),['suppressClickUntil']],
 ['new global state created',ins(HANDLER,'globalThis.hiddenFlag=1;'),['hiddenFlag','paired']],
 ['deferred mutation (timer)',ins(HANDLER,'setTimeout(()=>{G.hand.e.reverse();},0);'),['deferred']],
 ['deferred mutation (microtask)',ins(HANDLER,'Promise.resolve().then(()=>{G.deck.e.pop();});'),['deferred']],
 ['combined PI #7472962820 (rng.next + own deck pop)',ins(HANDLER,'rng.next();G.deck.p.pop();'),['G.deck.p']],
 ['pending choice resolved by the status tap',ins(BOARD,"if(astroChoice&&e.target.closest('.loc-status')&&astroChoice.kind!=='lane'){finishAstroChoice(null);return;}"),['choice resolved','astroChoice']],
 ['pending choice options reordered',ins(BOARD,"if(astroChoice&&astroChoice.cards&&e.target.closest('.loc-status')){astroChoice.cards.reverse();return;}"),['astroChoice.cards']],
 ['pending choice replaced (same content)',ins(BOARD,"if(astroChoice&&astroChoice.kind!=='lane'&&e.target.closest('.loc-status')){astroChoice=Object.assign({},astroChoice);return;}"),['astroChoice (identity']],
 ['lane choice: status tap ignored instead of choosing',ins(BOARD,"if(astroChoice&&astroChoice.kind==='lane'&&e.target.closest('.loc-status'))return;"),['modal semantics']],
 ['inspection shows another lane',[HANDLER,"if(st){G.info=locInspect((+st.dataset.l+1)%3);render();return;}"],['inspection shows']],
 ['inspection without the rule text',["return `<b>${L.icon} ${locName(L)}</b><br>${locText(L)}${st?'<br>'+st:''}`;","return `<b>${L.icon} ${locName(L)}</b>${st?'<br>'+st:''}`;"],['inspection shows']],
 ['inspection plays the card (status branch removed)',[HANDLER,''],['inspection shows','G.hand']],
 ['status control missing on lane 1 (false non-applicability)',["${status?`<span class=\"st-mark","${status&&l!==1?`<span class=\"st-mark"],['status control present']],
 // placement: side effects during a LEGAL placement — each must fail the placement proof itself
 ['placement + UID++ (PI #7474201744)',ins(PLACE,'UID++;'),['placement','UID']],
 ['placement + own deck card removed',ins(PLACE,'G.deck.p.pop();'),['placement','G.deck.p']],
 ['placement + opponent deck card removed',ins(PLACE,'G.deck.e.pop();'),['placement','G.deck.e']],
 ['placement + own deck order',ins(PLACE,'G.deck.p.reverse();'),['placement','G.deck.p']],
 ['placement + opponent deck order',ins(PLACE,'G.deck.e.push(G.deck.e.shift());'),['placement','G.deck.e']],
 ['placement + RNG draw',ins(PLACE,'rng.next();'),['placement','RNG stream']],
 ['placement + journal line',ins(PLACE,"say('x');"),['placement','logLines']],
 ['placement + AI public history',ins(PLACE,'publicHistory().destroyed.p.push(0);'),['placement','AI_PUBLIC_HISTORY']],
 ['placement + storage',ins(PLACE,"localStorage.setItem('x','1');"),['placement','storage']],
 ['placement + deferred mutation',ins(PLACE,'setTimeout(()=>{G.deck.e.pop();},0);'),['placement','deferred']],
 ['placement + other hand card strength',ins(PLACE,'if(G.hand.p[0])G.hand.p[0].buff=(G.hand.p[0].buff||0)+1;'),['placement','G.hand.p.0.buff']],
 ['placement + other hand card identity',ins(PLACE,'if(G.hand.p[0])G.hand.p[0]=Object.assign({},G.hand.p[0]);'),['placement','G.hand.p.0 (identity']],
 ['placement + hand order',ins(PLACE,'G.hand.p.reverse();'),['placement','G.hand.p']],
 ['placement + extra card moved to the lane',ins(PLACE,'{const x=G.hand.p.shift();if(x){x.lane=2;G.board[2].push(x);}}'),['placement','G.board.2']],
 ['placement + placed card extra field',ins(PLACE,'sel.buff=1;'),['placement','buff']],
 ['placement + other lane changed',ins(PLACE,"G.board[1].push(inst(CARDS[0],'e'));"),['placement','G.board.1']],
 ['placement + wrong energy',ins(PLACE,'G.spent.p++;'),['placement','G.spent.p']],
 ['placement + selection kept',[PLACE,"place('p',sel,l);tutorialEvent('place');G.sel=sel.uid;"],['placement','G.sel']],
];
const FIXTURE_NEG=[
 ['observer: incomplete fixture (locales/en.js missing)',d=>fs.rmSync(path.join(d,'locales/en.js')),['incomplete fixture']],
 ['observer: incomplete fixture (tutorial.js missing)',d=>fs.rmSync(path.join(d,'tutorial.js')),['incomplete fixture']],
 ['observer: game state behind a global accessor (unreadable)',d=>fs.appendFileSync(path.join(d,'game.js'),"\n(()=>{let s=0;Object.defineProperty(globalThis,'secretState',{get(){return s;},configurable:true});})();\n"),['observation incomplete']],
 ['observer: binding without initializer changed by the inspection',d=>{const f=path.join(d,'game.js');let g=fs.readFileSync(f,'utf8');g=g.replace(HANDLER,"if(st){lateBound=1;G.info=locInspect(+st.dataset.l);render();return;}")+'\nlet lateBound;\n';fs.writeFileSync(f,g);},['lateBound']],
];
const POSITIVE_EXTRA=[['presentation-only update (render twice)',[HANDLER,"if(st){G.info=locInspect(+st.dataset.l);render();render();return;}"]]];
const copyTree=(s,d)=>{for(const f of ['game.js','tutorial.js','index.html','manifest.json','locales/en.js','styles.css']){if(!fs.existsSync(path.join(s,f)))continue;fs.mkdirSync(path.dirname(path.join(d,f)),{recursive:true});fs.copyFileSync(path.join(s,f),path.join(d,f));}};
function histFiles(){const h={};for(const f of ['game.js','tutorial.js','locales/en.js'])h[f]=M.gitShow(REPO,M.UI_HIST,f);return h;}
async function controls(root,hist){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'status-inspection-'));const out=[];
 const run=async(name,mut,want)=>{const d=path.join(tmp,'c'+out.length);copyTree(root,d);
  if(typeof mut==='function')mut(d);else if(mut){const g=read(d,'game.js'),n=g.split(mut[0]).length-1;if(n!==1){out.push([name,'FAIL',`anchor found ${n}×`,0]);return;}fs.writeFileSync(path.join(d,'game.js'),g.replace(mut[0],()=>mut[1]));}
  const r=await inspection(d,hist,{expectStatus:true}),fr=r.filter(x=>x[0]==='FAIL'),f=fr.map(x=>x[1]);
  if(!want){out.push([name,!f.length?'PASS':'FAIL',f[0]||`${r.length} checks`,f.length]);return;}
  const scope=want[0]==='placement'?want.slice(1):want,needPlace=want[0]==='placement';
  // the reason is looked up in the message AND in the complete structured difference list (not only the printed 3)
  const hit=fr.some(x=>(!needPlace||x[1].includes('placement:'))&&scope.some(w=>x[1].includes(w)||(x[2]||[]).some(p=>p.includes(w))));
  out.push([name,hit?'DETECTED':'FAIL',f.length?(hit?'':'missing reason ['+want.join(' | ')+'] — got: ')+f.slice(0,2).join(' || '):'mutation passed',f.length]);};
 try{await run('positive: unmodified fixture',null,null);for(const [n,m] of POSITIVE_EXTRA)await run('positive: '+n,m,null);for(const [n,m,w] of MUT)await run(n,m,w);for(const [n,m,w] of FIXTURE_NEG)await run(n,m,w);}
 finally{fs.rmSync(tmp,{recursive:true,force:true});}
 return out;
}
module.exports={inspection,controls,topLevelNames,histFiles,historicalLane,SETUP,EXPECTED_PLACE,REQUIRED,MUT};
if(require.main===module)(async()=>{
 const args=process.argv.slice(2),root=path.resolve(args.find(a=>!a.startsWith('--'))||REPO);
 let hist;try{hist=histFiles();}catch(e){console.error('INTEGRITY FAIL: UI_HIST not available in git objects');process.exit(2);}
 {const bad=SC.selfTest().filter(r=>!r[1]);if(bad.length){console.error('INTEGRITY FAIL: comparator self-test: '+bad.map(r=>r[0]).join('; '));process.exit(2);}}
 if(args.includes('--controls')){const rows=await controls(root,hist);
  console.log('| Control | Result | FAIL lines | Reason |\n|---|---|---|---|');for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${r[3]} | ${String(r[2]).replace(/\|/g,'\\|').slice(0,230)} |`);
  const pos=rows.filter(r=>r[0].startsWith('positive')),bad=rows.filter(r=>r[0].startsWith('positive')?r[1]!=='PASS':r[1]!=='DETECTED');
  if(bad.length){console.error(`FAIL: ${bad.length} control(s) not as expected`);process.exit(1);}
  console.log(`PASS: ${pos.length} positive and ${rows.length-pos.length}/${MUT.length+FIXTURE_NEG.length} negative controls, each refused by the inspection/placement proof for its own reason`);return;}
 const rows=await inspection(root,hist,{expectStatus:args.includes('--expect-status')});for(const [s,m] of rows)console.log(`  ${s} ${m}`);
 const bad=rows.filter(r=>r[0]==='FAIL').length;if(bad){console.error(`FAIL: ${bad} inspection check(s)`);process.exit(1);}
 console.log(`PASS: status inspection and placement — ${rows.length} checks (diagnostic, fake DOM; not UI-A acceptance)`);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
