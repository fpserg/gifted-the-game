#!/usr/bin/env node
// UI 2.0 P0 (#89, parent #53): B0-S — the semantic behaviour contract, separate from the historical B0.
// Read-only: loads game.js / tutorial.js in vm contexts and changes nothing. Not in CI (P1 is a separate decision).
//
// Why: B0 (scripts/behaviour-baseline.cjs) is frozen historical evidence; its tutorial/ui components hash the DOM
// and its rules component hashes the Russian journal text, so they change with any markup or text. B0-S hashes
// only the semantics of the same played scenarios (docs/ui-2.0/UI-00-contract-audit.md §6.2).
//
// Components:
//  novice, ai, balance  the EXISTING B0 computations (require('./behaviour-baseline.cjs').compute), not copies:
//            their hashes must equal the approved B0 values byte for byte (the bridge to B0).
//  rules-S   the 324 B0 positions; the state without the journal text, plus the journal as the events really
//            passed to say(): message key, parameters (card/location ids, numbers, masking '?'), order.
//  tutorial-S  "Первая битва", both initiative lots, the B0 steps, driven through the action port; projection of G,
//            tutorialState (error as key+params), hint state, storage, RNG, journal events; plus probes: a
//            refused move, a second endTurn during the reveal (re-entrancy block).
//  ui-S      one match per hero to the result, the B0 steps, through the action port; projection, pending
//            Astromancer choice (kind, options, title read by the AI), journal events, storage, RNG.
//  progress  progress and settings: lesson completion, language choice keeps every other key, leaving a match
//            during the reveal clears the session and the stale reveal cannot touch a new match.
//
// Projection (whitelist; an unknown field of G or of a card fails the run — every field is a conscious decision):
//  G: every field except  sel  (interaction state: set only by the UI, cleared by startTurn/endTurn; the contract
//     of selection is UI-C, mutations prove it is caught) and  info  (UI text, covered by UI-C and the text
//     contract). busy (the re-entrancy block of endTurn) IS projected.
//  card: every field except  def  (replaced by the stable id; names/texts are the text contract; numbers are in
//     the `data` part), flash and revAt (animation markers from the clock).
//
// The dual run (--dual) executes the historical B0 scenarios of rules/tutorial/ui in one process and hashes every step
// twice: the B0 v1 formula and the B0-S projection; a separate port-only run must give the same B0-S hashes.
// #96: it has two explicitly separated modes, both always run, each with its own table and verdict:
//  HISTORICAL  on the unchanged UI_HIST 81e3413 read from git objects (or --hist-root, verified byte for byte against
//              them): the raw B0 v1 hashes must reproduce the approved B0 component hashes (proof that it is the same
//              experiment), B0-S dual = port-only. This is the only place where B0 v1 can PASS (UI-00 §6.1).
//  CURRENT     on the code under test (--root, default this checkout): B0-S dual = port-only, navigation and journal
//              guards; the raw B0 v1 hashes are reported (a raw difference is listed per step and never called a
//              historical PASS); B0 v1 must equal the approved hashes after the ONE authorised mapping of the lane
//              status presentation (scripts/ui-status-markup.cjs) — every other byte of every step must be historical.
// A missing historical source, a failed mapping self-test or unverifiable expected texts: exit 2.
//
// Usage:
//   node scripts/behaviour-semantic.cjs --dual [--root=<dir>] [--hist-root=<UI_HIST copy>]  historical + current mode (#96)
//   node scripts/behaviour-semantic.cjs --write=<new file> [--root=<dir>]     write a candidate baseline (never over the approved one)
//   node scripts/behaviour-semantic.cjs --check=<file> [--only=...] [--root=<dir>]
// Exit codes: 0 GATE PASS — ONLY in approved mode (all three APPROVED pins set after the Architect decision) with all
// seven components identical; 1 DIFFERENT; 2 integrity/usage error; 3 DIAGNOSTIC ONLY — a partial run, or, in
// CANDIDATE mode (APPROVED empty, as in P0), a full match with a candidate ("CANDIDATE MATCH"), never a gate pass.
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const REPO=path.join(__dirname,'..');
const argv=process.argv.slice(2);
const arg=(k,d)=>{const a=argv.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;};
const flag=k=>argv.includes(`--${k}`);
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const ORDER=['novice','rules-S','tutorial-S','ui-S','progress','ai','balance'];
const B0_FILE=path.join(REPO,'docs/refactor-baseline/behaviour-baseline.json');

// ---------- the B0 DOM stub and UI context, reused from the protected B0 harness (not copied) ----------
function b0Factory(root){
 const src=fs.readFileSync(path.join(REPO,'scripts/behaviour-baseline.cjs'),'utf8');
 const a=src.indexOf('function makeDom(){'),b=src.indexOf('\n// ---------- components ----------');
 if(a<0||b<a)throw Error('cannot locate makeDom/uiContext in scripts/behaviour-baseline.cjs');
 const read=f=>fs.readFileSync(path.join(root,f),'utf8');
 return new Function('vm','read','console',src.slice(a,b)+'\nreturn {makeDom,uiContext};')(vm,read,console);
}

