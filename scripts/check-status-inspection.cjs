#!/usr/bin/env node
// #96 cycle 2 (PI #7472962820, Architect #7472998086): completeness of the "inspection changes nothing" proof for the
// authorised lane status control. Diagnostic, read-only; runs the code of a given tree in a fake DOM (no game change).
//
// What is observed (fail closed — an observer that cannot be read, or a required binding that is not found, is a FAIL):
//  * EVERY top-level binding of tutorial.js + game.js (let/const/var/function, found by scanning the source, not a
//    hand-picked list): G with both decks in order, hands, board, card objects and their UIDs, selection, energy,
//    turn, phase, temporary effects, blocks, traps; UID (allocation), rng binding, logLines, astroChoice (kind, title,
//    options in order, lanes, the resolve function), tutorial state/step, game mode, AI memory/statistics, function
//    bindings. Deep, with object IDENTITY (a persistent WeakMap: a replaced object or function is a difference).
//  * Outside the engine: localStorage, the pending timer queue (deferred work), the random stream (state and number of
//    draws of the seeded Math.random — the only random source of the game: rng.next() calls Math.random()).
//  * Only presentation may change: G.info (the inspection text, itself asserted to be exactly the location of the
//    tapped lane with its rule and full status text, taken from the UNCHANGED UI_HIST board) and infoLastHtml (render
//    cache of the info panel). No other exclusion.
// How the random stream is compared without disturbing it: its state is read from the harness (not by drawing), the
// draws are counted; after the comparison, a PAIRED context (same seed, same setup and actions, no inspection) and the
// inspected one both draw 8 values through the engine rand() (sacrificial) and must agree. Deferred effects: timers
// and microtasks are flushed (deterministic), then the full state is compared again with the paired context.
// The paired context receives the same tap on an empty board area (the click guard reads the clock once; animation
// markers flash/revAt derive from that clock), so the only difference between the two runs is the status target.
// Scenarios: RU and EN; own blocked / opponent blocked / rule disabled; with and without a selected playable card;
// one tap and repeated taps; open choices through the real UI port (list-card, board-card, lane — a lane choice whose
// target lane is tapped must behave exactly as tapping the lane body: the authorised modal semantics, compared with a
// paired context); a choice reached by the engine in a real match (Astromancer, status on the board), then played to
// the result and compared with the paired match. Positive control: tapping the body of the playable lane places
// exactly the selected card on that lane and spends exactly its cost.
// --controls <fixture>: mutations of the fixture's inspection path must each fail HERE for their own reason.
// Usage: node scripts/check-status-inspection.cjs <root> [--controls]
'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),vm=require('vm');
const RU=require('./check-ru-preservation.cjs'),M=require('./ui-status-markup.cjs');
const REPO=path.join(__dirname,'..');
const PRESENTATION=['G.info','infoLastHtml'];
const REQUIRED=['G','UID','rng','logLines','astroChoice','tutorialState','tutorialStep','tutorialActive','gameMode','matchView'];
const LANGS={ru:{navigator:{language:'ru-RU',languages:['ru-RU']},withEn:false},en:{navigator:{language:'en-US',languages:['en-US']},withEn:true}};
const read=(dir,f)=>fs.existsSync(path.join(dir,f))?fs.readFileSync(path.join(dir,f),'utf8'):null;

// ---------- top-level bindings, scanned from the source ----------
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
// ---------- observation context ----------
const OBS_SRC=`globalThis.__OBS=(names,excl,identity)=>{
 const ids=globalThis.__ids||(globalThis.__ids=new WeakMap());
 const idOf=o=>{if(!ids.has(o))ids.set(o,globalThis.__nid=(globalThis.__nid||0)+1);return ids.get(o);};
 const seen=new Map(),missing=[];
 const ser=(v,p)=>{if(excl.includes(p))return '<presentation>';const t=typeof v;
  if(v===null||t==='boolean'||t==='string')return v;if(t==='number')return Number.isFinite(v)?v:String(v);
  if(t==='undefined')return '<undefined>';if(t==='bigint'||t==='symbol')return t+':'+String(v);
  const id=identity?idOf(v):0;
  if(t==='function')return 'ƒ'+(identity?'#'+id:'')+':'+v.name;
  if(seen.has(v))return {'<ref>':seen.get(v),'#':id};seen.set(v,p);
  if(v instanceof Promise)return {'<promise>':id};
  if(v instanceof WeakMap||v instanceof WeakSet)return {'<weak>':id};
  if(v instanceof Map)return {'#':id,'<map>':[...v].map(([k,x],i)=>[ser(k,p+'.<k'+i+'>'),ser(x,p+'.<v'+i+'>')])};
  if(v instanceof Set)return {'#':id,'<set>':[...v].map((x,i)=>ser(x,p+'.<'+i+'>'))};
  const o={'#':id};if(Array.isArray(v))o['<len>']=v.length;
  for(const k of Object.getOwnPropertyNames(v)){if(Array.isArray(v)&&k==='length')continue;const d=Object.getOwnPropertyDescriptor(v,k);o[k]='value' in d?ser(d.value,p+'.'+k):'<accessor>';}
  const pr=Object.getPrototypeOf(v);if(pr&&pr!==Object.prototype&&pr!==Array.prototype)o['<proto>']=ser(pr,p+'.<proto>');
  return o;};
 const out={};for(const n of names){let v;try{v=(0,eval)(n);}catch(e){missing.push(n);continue;}out[n]=ser(v,n);}
 return JSON.stringify({out,missing});};`;
function makeCtx(src,{seed,navigator}){
 const d=RU.makeDom(),timers=[],storage={};let x=seed>>>0,draws=0,clock=1764000000000;
 const m=Object.create(Math);m.random=()=>{draws++;return (x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296;};
 const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[clock]));}static now(){return clock+=16;}};
 const g={console,Math:m,Date:FakeDate,performance:{now:()=>clock},Promise,setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},
  requestAnimationFrame:fn=>{timers.push(fn);return timers.length;},localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=String(v);},removeItem:k=>{delete storage[k];}},
  document:d.document,window:d.window,location:{href:'about:blank'},Intl};
 if(navigator)g.navigator=navigator;
 const ctx=vm.createContext(g);vm.runInContext(src,ctx);vm.runInContext(OBS_SRC,ctx);
 const run=s=>vm.runInContext(s,ctx);
 const flush=()=>{for(let i=0;i<50&&timers.length;i++)timers.splice(0).forEach(fn=>fn());};
 const drain=async()=>{for(let i=0;i<30;i++){await new Promise(r=>setImmediate(r));flush();}};
 const fire=(id,type,ev)=>{for(const f of d.getElementById(id)._on[type]||[])f(ev);};
 return {run,flush,drain,fire,rng:()=>({x,draws}),timers:()=>timers.length,storage:()=>JSON.stringify(storage),ctx};
}
// ---------- comparison ----------
function diff(a,b,p='',out=[],skipId=false){
 if(out.length>=12)return out;
 if(a===b)return out;
 if(typeof a!=='object'||typeof b!=='object'||a===null||b===null){out.push(`${p||'(root)'}: ${JSON.stringify(a)?.slice(0,60)} → ${JSON.stringify(b)?.slice(0,60)}`);return out;}
 for(const k of new Set([...Object.keys(a),...Object.keys(b)])){if(skipId&&k==='#')continue;
  if(!(k in a)||!(k in b)){out.push(`${p}.${k}: ${k in a?'removed':'added'}`);continue;}
  diff(a[k],b[k],k==='#'?p+' (identity)':(p?p+'.':'')+k,out,skipId);}
 return out;
}
function observe(c,names,excl=PRESENTATION,identity=true){
 const r=JSON.parse(c.run(`__OBS(${JSON.stringify(names)},${JSON.stringify(excl)},${identity})`));
 return {state:r.out,missing:r.missing,rng:c.rng(),timers:c.timers(),storage:c.storage()};
}
const srcOf=(dir,lang)=>{const g=read(dir,'game.js'),t=read(dir,'tutorial.js'),e=read(dir,'locales/en.js');
 if(!g||!t||(LANGS[lang].withEn&&!e))throw Error(`incomplete fixture ${dir}: game.js/tutorial.js${LANGS[lang].withEn?'/locales/en.js':''} missing`);
 return (LANGS[lang].withEn?e+'\n':'')+t+'\n'+g;};