// ---------- in-context instrumentation: journal events, text->key resolution, projection ----------
// Installed after the game is loaded. tx is wrapped only to learn which key produced a text; an event is recorded
// only when that text is really passed to say() outside AI simulation worlds (their logs are discarded).
const INSTRUMENT=String.raw`
globalThis.__ev=[];globalThis.__tx=[];globalThis.__worldSays=0;
{const realTx=tx;tx=function(k,ru,p){const out=realTx(k,ru,p);__tx.push({k,p:p||null,out});if(__tx.length>400)__tx.splice(0,200);return out;};
 const realSay=say;say=function(t){
  if(aiWorldDepth>0){__worldSays++;return realSay(t);}
  let r=null;for(let i=__tx.length-1;i>=0;i--)if(__tx[i].out===t){r=__tx[i];break;}
  __ev.push(r?{key:r.k,params:__norm(r.p)}:{key:null,text:t});__tx.length=0;return realSay(t);};}
globalThis.__NAMES=(()=>{const c={},l={};for(const d of CARDS){if(c[d.name])throw Error('ambiguous card name '+d.name);c[d.name]=d.id;}for(const L of LOCS){if(l[L.name])throw Error('ambiguous location name '+L.name);l[L.name]=L.id;}return {c,l};})();
globalThis.__norm=p=>{if(!p)return null;const o={};for(const k of Object.keys(p).sort()){const v=p[k];
 o[k]=typeof v==='string'&&v!=='?'&&k==='card'&&__NAMES.c[v]?'card:'+__NAMES.c[v]:typeof v==='string'&&v!=='?'&&k==='loc'&&__NAMES.l[v]?'loc:'+__NAMES.l[v]:v;}return o;};
globalThis.__key=t=>{if(t==null)return null;for(let i=__tx.length-1;i>=0;i--)if(__tx[i].out===t)return {key:__tx[i].k,params:__norm(__tx[i].p)};return {key:null,textSha:t.length};};
globalThis.__G_FIELDS=['turn','fac','deck','discard','hand','board','locs','locRev','spent','discount','surcharge','surchargeTurn','blockedUntil','locDisabledUntil','trap','phase','busy','result'];
globalThis.__G_EXCLUDED=['sel','info'];
globalThis.__CARD_FIELDS=['uid','owner','lane','buff','revealed','pending','paid','usedDisc','usedSurcharge'];
globalThis.__CARD_EXCLUDED=['def','flash','revAt'];
globalThis.__card=c=>{for(const k of Object.keys(c))if(!__CARD_FIELDS.includes(k)&&!__CARD_EXCLUDED.includes(k))throw Error('unclassified card field '+k);
 return [c.def.id,...__CARD_FIELDS.map(k=>c[k])];};
globalThis.__projG=()=>{if(!G)return null;const o={};
 for(const k of Object.keys(G))if(!__G_FIELDS.includes(k)&&!__G_EXCLUDED.includes(k))throw Error('unclassified field G.'+k);
 for(const k of __G_FIELDS){const v=G[k];
  o[k]=k==='deck'||k==='discard'||k==='hand'?{p:v.p.map(__card),e:v.e.map(__card)}:k==='board'?v.map(l=>l.map(__card)):k==='locs'?v.map(l=>l&&l.id):v;}
 return o;};
globalThis.__choice=()=>astroChoice?{kind:astroChoice.kind,title:astroChoice.title,optional:!!astroChoice.optional,
 cards:(astroChoice.cards||[]).map(c=>[c.uid,c.def.id,c.owner,c.lane]),lanes:astroChoice.lanes||null}:null;
globalThis.__tutState=()=>{if(typeof tutorialState==='undefined'||!tutorialState)return null;const o={};
 for(const k of Object.keys(tutorialState).sort())o[k]=k==='error'?__key(tutorialState.error):tutorialState[k];return o;};
globalThis.__S=()=>JSON.stringify({G:__projG(),tut:__tutState(),hint:{tutorialStep,tutorialActive,gameMode},choice:__choice(),uid:UID,ev:__ev.splice(0)});
`;
const DATA_JS="JSON.stringify(CARDS.map(c=>[c.id,c.f,c.cost,c.power,c.tag||null,!!c.art,!!c.hero,!!c.onReveal,!!c.endTurn,!!c.ongoing]).concat(LOCS.map(l=>[l.id,!!l.onPlay,!!l.endTurn,!!l.mod,!!l.canPlay,l.cap||null])))";