const SETUP=(sel)=>"FAST=true;newGame('eng');G.locs=LOCS.slice(0,3);G.locRev=[true,true,true];G.turn=3;G.spent={p:0,e:0};G.phase='plan';"+
 "G.blockedUntil.p[0]=G.turn;G.blockedUntil.e[1]=G.turn;G.locDisabledUntil[2]=G.turn;"+
 "G.hand.p.unshift(inst(CARDS.find(d=>d.id==='e1'),'p'));"+(sel?"G.sel=G.hand.p[0].uid;":"G.sel=null;")+"G.info=null;render()";
const tapStatus=(c,l)=>c.fire('board','click',{target:RU.target({'.loc-status':{dataset:{l:String(l)}},'.lane':{dataset:{l}},'.loc':{dataset:{l}}})});
// the paired context gets the same input on an empty board area (same clock read by the click guard, no target)
const tapEmpty=c=>c.fire('board','click',{target:RU.target({})});
const tapLane=(c,l)=>c.fire('board','click',{target:RU.target({'.lane':{dataset:{l}}})});
// expected inspection content from the UNCHANGED UI_HIST board in the same state and language
function historicalLane(hist,lang,sel){
 const c=makeCtx((LANGS[lang].withEn?hist['locales/en.js']+'\n':'')+hist['tutorial.js']+'\n'+hist['game.js'],{seed:4242,navigator:LANGS[lang].navigator});
 c.run(SETUP(sel));const b=c.run("document.getElementById('board').innerHTML");
 return [0,1,2].map(l=>{const seg=b.split(`<div class="loc`)[l+1]||'';const n=/<div class="ln">([^<]*)<\/div><div class="lt">([^]*?)<br>([^<]*)<\/div>/.exec(seg);return n?{name:n[1],rule:n[2],status:n[3]}:null;});
}

async function inspection(dir,hist){
 const rows=[];const ok=(c,m)=>rows.push([c?'PASS':'FAIL',m]);
 let names;try{const t=read(dir,'tutorial.js'),g=read(dir,'game.js');if(t===null||g===null)throw Error('incomplete fixture '+dir+': game.js/tutorial.js missing');names=topLevelNames(t+'\n'+g);}catch(e){ok(false,'observer: cannot scan the source: '+e.message);return rows;}
 const miss=REQUIRED.filter(n=>!names.includes(n));ok(!miss.length,`observer: ${names.length} top-level bindings scanned${miss.length?' — required binding(s) not found: '+miss.join(', '):''}`);
 for(const lang of ['ru','en']){
  let src;try{src=srcOf(dir,lang);}catch(e){ok(false,e.message);continue;}
  const has=(()=>{const c=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});c.run(SETUP(true));return /loc-status/.test(c.run("document.getElementById('board').innerHTML"));})();
  if(!has){ok(true,`${lang}: no status control on this code (historical presentation) — inspection probes not applicable`);continue;}
  for(const sel of [true,false]){
   const expect=historicalLane(hist,lang,sel);
   for(const l of [0,1,2])for(const taps of [1,2]){
    const tag=`${lang} lane ${l} ${['own','foe','off'][l]}, ${sel?'card selected':'no selection'}, ${taps} tap(s)`;
    const A=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator}),B=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});
    A.run(SETUP(sel));B.run(SETUP(sel));await A.drain();await B.drain();
    const o0=observe(A,names);if(o0.missing.length){ok(false,`${tag}: observer cannot read ${o0.missing.join(', ')}`);continue;}
    for(let i=0;i<taps;i++){tapStatus(A,l);tapEmpty(B);}
    const o1=observe(A,names),e=expect[l],info=A.run('G.info')||'';
    ok(!!e&&info.includes(e.name)&&info.includes(e.rule)&&info.includes(e.status)&&!expect.some((x,j)=>j!==l&&x&&info.includes(x.status)&&x.status!==e.status),`${tag}: inspection shows «${e&&e.name}», its rule and «${e&&e.status}» (UI_HIST text)`);
    const dI=diff(o0.state,o1.state);ok(!dI.length,`${tag}: game state unchanged (all bindings, identity)${dI.length?' — '+dI.slice(0,3).join('; '):''}`);
    ok(o1.rng.x===o0.rng.x&&o1.rng.draws===o0.rng.draws,`${tag}: RNG stream untouched (state ${o0.rng.x}→${o1.rng.x}, draws ${o0.rng.draws}→${o1.rng.draws})`);
    ok(o1.storage===o0.storage,`${tag}: storage unchanged`);
    ok(o1.timers===o0.timers,`${tag}: no deferred work scheduled (timers ${o0.timers}→${o1.timers})`);
    await A.drain();await B.drain();
    const a2=observe(A,names),b2=observe(B,names,PRESENTATION,false),a2p=observe(A,names,PRESENTATION,false);
    const dD=diff(o0.state,a2.state);ok(!dD.length,`${tag}: after deferred work (timers, microtasks): state unchanged${dD.length?' — deferred: '+dD.slice(0,3).join('; '):''}`);
    const dP=diff(b2.state,a2p.state);ok(!dP.length&&a2.rng.x===b2.rng.x&&a2.storage===b2.storage,`${tag}: equal to the paired context without inspection${dP.length?' — '+dP.slice(0,3).join('; '):a2.rng.x!==b2.rng.x?' — RNG stream differs':''}`);
    const sa=A.run('JSON.stringify(Array.from({length:8},()=>rand()))'),sb=B.run('JSON.stringify(Array.from({length:8},()=>rand()))');
    ok(sa===sb,`${tag}: next 8 engine random draws equal to the paired context${sa===sb?'':' — RNG stream differs'}`);
   }
  }
  // positive control: the lane body places exactly the selected card on that lane for exactly its cost
  {const A=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});A.run(SETUP(true));await A.drain();
   const before=JSON.parse(A.run("JSON.stringify({uid:G.sel,cost:effCost('p',G.hand.p[0]),spent:G.spent.p,hand:G.hand.p.map(c=>c.uid),lane:G.board[2].map(c=>c.uid),deck:G.deck})"));const o0=observe(A,names);
   tapLane(A,2);
   const after=JSON.parse(A.run("JSON.stringify({sel:G.sel,spent:G.spent.p,hand:G.hand.p.map(c=>c.uid),lane:G.board[2].map(c=>({uid:c.uid,owner:c.owner,pending:c.pending,lane:c.lane})),deck:G.deck})"));
   const placed=after.lane[after.lane.length-1]||{};
   ok(placed.uid===before.uid&&placed.owner==='p'&&placed.pending===true&&placed.lane===2&&after.lane.length===before.lane.length+1&&!after.hand.includes(before.uid)&&after.hand.length===before.hand.length-1&&after.spent===before.spent+before.cost&&before.cost>0&&after.sel===null&&JSON.stringify(after.deck)===JSON.stringify(before.deck),
    `${lang}: control — a tap on the body of lane 2 places exactly card ${before.uid} on lane 2 (pending, own), energy ${before.spent}→${after.spent} (cost ${before.cost}), decks unchanged`);
   const o1=observe(A,names);const allowed=/^(G\.hand\.p|G\.board\.2|G\.spent\.p|G\.sel|G\.info|infoLastHtml)/;const d=diff(o0.state,o1.state).filter(x=>!allowed.test(x));
   ok(!d.length,`${lang}: control — placement changes only hand, lane 2, energy and selection${d.length?' — also '+d.slice(0,3).join('; '):''}`);}
  // choices open through the real UI port (matchView.chooseCard / chooseLane)
  for(const [kind,open] of [['list-card',"matchView.chooseCard('list-card',CHOICE_T,G.hand.e.slice(0,3),true)"],['board-card',"(G.board[0].push(Object.assign(inst(CARDS.find(d=>d.id==='k1'),'e'),{lane:0,revealed:true})),G.board[1].push(Object.assign(inst(CARDS.find(d=>d.id==='k2'),'e'),{lane:1,revealed:true})),matchView.chooseCard('board-card',CHOICE_T,[G.board[0].at(-1),G.board[1].at(-1)],true))"],['lane (other lanes are targets)',"matchView.chooseLane(CHOICE_T,[1,2],true)"]]){
   const tag=`${lang} pending choice ${kind}: tap on the lane 0 status`;
   const A=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator}),B=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});
   for(const c of [A,B]){c.run(SETUP(true));c.run(`globalThis.CHOICE_T='Астромантка: выбери карту';globalThis.__res='pending';globalThis.__p=${open};__p.then(v=>{__res=v&&v.uid?v.uid:v;})`);await c.drain();}
   const o0=observe(A,names,[]);tapStatus(A,0);tapEmpty(B);const o1=observe(A,names,[]);await A.drain();await B.drain();const a2=observe(A,names,[]),b2=observe(B,names,[],false),a2p=observe(A,names,[],false);
   const d=diff(o0.state,o1.state),dd=diff(o0.state,a2.state),dp=diff(b2.state,a2p.state);
   ok(!d.length&&!dd.length&&!dp.length&&A.run('__res')==='pending'&&a2.rng.x===o0.rng.x&&a2.rng.draws===o0.rng.draws,`${tag}: choice (identity, kind, title, options in order, resolve) and every other state unchanged, promise still pending${d.length?' — '+d.slice(0,3).join('; '):dd.length?' — deferred: '+dd.slice(0,3).join('; '):dp.length?' — vs paired: '+dp.slice(0,3).join('; '):A.run('__res')!=='pending'?' — choice resolved':''}`);
  }
  {const tag=`${lang} pending lane choice targeting lane 2: tap on its status = tap on its body (modal semantics)`;
   const A=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator}),C=makeCtx(src,{seed:4242,navigator:LANGS[lang].navigator});
   for(const c of [A,C]){c.run(SETUP(true));c.run(`globalThis.__res='pending';matchView.chooseLane('Галактика: выбери правило для отключения',[2],true).then(v=>{__res=v;})`);await c.drain();}
   tapStatus(A,2);tapLane(C,2);await A.drain();await C.drain();
   const a=observe(A,names,PRESENTATION,false),c=observe(C,names,PRESENTATION,false),d=diff(c.state,a.state);
   ok(!d.length&&A.run('__res')===2&&C.run('__res')===2&&a.rng.x===c.rng.x,`${tag}${d.length?' — '+d.slice(0,3).join('; '):A.run('__res')!==2?' — resolved with '+A.run('__res'):''}`);}
  // a choice reached by the engine in a real match (Astromancer), with a status on the board; played to the result
  {const tag=`${lang} engine choice with a status on the board (ast match, seed 4801)`;
   const play=async(c,probe)=>{c.run('FAST=true');c.flush();c.run(`pickedHero='ast';heroPick();startMatch(false);render()`);c.flush();let hit=null;
    for(let t=1;t<=6;t++){c.run("setAiStrategy('p','novice');aiPlan('p');render()");
     let done=false,err=null;Promise.resolve(c.run('endTurn()')).then(()=>{done=true;},e=>{err=e;done=true;});
     for(let i=0;i<20000&&!done;i++){await new Promise(r=>setImmediate(r));c.flush();
      if(!done&&c.run('!!astroChoice')){if(!hit&&/loc-status/.test(c.run("document.getElementById('board').innerHTML"))){const ls=[...new Set([...c.run("document.getElementById('board').innerHTML").matchAll(/loc-status[^"]*" data-l="(\d)"/g)].map(m=>+m[1]))];hit=await probe(c,ls);}
       c.run("finishAstroChoice(astroChoice.kind==='lane'?astroChoice.lanes[0]:astroChoice.cards[0])");}}
     if(err)throw err;}
    c.flush();await c.drain();return hit;};
   try{
    const A=makeCtx(src,{seed:4801,navigator:LANGS[lang].navigator}),B=makeCtx(src,{seed:4801,navigator:LANGS[lang].navigator});
    let probeRes=null;
    const ha=await play(A,async(c,ls)=>{const o0=observe(c,names,[]);const k=c.run('astroChoice.kind');const l=ls.find(x=>!c.run(`astroChoice.kind==='lane'&&astroChoice.lanes.includes(${x})`));
     if(l===undefined)return null;
     tapStatus(c,l);const o1=observe(c,names,[]);probeRes={l,k,d:diff(o0.state,o1.state),rng:o1.rng.x===o0.rng.x&&o1.rng.draws===o0.rng.draws};return {l,k};});
    const hb=await play(B,async(c,ls)=>{const l=ls.find(x=>!c.run(`astroChoice.kind==='lane'&&astroChoice.lanes.includes(${x})`));if(l===undefined)return null;tapEmpty(c);return {l};});
    if(!ha){ok(false,`${tag}: no engine choice with a status on the board was reached — fixture does not exercise the case`);}
    else{ok(!!probeRes,`${tag}: a probe was made`);if(probeRes)ok(!probeRes.d.length&&probeRes.rng,`${tag}: tap on lane ${probeRes.l} status during the ${probeRes.k} choice changes nothing (choice, state, RNG)${probeRes.d.length?' — '+probeRes.d.slice(0,3).join('; '):''}`);
     const a=observe(A,names,PRESENTATION,false),b=observe(B,names,PRESENTATION,false),d=diff(b.state,a.state);
     ok(!d.length&&a.rng.x===b.rng.x&&a.rng.draws===b.rng.draws&&a.storage===b.storage,`${tag}: the match played to the result equals the paired match without the tap (state, RNG ${a.rng.draws}/${b.rng.draws} draws, storage)${d.length?' — '+d.slice(0,3).join('; '):''}`);}
   }catch(e){ok(false,`${tag}: run failed: ${e.message}`);}}
 }
 return rows;
}
const HANDLER="if(st){G.info=locInspect(+st.dataset.l);render();return;}";
const BOARD="$('board').addEventListener('click',e=>{if(!G||Date.now()<suppressClickUntil)return;";
const ins=(at,code)=>[at,at.replace(at===HANDLER?'if(st){':'return;',at===HANDLER?'if(st){'+code:'return;'+code)];
const MUT=[
 // [name, [from,to], reasons]
 ['own deck: a card removed',ins(HANDLER,'G.deck.p.pop();'),['G.deck.p']],
 ['opponent deck: a card removed',ins(HANDLER,'G.deck.e.pop();'),['G.deck.e']],
 ['own deck: order changed',ins(HANDLER,'G.deck.p.push(G.deck.p.shift());'),['G.deck.p']],
 ['opponent deck: order changed',ins(HANDLER,'G.deck.e.reverse();'),['G.deck.e']],
 ['RNG advanced alone (rng.next)',ins(HANDLER,'rng.next();'),['RNG stream untouched','random draws']],
 ['RNG advanced alone (Math.random)',ins(HANDLER,'Math.random();'),['RNG stream untouched','random draws']],
 ['UID advanced',ins(HANDLER,'UID++;'),['UID']],
 ['card identity replaced (same data)',ins(HANDLER,'G.hand.p[0]=Object.assign({},G.hand.p[0]);'),['identity']],
 ['selection changed',ins(HANDLER,'G.sel=null;'),['G.sel']],
 ['temporary effect changed',ins(HANDLER,'G.surcharge.p=1;'),['G.surcharge']],
 ['journal changed',ins(HANDLER,"logLines.push('x');"),['logLines']],
 ['progress / storage written',ins(HANDLER,"localStorage.setItem('gifted-tutorial-v1','done');"),['storage unchanged']],
 ['tutorial progress changed',ins(HANDLER,'tutorialStep++;'),['tutorialStep']],
 ['deferred mutation (timer)',ins(HANDLER,'setTimeout(()=>{G.hand.e.reverse();},0);'),['deferred']],
 ['deferred mutation (microtask)',ins(HANDLER,'Promise.resolve().then(()=>{G.deck.e.pop();});'),['deferred']],
 ['combined PI mutation (rng.next + own deck pop)',ins(HANDLER,'rng.next();G.deck.p.pop();'),['G.deck.p']],
 ['pending choice resolved by the status tap',ins(BOARD,"if(astroChoice&&e.target.closest('.loc-status')&&astroChoice.kind!=='lane'){finishAstroChoice(null);return;}"),['choice resolved','astroChoice']],
 ['pending choice options reordered',ins(BOARD,"if(astroChoice&&astroChoice.cards&&e.target.closest('.loc-status')){astroChoice.cards.reverse();return;}"),['astroChoice.cards']],
 ['pending choice replaced (same content)',ins(BOARD,"if(astroChoice&&astroChoice.kind!=='lane'&&e.target.closest('.loc-status')){astroChoice=Object.assign({},astroChoice);return;}"),['astroChoice (identity)']],
 ['lane choice: status tap ignored instead of choosing',ins(BOARD,"if(astroChoice&&astroChoice.kind==='lane'&&e.target.closest('.loc-status'))return;"),['modal semantics']],
 ['inspection shows another lane',[HANDLER,"if(st){G.info=locInspect((+st.dataset.l+1)%3);render();return;}"],['inspection shows']],
 ['inspection without the rule text',["return `<b>${L.icon} ${locName(L)}</b><br>${locText(L)}${st?'<br>'+st:''}`;","return `<b>${L.icon} ${locName(L)}</b>${st?'<br>'+st:''}`;"],['inspection shows']],
 ['inspection plays the card (status branch removed)',[HANDLER,''],['inspection shows','G.hand']],
];
const FIXTURE_NEG=[
 ['observer: incomplete fixture (locales/en.js missing)',d=>fs.rmSync(path.join(d,'locales/en.js')),['incomplete fixture']],
 ['observer: incomplete fixture (tutorial.js missing)',d=>fs.rmSync(path.join(d,'tutorial.js')),['incomplete fixture','required binding']],
];
const POSITIVE_EXTRA=[['presentation-only update (render twice)',[HANDLER,"if(st){G.info=locInspect(+st.dataset.l);render();render();return;}"]]];
const copyTree=(s,d)=>{for(const f of ['game.js','tutorial.js','index.html','manifest.json','locales/en.js','styles.css']){if(!fs.existsSync(path.join(s,f)))continue;fs.mkdirSync(path.dirname(path.join(d,f)),{recursive:true});fs.copyFileSync(path.join(s,f),path.join(d,f));}};
function histFiles(){const h={};for(const f of ['game.js','tutorial.js','locales/en.js'])h[f]=M.gitShow(REPO,M.UI_HIST,f);return h;}
async function controls(root,hist){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'status-inspection-'));const out=[];
 const run=async(name,mut,want)=>{const d=path.join(tmp,'c'+out.length);copyTree(root,d);
  if(typeof mut==='function')mut(d);else if(mut){const g=read(d,'game.js'),n=g.split(mut[0]).length-1;if(n!==1){out.push([name,'FAIL',`anchor found ${n}×`]);return;}fs.writeFileSync(path.join(d,'game.js'),g.replace(mut[0],()=>mut[1]));}
  const r=await inspection(d,hist),f=r.filter(x=>x[0]==='FAIL').map(x=>x[1]),applicable=r.some(x=>/inspection shows/.test(x[1]));
  if(!want){out.push([name,!f.length&&applicable?'PASS':'FAIL',f[0]||(applicable?`${r.length} checks`:'no status control in the fixture')]);return;}
  const hit=f.length&&want.some(w=>f.some(x=>x.includes(w)));out.push([name,hit?'DETECTED':'FAIL',f.length?(hit?'':'missing reason ['+want.join(' | ')+'] — got: ')+f.slice(0,2).join(' || '):'mutation passed']);};
 try{await run('positive: unmodified fixture',null,null);for(const [n,m] of POSITIVE_EXTRA)await run('positive: '+n,m,null);for(const [n,m,w] of MUT)await run(n,m,w);for(const [n,m,w] of FIXTURE_NEG)await run(n,m,w);}
 finally{fs.rmSync(tmp,{recursive:true,force:true});}
 return out;
}
module.exports={inspection,controls,topLevelNames,histFiles,historicalLane,diff,OBS_SRC,PRESENTATION,REQUIRED,SETUP,MUT};
if(require.main===module)(async()=>{
 const args=process.argv.slice(2),root=path.resolve(args.find(a=>!a.startsWith('--'))||REPO);
 let hist;try{hist=histFiles();}catch(e){console.error('INTEGRITY FAIL: UI_HIST not available in git objects');process.exit(2);}
 if(args.includes('--controls')){const rows=await controls(root,hist);
  console.log('| Control | Result | Reason |\n|---|---|---|');for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${String(r[2]).replace(/\|/g,'\\|').slice(0,240)} |`);
  const bad=rows.filter(r=>r[0].startsWith('positive')?r[1]!=='PASS':r[1]!=='DETECTED');
  if(bad.length){console.error(`FAIL: ${bad.length} control(s) not as expected`);process.exit(1);}
  console.log(`PASS: ${rows.filter(r=>r[0].startsWith('positive')).length} positive and ${rows.length-rows.filter(r=>r[0].startsWith('positive')).length}/${MUT.length+FIXTURE_NEG.length} mutations refused by the inspection check for their own reason`);return;}
 const rows=await inspection(root,hist);for(const [s,m] of rows)console.log(`  ${s} ${m}`);
 const bad=rows.filter(r=>r[0]==='FAIL').length;if(bad){console.error(`FAIL: ${bad} inspection check(s)`);process.exit(1);}
 console.log(`PASS: status inspection — ${rows.length} checks (diagnostic, fake DOM; not UI-A acceptance)`);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