// ---------- rules ----------
function rulesCase(src,card,loc){
 let x=parseInt(sha(card.id+'|'+loc).slice(0,8),16)>>>0;
 const math=Object.create(Math);math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
 const ctx=vm.createContext({console,Math:math,performance:{now:()=>0},setTimeout});vm.runInContext(src,ctx);vm.runInContext(INSTRUMENT,ctx);
 const run=s=>vm.runInContext(s,ctx);
 return run(`(async()=>{FAST=true;setAiStrategy('p','novice');setAiStrategy('e','novice');newGame(${JSON.stringify(card.f)});
   for(let t=1;t<5;t++){aiPlan('p');await endTurn();}
   for(const l of G.board)for(const c of [...l])if(c.pending&&c.owner==='p')unplace(c);
   const L=LOCS.find(l=>l.id===${JSON.stringify(loc)});G.locs[0]=L;G.locRev[0]=true;
   const c=inst(CARDS.find(d=>d.id===${JSON.stringify(card.id)}),'p');G.hand.p.push(c);G.spent.p=0;G.turn=Math.max(G.turn,c.def.cost);
   const placed=place('p',c,0)!==false&&c.lane===0;
   __ev.length=0;
   await endTurn();
   const v1=JSON.stringify({placed,turn:G.turn,phase:G.phase,result:G.result??null,board:G.board.map(l=>l.map(c=>[c.def.id,c.owner,c.revealed,c.buff])),
    totals:[0,1,2].map(l=>[laneTotal(l,'p'),laneTotal(l,'e')]),hand:{p:G.hand.p.map(c=>c.def.id),e:G.hand.e.map(c=>c.def.id)},
    deck:{p:G.deck.p.length,e:G.deck.e.length},discard:G.discard,spent:G.spent,discount:G.discount,surcharge:G.surcharge,blocked:G.blockedUntil,locs:G.locs.map(l=>l&&l.id),log:logLines.slice(-30)});
   const untracked=__ev.filter(e=>e.key===null).length;// counted BEFORE __S() drains the journal events
   const s=JSON.stringify({placed,totals:[0,1,2].map(l=>[laneTotal(l,'p'),laneTotal(l,'e')]),state:JSON.parse(__S()),untracked});
   return [v1,s];})()`).then(([v1,s])=>({v1,s,x}));
}
async function rulesComponent(root){
 const src=fs.readFileSync(path.join(root,'tutorial.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'game.js'),'utf8');
 const probe=vm.createContext({console,Math,performance,setTimeout});vm.runInContext(src,probe);
 const cards=JSON.parse(vm.runInContext('JSON.stringify(CARDS.map(c=>({id:c.id,f:c.f})))',probe)),locs=JSON.parse(vm.runInContext('JSON.stringify(LOCS.map(l=>l.id))',probe));
 const data=vm.runInContext(DATA_JS,probe);
 const v1=[],s=[];let untracked=0;
 for(const card of cards)for(const loc of locs){const r=await rulesCase(src,card,loc);
  v1.push(card.id+'|'+loc+'|'+sha(r.v1)+'|'+r.x);s.push(card.id+'|'+loc+'|'+sha(r.s)+'|'+r.x);untracked+=JSON.parse(r.s).untracked;}
 return {v1:sha(v1.join('\n')),S:{sha256:sha(sha(data)+'\n'+s.join('\n')),detail:{cases:s.length,dataSha256:sha(data),untrackedEvents:untracked}}};
}

// ---------- tutorial ----------
// mode 'dual': the B0 steps with the B0 render calls; mode 'port': the same actions through the port only.
async function tutorialComponent(root,mode,opts={}){
 const {uiContext}=b0Factory(root);
 const v1=[],s=[],probes=[],v1m=[],mapErr=[],mapped=[];
 for(const lot of [.1,.9]){
  const u=uiContext(1);let n=0;u.run(`Math.random=()=>{${''}return ${lot};}`);u.run(INSTRUMENT);
  const snap=tag=>{const i=n++;
   if(mode==='dual'){const g=u.run('JSON.stringify(G)'),t=u.run('JSON.stringify(tutorialState)'),d=u.snapshot();
    v1.push(`${lot}|${tag}|${i}|`+sha(JSON.stringify([g,t,d,u.storage])));
    if(opts.map){const m=opts.map(d);mapErr.push(...m.errors.map(x=>`tutorial ${lot}|${tag}|${i}: ${x}`));mapped.push(...m.mapped);v1m.push(`${lot}|${tag}|${i}|`+sha(JSON.stringify([g,t,m.snap,u.storage])));}}
   s.push(`${lot}|${tag}|${i}|`+sha(JSON.stringify([u.run('__S()'),u.storage])));};
  const R=mode==='dual'?';render()':'';
  u.run('FAST=true;Tutorial.intro()');u.flush();snap('intro');
  u.run('Tutorial.start()');u.flush();snap('start');
  for(let turn=1;turn<=6;turn++){
   u.run("globalThis.__t=G.hand.p.find(c=>c.def.id===Tutorial.round()[0]);G.sel=__t.uid"+R);snap('select');
   u.run("place('p',__t,Tutorial.round()[1])"+R);snap('place');
   if(turn===1){u.run('unplace(__t)'+R);snap('undo');u.run("place('p',__t,Tutorial.round()[1])"+R);snap('replace');}
   await u.settle('endTurn()');snap('reveal');
   u.run('Tutorial.next()');u.flush();snap('next');
  }
  // probes (B0-S only): a refused move and the re-entrancy block of the reveal
  if(mode==='port'||mode==='dual'){
   const p=uiContext(7);p.run(`Math.random=()=>{${''}return ${lot};}`);p.run(INSTRUMENT);p.run('FAST=true;Tutorial.start()');p.flush();
   const before=p.run('__S()');
   const refused=p.run("(()=>{const c=G.hand.p.find(c=>c.def.id!==Tutorial.round()[0])||G.hand.p[0];const r=place('p',c,(Tutorial.round()[1]+1)%3);return JSON.stringify({r:r===false,state:__S()})})()");
   p.run("globalThis.__t=G.hand.p.find(c=>c.def.id===Tutorial.round()[0]);place('p',__t,Tutorial.round()[1])");
   const twice=await (async()=>{let a=null,b=null;const pa=p.run('endTurn()'),pb=p.run('endTurn()');
    for(let i=0;i<5000;i++){await new Promise(r=>setImmediate(r));p.flush();if(i>50)break;}await pa;await pb;return p.run('JSON.stringify({turn:G.turn,phase:G.phase,busy:G.busy,state:__S()})');})();
   probes.push(sha(JSON.stringify([lot,before,refused,twice])));
  }
 }
 return {v1:mode==='dual'?sha(v1.join('\n')):null,v1Steps:v1,...(opts.map?{v1m:sha(v1m.join('\n')),v1mSteps:v1m,mapErr,mapped}:{}),S:{sha256:sha(s.join('\n')+'\n'+probes.join('\n')),detail:{steps:s.length,probes:probes.length}}};
}

// ---------- ui ----------
async function uiComponent(root,mode,opts={}){
 const {uiContext}=b0Factory(root);
 const v1=[],s=[],invariant=[],v1m=[],mapErr=[],mapped=[];
 for(const [i,hero] of ['eng','ast','kee'].entries()){
  const u=uiContext(4800+i);let n=0;u.run(INSTRUMENT);
  const S=()=>JSON.stringify([u.run('__S()'),u.storage,u.rng()]);
  let last=null;
  const snap=(tag,semantic)=>{const k=n++;
   if(mode==='dual'){const g=u.run('JSON.stringify(G)'),d=u.snapshot();
    v1.push(`${hero}|${tag}|${k}|`+sha(JSON.stringify([g,d,u.storage,u.rng()])));
    if(opts.map){const m=opts.map(d);mapErr.push(...m.errors.map(x=>`ui ${hero}|${tag}|${k}: ${x}`));mapped.push(...m.mapped);v1m.push(`${hero}|${tag}|${k}|`+sha(JSON.stringify([g,m.snap,u.storage,u.rng()])));}}
   const cur=S();
   if(semantic)s.push(`${hero}|${tag}|`+sha(cur));
   else if(last!==null&&cur!==last)invariant.push(`${hero}|${tag}: a navigation step changed the semantic state`);
   last=cur;};
  u.run('FAST=true');u.flush();
  if(mode==='dual'){
   snap('splash',false);
   u.run(`pickedHero=${JSON.stringify(hero)};heroPick()`);snap('pick',false);
   for(const tab of ['loc','eng','ast','kee']){u.run(`library(${JSON.stringify(tab)},'pick')`);snap('lib-'+tab,false);}
   u.run('heroPick();startMatch(false);render()');u.flush();snap('match',true);
   u.run("$('menuBtn').onclick&&$('menuBtn').onclick()");snap('menu',false);u.run('closeOv();render()');snap('menu-closed',false);
  }else{
   // action port: start a match (what startMatch does for the game, without the screens)
   u.run(`gameMode='normal';logLines=[];tutorialActive=false;tutorialStep=0;newGame(${JSON.stringify(hero)})`);u.flush();snap('match',true);
  }
  for(let t=1;t<=6;t++){
   u.run("setAiStrategy('p','novice');aiPlan('p')"+(mode==='dual'?';render()':''));snap('planned',true);
   await u.settle('endTurn()',()=>snap('choice',true));snap('turn'+t,true);
  }
  u.flush();snap('result',true);
 }
 return {v1:mode==='dual'?sha(v1.join('\n')):null,v1Steps:v1,...(opts.map?{v1m:sha(v1m.join('\n')),v1mSteps:v1m,mapErr,mapped}:{}),S:{sha256:sha(s.join('\n')),detail:{steps:s.length}},invariant};
}

// ---------- progress ----------
async function progressComponent(root){
 const {uiContext}=b0Factory(root);
 const out=[];
 // 1. lesson completion is stored; 2. the language choice keeps every other key; 3. leaving during a reveal.
 const u=uiContext(3);u.run(INSTRUMENT);u.run('FAST=true;Tutorial.start()');u.flush();
 for(let t=1;t<=6;t++){u.run("globalThis.__t=G.hand.p.find(c=>c.def.id===Tutorial.round()[0]);place('p',__t,Tutorial.round()[1])");if(t===1)u.run("unplace(__t);place('p',__t,Tutorial.round()[1])");await u.settle('endTurn()');u.run('Tutorial.next()');u.flush();}
 out.push(['lesson-done',JSON.stringify(u.storage)]);
 const before=JSON.stringify(Object.entries(u.storage).filter(([k])=>k!=='gifted-lang'));
 const switched=u.run("typeof setLang==='function'?setLang('ru',true):null");
 const after=JSON.stringify(Object.entries(u.storage).filter(([k])=>k!=='gifted-lang'));
 out.push(['language',JSON.stringify({switched,keep:before===after,lang:u.storage['gifted-lang']??null})]);
 // 3. leaving during a reveal: the old reveal must not touch the new match. A card of the player is placed so that
 //    the reveal really awaits (asserted: `revealing`), otherwise the case would pass vacuously.
 const PLACE="globalThis.__c=inst(CARDS.find(d=>d.id==='e1'),'p');G.hand.p.push(__c);place('p',__c,0)";
 const m=uiContext(5);m.run(INSTRUMENT);m.run(`FAST=true;gameMode='normal';logLines=[];tutorialActive=false;tutorialStep=0;newGame('eng')`);m.flush();
 m.run(PLACE);const pr=m.run('endTurn()');const revealing=m.run("G.phase==='reveal'");m.run('leaveMatch()');const cleared=m.run('G===null');
 m.run(`gameMode='normal';newGame('ast');__ev.length=0`);const fresh=m.run('__S()');
 // (the journal of the old match is dropped above; a stale line after this point would show in __S)
 try{await pr;}catch{}for(let i=0;i<30;i++){await new Promise(r=>setImmediate(r));m.flush();}
 out.push(['leave-during-reveal',JSON.stringify({revealing,cleared,untouched:m.run('__S()')===fresh})]);
 // 4. a second end of turn during the reveal is ignored: exactly one reveal, the turn advances by one.
 const r=uiContext(6);r.run(INSTRUMENT);r.run(`FAST=true;gameMode='normal';logLines=[];tutorialActive=false;tutorialStep=0;newGame('eng')`);r.flush();
 r.run(PLACE);const p1=r.run('endTurn()');const during=r.run("G.phase==='reveal'");const p2=r.run('endTurn()');
 await p1;await p2;for(let i=0;i<30;i++){await new Promise(x=>setImmediate(x));r.flush();}
 out.push(['end-reentrancy',JSON.stringify({during,turn:r.run('G.turn'),phase:r.run('G.phase'),firstLines:r.run("JSON.stringify(__ev.map(e=>e.key).filter(k=>/^log\.first/.test(k)))")})]);
 // 5. the journal masks a hidden card: an enemy Spy copies a card of the player's hand — the event carries '?'.
 const q=uiContext(7);q.run(INSTRUMENT);q.run(`FAST=true;gameMode='normal';logLines=[];tutorialActive=false;tutorialStep=0;newGame('kee');G.hand.p=[inst(CARDS.find(d=>d.id==='e1'),'p')];G.hand.e=[]`);q.flush();
 q.run("__ev.length=0;globalThis.__s=inst(CARDS.find(d=>d.id==='k3'),'e');__s.lane=1;__s.pending=true;G.board[1].push(__s);revealCard(__s)");
 out.push(['journal-mask',q.run("JSON.stringify(__ev.filter(e=>e.key==='log.spy'))")]);
 return {S:{sha256:sha(JSON.stringify(out)),detail:{cases:out.length,values:out.map(([k,v])=>k+'='+v)}}};
}

// ---------- B0 bridge: novice, ai, balance computed by the B0 tool itself ----------
function b0Approved(){
 const B=require('./behaviour-baseline.cjs');const text=fs.readFileSync(B0_FILE);
 if(sha(text)!==B.APPROVED.fileSha256)throw Error('the approved B0 baseline file does not have its pinned SHA-256');
 return {B,ref:JSON.parse(text)};
}
async function bridge(root,which,failFast=false){
 const {B,ref}=b0Approved();const out={};
 // compute() reads --root from argv of this process; it must measure the same root.
 if(path.resolve(root)!==path.resolve(arg('root',REPO)))throw Error('bridge root mismatch');
 const P={games:B.APPROVED.params.games,balance:B.APPROVED.params.balance};
 // failFast (controls only): the B0 tool stops the ai component at the first series that differs from approved B0.
 const r=await B.compute(P,failFast?{only:which,ref,failFast:true}:{only:which});
 for(const k of which){
  // the novice component of B0 also carries the implementation contract (ok/reasons); a broken contract is a difference
  // fail-fast: the B0 tool stops the ai component at the first differing series and returns no hash — a difference
  const broken=k==='novice'&&r[k].ok===false,stopped=!r[k].sha256;
  const h=broken?sha('novice contract broken: '+r[k].reasons.join('; ')):stopped?sha(k+' stopped at a differing series: '+JSON.stringify(r[k].detail)):r[k].sha256;
  out[k]={sha256:h,detail:r[k].detail,b0:ref.components[k].sha256,equal:h===ref.components[k].sha256};}
 return out;
}

async function computeS(root,only=ORDER,failFast=false){
 const out={};
 for(const k of ORDER){if(!only.includes(k))continue;const t0=Date.now();
  if(k==='rules-S')out[k]=(await rulesComponent(root)).S;
  else if(k==='tutorial-S')out[k]=(await tutorialComponent(root,'port')).S;
  else if(k==='ui-S'){const r=await uiComponent(root,'port');out[k]=r.S;}
  else if(k==='progress')out[k]=(await progressComponent(root)).S;
  else{const b=(await bridge(root,[k],failFast))[k];out[k]={sha256:b.sha256,detail:{b0:b.b0,equalToB0:b.equal}};}
  out[k].seconds=Math.round((Date.now()-t0)/1000);
  process.stderr.write(`${k}: ${out[k].sha256.slice(0,16)} (${out[k].seconds} s)\n`);
  if(failFast&&failFast[k]&&out[k].sha256!==failFast[k])break;
 }
 return out;
}
const combined=c=>sha(ORDER.map(k=>k+':'+c[k].sha256).join('\n'));
// Approved B0-S baseline (UI-P1 #91): PO approval #7353264499 of the P0 candidate after the independent APPROVE
// #7352999574 and the Architect decision #7353039516. The three external pins: SHA-256 of the exact bytes of
// docs/ui-2.0/semantic-baseline.json, its combined SHA-256 (independently reproduced) and the provenance commit
// the candidate was computed on. This tool never writes these values; changing them is a reviewed decision.
const APPROVED={fileSha256:'9278b4a60f2be6ca3fdc21fbd24e652ae8f2ebc49c1d16f0ece1598055d84de1',
 combinedSha256:'2713f7cb5e1fd53b1864449284f8c5f5d134132079e93b96c6033bffe752f778',
 baseCommit:'1a5e883321465521cca3c506d35a21b496c5714b'};
const HEX=/^[0-9a-f]{64}$/;
const PROGRESS_EXPECTED=['lesson-done={"tutorialCompleted":"true"}','language={"switched":true,"keep":true,"lang":"ru"}',
 'leave-during-reveal={"revealing":true,"cleared":true,"untouched":true}','end-reentrancy={"during":true,"turn":2,"phase":"plan","firstLines":"[\\"log.first.e\\"]"}',
 'journal-mask=[{"key":"log.spy","params":{"card":"?"}}]'];
function validate(ref,approved=APPROVED){
 const e=[],is=(c,m)=>{if(!c)e.push(m);};
 is(ref&&typeof ref==='object'&&JSON.stringify(Object.keys(ref).sort())===JSON.stringify(['code','combinedSha256','components','issue','kind']),'top-level fields are not exactly code, combinedSha256, components, issue, kind');
 is(ref&&ref.kind==='gifted-behaviour-semantic'&&ref.issue==='#89','kind/issue');
 is(ref&&ref.code&&/^[0-9a-f]{40}$/.test(ref.code.commit||'')&&HEX.test(ref.code.gameSha256||'')&&HEX.test(ref.code.tutorialSha256||'')&&Object.keys(ref.code).length===3,'code: commit, gameSha256, tutorialSha256');
 is(ref&&JSON.stringify(Object.keys(ref.components||{}).sort())===JSON.stringify([...ORDER].sort()),'components are not exactly '+ORDER.join(', '));
 if(e.length)return e;
 for(const k of ORDER){is(HEX.test(ref.components[k].sha256||''),'component '+k+' sha256');
  is(Object.keys(ref.components[k]).every(x=>['sha256','detail','seconds'].includes(x)),'component '+k+' has unknown fields');}
 if(approved.baseCommit)is(ref.code&&ref.code.commit===approved.baseCommit,'bound to another commit than the approved B0-S');
 is(ref.combinedSha256===combined(ref.components),'combinedSha256 does not match the components');
 for(const k of ['novice','ai','balance'])is(ref.components[k].detail&&ref.components[k].detail.equalToB0===true,k+': not equal to the approved B0 value');
 is(ref.components['rules-S'].detail.cases===324,'rules-S: 324 cases');is(ref.components['tutorial-S'].detail.steps===56,'tutorial-S: 56 steps');
 is(ref.components['rules-S'].detail.untrackedEvents===0,'rules-S: journal events without a message key');
 // the progress probes record the historical behaviour (the same as the existing tests); a candidate written on code
 // that already breaks one of them is refused, whatever its hashes
 const pv=(ref.components.progress.detail&&ref.components.progress.detail.values)||[];
 is(JSON.stringify(pv)===JSON.stringify(PROGRESS_EXPECTED),'progress: probe values are not the historical behaviour ('+pv.filter(v=>!PROGRESS_EXPECTED.includes(v)).join(' | ').slice(0,200)+')');
 if(approved.combinedSha256)is(ref.combinedSha256===approved.combinedSha256,'combinedSha256 is not the approved B0-S');
 return e;
}
// Two layers, checked before anything is computed: (1) the whole-file SHA-256 pin of the approved B0-S (catches any
// byte change, including nested detail values that the schema does not cover); (2) schema and internal consistency.
// Approved mode exists only when ALL three external pins are set in this source (file SHA-256, combined SHA-256 and
// the commit the approved B0-S was made on). With no pins the tool is in CANDIDATE mode: --check is a diagnostic
// comparison with a candidate and can never report a gate pass (exit 3). Partly set pins are refused.
const approvedMode=(a=APPROVED)=>{const n=['fileSha256','combinedSha256','baseCommit'].filter(k=>a[k]).length;return n===3?'approved':n===0?'candidate':'incomplete';};
function integrity(text,approved=APPROVED){
 const mode=approvedMode(approved);
 if(mode==='incomplete')return {errors:['incomplete approval pins: fileSha256, combinedSha256 and baseCommit must all be set or all be empty']};
 if(mode==='approved'&&sha(text)!==approved.fileSha256)return {errors:['baseline file SHA-256 is not the approved B0-S file']};
 let ref;try{ref=JSON.parse(text);}catch{return {errors:['not JSON']};}
 return {ref,mode,errors:validate(ref,mode==='approved'?approved:{})};
}
// The outcome of --check from the computed components. Exit codes: 0 GATE PASS (approved mode, every component
// identical, combined = the approved pin); 1 DIFFERENT; 2 integrity/error; 3 DIAGNOSTIC ONLY (partial run, or a
// full match with a candidate while no B0-S is approved).
function verdict({only,computed,ref,approved=APPROVED}){
 const mode=approvedMode(approved);
 if(mode==='incomplete')return {code:2,line:'INTEGRITY FAIL: incomplete approval pins'};
 const done=only.filter(k=>computed[k]),diff=done.filter(k=>computed[k].sha256!==ref.components[k].sha256);
 if(diff.length)return {code:1,line:'DIFFERENT: '+diff.join(', ')};
 if(only.length<ORDER.length||done.length<only.length)return {code:3,line:'DIAGNOSTIC ONLY: partial run identical — not a pass of the gate'};
 const c=combined(computed);
 if(mode==='candidate')return {code:3,line:`CANDIDATE MATCH — DIAGNOSTIC ONLY: all ${ORDER.length} components identical to the candidate (combined ${c.slice(0,16)}); no B0-S is approved (APPROVED pins empty), so this is NOT a pass of the B0-S gate`};
 if(c!==approved.combinedSha256)return {code:1,line:'DIFFERENT: combined '+c.slice(0,16)+' is not the approved '+approved.combinedSha256.slice(0,16)};
 return {code:0,line:`GATE PASS: all ${ORDER.length} B0-S components identical to the approved B0-S (combined ${c.slice(0,16)}, base ${approved.baseCommit.slice(0,7)})`};
}
// #96: the unchanged UI_HIST tree for the historical mode. Read from git objects of the fixed commit (CI fetches it);
// --hist-root=<dir> is accepted only if every file equals the git object byte for byte. No source: an error.
const UI_HIST='81e3413110d6fe7ba5def69cf3ea8c97e549d89f',HIST_FILES=['game.js','tutorial.js','index.html','manifest.json','locales/en.js','styles.css'];
function historicalTree(dir){
 const os=require('os'),{execFileSync}=require('child_process');
 const show=f=>execFileSync('git',['-C',REPO,'show',`${UI_HIST}:${f}`],{maxBuffer:64<<20,stdio:['ignore','pipe','pipe']});
 let objs;try{objs=HIST_FILES.map(f=>[f,show(f)]);}catch(e){throw Error(`UI_HIST ${UI_HIST} is not available in git objects (git fetch origin ${UI_HIST}): ${String(e.message).split('\n')[0]}`);}
 if(dir){dir=path.resolve(dir);
  for(const [f,b] of objs){const p=path.join(dir,f);if(!fs.existsSync(p))throw Error(`--hist-root: ${f} missing`);if(!fs.readFileSync(p).equals(b))throw Error(`--hist-root: ${f} is not the UI_HIST ${UI_HIST.slice(0,7)} file (tampered historical reference)`);}
  return {dir,how:'--hist-root verified against git objects',cleanup(){}};}
 const t=fs.mkdtempSync(path.join(os.tmpdir(),'ui-hist-'));
 for(const [f,b] of objs){fs.mkdirSync(path.dirname(path.join(t,f)),{recursive:true});fs.writeFileSync(path.join(t,f),b);}
 return {dir:t,how:'read from git objects',cleanup(){fs.rmSync(t,{recursive:true,force:true});}};
}
module.exports={historicalTree,UI_HIST,approvedMode,verdict,integrity,ORDER,INSTRUMENT,b0Factory,rulesComponent,tutorialComponent,uiComponent,progressComponent,bridge,computeS,combined,validate,APPROVED,sha};

if(require.main===module)(async()=>{
 const root=path.resolve(arg('root',REPO));
 if(flag('dual')){
  // #96: two explicitly separated modes. HISTORICAL — the original dual run on the unchanged UI_HIST, read from git
  // objects (or --hist-root, verified byte for byte against them): raw B0 v1 must be reproduced. CURRENT — the code
  // under test (--root): B0-S dual = port-only, navigation and journal guards as before; B0 v1 raw is reported, and
  // B0 v1 must equal the approved hashes after the ONE authorised mapping (scripts/ui-status-markup.cjs). A raw
  // difference is never called a historical PASS. Missing sources, a failed self-test or any error: exit 2.
  let H;try{H=historicalTree(arg('hist-root',null));}catch(e){console.error('INTEGRITY FAIL (historical source): '+e.message);process.exit(2);}
  const M=require('./ui-status-markup.cjs');
  {const bad=M.selfTest().filter(r=>!r[2]);if(bad.length){console.error('INTEGRITY FAIL: status mapping self-test: '+bad.map(r=>r[0]).join('; '));process.exit(2);}
   let src;try{src={ruBaseGame:M.gitShow(REPO,'7934730eef32777f11c5a6008b7ab80338d0ad3b','game.js')};}catch(e){console.error('INTEGRITY FAIL: RU base 7934730 not readable from git objects: '+e.message.split('\n')[0]);process.exit(2);}
   const ve=M.verifyTexts(src);if(ve.length){console.error('INTEGRITY FAIL: '+ve.join('; '));process.exit(2);}}
  const {ref}=b0Approved();const t0=Date.now();
  // ---- HISTORICAL MODE ----
  console.log(`## HISTORICAL MODE — UI_HIST ${UI_HIST.slice(0,7)} (${H.how})`);
  const hr=await rulesComponent(H.dir),htd=await tutorialComponent(H.dir,'dual'),htp=await tutorialComponent(H.dir,'port'),hud=await uiComponent(H.dir,'dual'),hup=await uiComponent(H.dir,'port');
  let hok=true;
  console.log('| B0 component | raw B0 v1 reproduced (= approved B0) | B0-S dual | B0-S port-only | equal |\n|---|---|---|---|---|');
  for(const [k,eq,v1,ref1,sd,sp] of [['rules',hr.v1===ref.components.rules.sha256,hr.v1,ref.components.rules.sha256,hr.S.sha256,null],['tutorial',htd.v1===ref.components.tutorial.sha256,htd.v1,ref.components.tutorial.sha256,htd.S.sha256,htp.S.sha256],['ui',hud.v1===ref.components.ui.sha256,hud.v1,ref.components.ui.sha256,hud.S.sha256,hup.S.sha256]]){
   const same=sp===null||sd===sp;hok=hok&&eq&&same;console.log(`| ${k} | ${eq?'yes':'NO'} ${v1.slice(0,16)} / ${ref1.slice(0,16)} | ${sd.slice(0,16)} | ${sp?sp.slice(0,16):'— (rules is port-only already)'} | ${same?'yes':'NO'} |`);}
  if(hud.invariant.length){hok=false;console.log('navigation changed semantics: '+hud.invariant.join('; '));}
  if(hr.S.detail.untrackedEvents){hok=false;console.log(`rules-S journal events without a key: ${hr.S.detail.untrackedEvents}`);}
  console.log(hok?'HISTORICAL PASS: raw B0 v1 rules/tutorial/ui reproduced on UI_HIST; B0-S dual = port-only':'HISTORICAL FAIL');
  // ---- CURRENT MODE ----
  const root=path.resolve(arg('root',REPO));
  let head='(not a git checkout)';try{head=require('child_process').execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{}
  console.log(`\n## CURRENT MODE — ${root} (HEAD ${head})`);
  const map=d=>M.mapSnapshot(d,'ru');
  const r=await rulesComponent(root),td=await tutorialComponent(root,'dual',{map}),tp=await tutorialComponent(root,'port'),ud=await uiComponent(root,'dual',{map}),up=await uiComponent(root,'port');
  let cok=true;const stepDiff=(a,b)=>a.map((x,i)=>x===b[i]?null:x.split('|').slice(0,3).join('|')).filter(Boolean);
  console.log('| B0 component | raw B0 v1 (= approved?) | raw steps ≠ UI_HIST | after the authorised status mapping (= approved?) | mapped steps ≠ UI_HIST | B0-S dual = port-only |\n|---|---|---|---|---|---|');
  {const eq=r.v1===ref.components.rules.sha256;cok=cok&&eq;console.log(`| rules | ${eq?'yes':'NO'} ${r.v1.slice(0,16)} | — | — (no DOM; raw must equal) | — | — (port-only already) |`);}
  for(const [k,d,p,h] of [['tutorial',td,tp,htd],['ui',ud,up,hud]]){
   const want=ref.components[k].sha256,rawEq=d.v1===want,mEq=d.v1m===want,same=d.S.sha256===p.S.sha256;
   const rawSteps=stepDiff(d.v1Steps,h.v1Steps),mSteps=stepDiff(d.v1mSteps,h.v1Steps);
   cok=cok&&mEq&&same&&!d.mapErr.length&&d.v1Steps.length===h.v1Steps.length&&!mSteps.length;
   const by=['own','foe','off'].map(x=>`${x} ${d.mapped.filter(m=>m.side===x).length}`).join(', ');
   console.log(`| ${k} | ${rawEq?'yes (raw identical)':'NO — raw differs, not a historical PASS'} ${d.v1.slice(0,16)} | ${rawSteps.length}${rawSteps.length?': '+rawSteps.join(', '):''} | ${mEq?'yes':'NO'} ${d.v1m.slice(0,16)} (fragments mapped: ${by}) | ${mSteps.length}${mSteps.length?': '+mSteps.join(', '):''} | ${same?'yes':'NO'} |`);
   for(const e of d.mapErr)console.log('mapping error: '+e);}
  if(ud.invariant.length){cok=false;console.log('navigation changed semantics: '+ud.invariant.join('; '));}
  if(r.S.detail.untrackedEvents){cok=false;}console.log(`rules-S journal events without a key: ${r.S.detail.untrackedEvents}`);
  console.log(cok?'CURRENT PASS: B0-S dual = port-only; B0 v1 equals the approved hashes after the authorised status mapping only (raw differences, if any, are listed above and are not a historical PASS)':'CURRENT FAIL');
  console.log(`(${Math.round((Date.now()-t0)/1000)} s)`);
  H.cleanup();
  if(!hok||!cok){console.error(`FAIL: ${hok?'':'historical mode'}${!hok&&!cok?' and ':''}${cok?'':'current mode'}`);process.exit(1);}
  console.log('PASS: historical mode (raw B0 v1 on UI_HIST) and current mode (B0-S dual = port, B0 v1 after the authorised status mapping) — see both tables');
  process.exit(0);
 }
 const write=arg('write',null),check=arg('check',null);
 if(write){
  const target=path.resolve(write);
  if(fs.existsSync(target)){const cur=fs.readFileSync(target);if(APPROVED.fileSha256&&sha(cur)===APPROVED.fileSha256){console.error('refusing to write over the approved B0-S baseline');process.exit(2);}
   console.error('refusing to overwrite an existing file; --write takes a new candidate file');process.exit(2);}
  const c=await computeS(root);const git=a=>{try{return require('child_process').execFileSync('git',a,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{return null;}};
  const ref={kind:'gifted-behaviour-semantic',issue:'#89',code:{commit:git(['rev-parse','HEAD']),gameSha256:sha(fs.readFileSync(path.join(root,'game.js'))),tutorialSha256:sha(fs.readFileSync(path.join(root,'tutorial.js')))},components:c,combinedSha256:combined(c)};
  const e=validate(ref,{});if(e.length){console.error('candidate invalid: '+e.join('; '));process.exit(2);}
  fs.writeFileSync(target,JSON.stringify(ref,null,1)+'\n');console.log(`candidate written: ${target} combined ${ref.combinedSha256}`);process.exit(0);
 }
 if(check){
  const it=integrity(fs.readFileSync(path.resolve(check)));
  if(it.errors.length){console.error('INTEGRITY FAIL: '+it.errors.join('; '));process.exit(2);}
  const ref=it.ref;
  // NIT-A (#91): an explicit component list must be a non-empty set of known B0-S components without repeats;
  // `--only=` (empty), empty items, repeats or a repeated --only flag are refused (exit 2). No --only = the full gate.
  const onlyFlags=argv.filter(x=>x==='--only'||x.startsWith('--only='));
  if(onlyFlags.length>1){console.error('usage: --only given more than once');process.exit(2);}
  if(onlyFlags.length&&!onlyFlags[0].startsWith('--only=')){console.error('usage: --only needs =<component,…>');process.exit(2);}
  const raw=onlyFlags.length?onlyFlags[0].slice(7):null;
  if(raw!==null){const parts=raw.split(',');
   if(!raw.trim()||parts.some(x=>!x.trim())){console.error('usage: --only with an empty component list or an empty item');process.exit(2);}
   const dup=parts.filter((x,i)=>parts.indexOf(x)!==i);if(dup.length){console.error('usage: --only repeats component(s): '+[...new Set(dup)].join(', '));process.exit(2);}}
  const only=raw!==null?raw.split(','):ORDER;
  const unknown=only.filter(k=>!ORDER.includes(k));if(unknown.length){console.error('unknown component(s): '+unknown.join(', '));process.exit(2);}
  // --fail-fast (negative controls): stop at the first component that differs; a pass still needs every component.
  const ff=flag('fail-fast')?Object.fromEntries(ORDER.map(k=>[k,ref.components[k].sha256])):false;
  const c=await computeS(root,only,ff);const done=only.filter(k=>c[k]);
  for(const k of done)console.log(`${k}: ${c[k].sha256===ref.components[k].sha256?'identical':'DIFFERENT'} ${c[k].sha256.slice(0,16)}`);
  const v=verdict({only,computed:c,ref});console.log(`mode: ${it.mode.toUpperCase()}`);(v.code===2?console.error:console.log)(v.line);process.exit(v.code);
 }
 console.error('usage: --dual | --write=<new file> | --check=<file> [--only=...]');process.exit(2);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(2);});
