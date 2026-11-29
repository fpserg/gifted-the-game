#!/usr/bin/env node
// GIFTED-004E B4 (#48): boundaries of the game AI (Tactician, Strategist) and the synchronous contract of its worlds.
//  1. Structure (executable code; comments and strings blanked):
//     - the AI sections hold no module-level mutable state (`let`): the former flags tacticianFastSamples and
//       tacticianMove are a parameter and a closure;
//     - the Strategist reaches the Tactician only through TACTICIAN_API;
//     - outside the callbacks given to runAiSandbox and the world-only functions, the Tactician and Strategist code
//       reads no engine state or channel: G, UID, logLines, rng, Math.random, gameMode, matchHooks, matchView,
//       Tutorial, tutorialState, observe(), aiChoose(), document;
//     - world-only functions (they read the world state or draw from its stream) start with aiWorldOnly();
//     - runAiSandbox is called only at the five known AI sites, each with a plain arrow callback;
//     - the registered choose() of both strategies is the descriptor policy, not the world adapter;
//     - no asynchronous code (async/await, promises, timers, microtasks) is reachable from code that runs in a world:
//       the world callbacks, the world-only functions, card/location data, and everything they reference.
//  2. Synchronous contract of runAiSandbox at run time: async functions, generators, async generators and non-functions
//     are refused before the world is installed; timers, intervals, microtasks and promise reactions throw inside a
//     world (also nested) and never run later; a thenable result is refused; every refusal and exception restores G,
//     the uid counter, the log, the stream, the depth and the blocked APIs; world-only functions throw outside a world.
//  3. Information boundary at run time: in full matches (Tactician/Strategist on both seats, all heroes) every real-match
//     plan and target choice of a non-legacy strategy runs with the real G behind a recording proxy; apart from the
//     boundary calls ctx.play() and ctx.observe(), nothing reads or writes the real state. A choice reads only the
//     context's observation. The Strategist models opponent answers with one sample, its own candidates with the normal
//     number.
// Negative controls: each small change of game.js below must fail these checks with the expected message; the unchanged
// code passes (positive control). The await continuation of an async helper called inside a world is not interceptable
// at run time: it is shown as an explicit residual (section 2) and closed statically (section 1, control 12).
// Usage: node scripts/check-ai-boundary.cjs [--root=<dir with game.js and tutorial.js>] [--no-controls]
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const {codeOnly}=require('./check-novice-contract.cjs');
const A=Object.fromEntries(process.argv.slice(2).map(a=>{const [k,...v]=a.replace(/^--/,'').split('=');return [k,v.length?v.join('='):true];}));
const ROOT=path.resolve(A.root||path.join(__dirname,'..'));
const TUT=fs.readFileSync(path.join(ROOT,'tutorial.js'),'utf8'),GAME=fs.readFileSync(path.join(ROOT,'game.js'),'utf8');
const lcg=seed=>{let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);};
const WORLD_ONLY=['tacticianLane','tacticianValue','tacticianWorldPick','strategistWorld','strategistPlayout'];
const SANDBOX_SITES=['tacticianEvaluate','tacticianPlans','strategistPlan','strategistPlan','strategistPlan'];
const FORBIDDEN=/(?<![\w$.])(G|UID|logLines|rng|gameMode|matchHooks|matchView|Tutorial|tutorialState|document)(?![\w$])|Math\.random|(?<![\w$.])(observe|aiChoose)\s*\(/;

// ---- code-only text helpers (strings and comments are blanked, so brackets are reliable)
const OPEN={'(':')','[':']','{':'}'};
function close(t,i){const st=[];for(let k=i;k<t.length;k++){const ch=t[k];if(OPEN[ch])st.push(OPEN[ch]);else if(ch===')'||ch===']'||ch==='}'){if(st.pop()!==ch)throw Error('unbalanced at '+k);if(!st.length)return k;}}throw Error('unclosed at '+i);}
function args(t,open){const end=close(t,open),out=[];let d=0,s=open+1;for(let k=open+1;k<end;k++){const ch=t[k];if(OPEN[ch])d++;else if(ch===')'||ch===']'||ch==='}')d--;else if(ch===','&&!d){out.push([s,k]);s=k+1;}}out.push([s,end]);return {end,list:out};}
function fnBody(t,name){const m=new RegExp(`(?<![\\w$])function\\s+${name}\\s*\\(`).exec(t);if(!m)return null;const p=t.indexOf('(',m.index);const b=t.indexOf('{',close(t,p));return [m.index,close(t,b)+1,b];}
// Section markers are comments: find them in the raw text (codeOnly preserves offsets).
let RAW='';
function section(t,title){const i=RAW.indexOf(`/* ================= ${title}`);assert(i>=0,'section not found: '+title);const j=RAW.indexOf('/* =================',i+10);return [i,j<0?t.length:j];}
const blank=(t,a,b)=>t.slice(0,a)+t.slice(a,b).replace(/[^\n]/g,' ')+t.slice(b);
function sandboxCalls(t){const out=[];const re=/(?<![\w$.])runAiSandbox\s*\(/g;let m;while((m=re.exec(t))){const open=t.indexOf('(',m.index);const a=args(t,open);out.push({at:m.index,open,...a});}return out;}
// Top-level declarations of a script: name -> [start,end] (function declarations and const/let initialisers).
function decls(t){const out=new Map();let d=0;for(let k=0;k<t.length;k++){const ch=t[k];
  if(!d){const m=/^(?:async\s+)?function\s*\*?\s*([\w$]+)\s*\(|^(?:const|let)\s+([\w$]+)\s*=/.exec(t.slice(k,k+200));
   if(m&&(k===0||/[\s;}]/.test(t[k-1]))){const name=m[1]||m[2];let e;
    if(m[1]){const p=t.indexOf('(',k);const b=t.indexOf('{',close(t,p));e=close(t,b)+1;}
    else{e=k+m[0].length;let dd=0;for(;e<t.length;e++){const c=t[e];if(OPEN[c])dd++;else if(c===')'||c===']'||c==='}')dd--;else if(c===';'&&!dd)break;else if(c==='\n'&&!dd&&/^\s*(const|let|function|async|\/\*|if|registerAiStrategy)\b/.test(t.slice(e+1,e+40)))break;}}
    out.set(name,[k,e]);k=e-1;continue;}}
  if(OPEN[ch])d++;else if(ch===')'||ch===']'||ch==='}')d--;}
 return out;}
const ASYNC=/(?<![\w$])(async|await|Promise|setTimeout|setInterval|setImmediate|queueMicrotask|requestAnimationFrame|requestIdleCallback)(?![\w$])|\.then\s*\(/;

function structure(game){
 RAW=game;const code=codeOnly(game),tut=codeOnly(TUT);
 const [ai0]=section(code,'ИИ ================='),[,ai1]=section(code,'ИИ: Стратег');
 const aiText=code.slice(ai0,ai1);
 const lets=(aiText.match(/(?:^|\n)let\s+[\w$]+/g)||[]).map(x=>x.trim());
 assert(!lets.length,`structure: module-level mutable state in the AI sections: ${lets.join(', ')}`);
 const [s0,s1]=section(code,'ИИ: Стратег'),strat=code.slice(s0,s1);
 const direct=[...new Set(strat.match(/(?<![\w$.])tactician[A-Z][\w$]*/g)||[])];
 assert(!direct.length,`structure: the Strategist bypasses TACTICIAN_API: ${direct.join(', ')}`);
 for(const f of WORLD_ONLY){const b=fnBody(code,f);assert(b,'structure: world-only function missing: '+f);
  assert(/^\{\s*aiWorldOnly\(\);/.test(code.slice(b[2],b[1])),`structure: world-only function ${f} does not start with aiWorldOnly()`);}
 // Sandbox call sites and their callbacks.
 const calls=sandboxCalls(code).filter(c=>!code.slice(Math.max(0,c.at-9),c.at).includes('function '));
 const owner=at=>{let best=null;for(const [n,[a,b]] of decls(code))if(a<=at&&at<b)best=n;return best;};
 const sites=calls.map(c=>owner(c.at));
 assert.deepStrictEqual(sites,SANDBOX_SITES,'structure: runAiSandbox called outside the known AI sites: '+sites.join(', '));
 for(const c of calls){const cb=code.slice(...c.list[2]).trim();assert(c.list.length===3&&/^\(\)\s*=>/.test(cb),'structure: a world callback is not a plain arrow function: '+cb.slice(0,40));}
 // Engine state outside worlds: blank the world callbacks and world-only bodies, then search the Tactician/Strategist text.
 const [t0]=section(code,'ИИ: Тактик');let rest=code;
 for(const c of calls)rest=blank(rest,...c.list[2]);
 for(const f of WORLD_ONLY){const b=fnBody(rest,f);rest=blank(rest,b[2],b[1]);}
 const lines=rest.slice(t0,s1).split('\n'),bad=[];
 lines.forEach((l,i)=>{const m=FORBIDDEN.exec(l);if(m)bad.push(`${m[0]} in «${l.trim().slice(0,70)}»`);});
 assert(!bad.length,'structure: Tactician/Strategist code reads engine state outside a world: '+bad.slice(0,3).join(' | '));
 assert(/registerAiStrategy\(\{id:TACTICIAN\.id,[^;]*choose:\(ctx,req\)=>tacticianChoose\(ctx,req\)\}\)/.test(code),'structure: the Tactician choose() is not the descriptor policy');
 assert(/registerAiStrategy\(\{id:STRATEGIST\.id,[^;]*choose:\(ctx,req\)=>TACTICIAN_API\.choose\(ctx,req\)\}\)/.test(code),'structure: the Strategist choose() is not the descriptor policy');
 // Asynchronous code reachable from worlds (conservative reference graph over both scripts).
 const nodes=new Map();for(const [src,t] of [['game',code],['tutorial',tut]])for(const [n,[a,b]] of decls(t))nodes.set(n,t.slice(a,b));
 // Inside every world runAiSandbox installs matchHooks=NO_MATCH_HOOKS and matchView=NO_MATCH_VIEW (checked at run time in
 // section 2), so in the world graph these two names refer to the no-op objects only.
 const extra={matchView:['NO_MATCH_VIEW'],matchHooks:['NO_MATCH_HOOKS']};
 const guard=new Set(['runAiSandbox','AI_WORLD_REFUSED','aiWorldDeferred']);// the contract itself names what it refuses
 // Identifiers only: not property names (x.endTurn) nor object-literal keys ({endTurn:...}); a ternary branch stays.
 const ids=t=>t.replace(/([{,]\s*)[\w$]+(\s*:)/g,'$1$2').match(/(?<![\w$.])[\w$]+/g)||[];
 const refs=n=>extra[n]||[...new Set(ids(nodes.get(n)).filter(x=>x!==n&&nodes.has(x)))];
 const roots=[...WORLD_ONLY,'CARDS','LOCS','FACTIONS'];const cbRefs=new Set();
 for(const c of calls)for(const x of ids(code.slice(...c.list[2])))if(nodes.has(x))cbRefs.add(x);
 const seen=new Set(),q=[...roots,...cbRefs],via=new Map(q.map(x=>[x,'world']));
 while(q.length){const n=q.shift();if(seen.has(n)||!nodes.has(n))continue;seen.add(n);for(const r of refs(n))if(!seen.has(r)){if(!via.has(r))via.set(r,n);q.push(r);}}
 const asyncReach=[...seen].filter(n=>!guard.has(n)&&ASYNC.test(nodes.get(n)));
 const chain=n=>{const c=[n];while(via.get(c[0])&&via.get(c[0])!=='world'&&c.length<12)c.unshift(via.get(c[0]));return c.join(' → ');};
 assert(!asyncReach.length,'structure: asynchronous code reachable from an AI world: '+asyncReach.map(chain).join(' | '));
 return {sites:calls.length,reachable:seen.size};
}

function boot(game,seed=7){
 let src=lcg(seed),calls=0;const math=Object.create(Math);math.random=()=>{calls++;return src();};
 const ctx=vm.createContext({console,Math:math,performance,setTimeout,setInterval,setImmediate,clearTimeout,queueMicrotask,requestAnimationFrame:f=>setTimeout(f,0)});
 vm.runInContext(TUT+'\n'+game,ctx);
 return {run:s=>vm.runInContext(s,ctx),ctx,calls:()=>calls};
}
const tick=()=>new Promise(r=>setTimeout(r,20));

async function contract(game){
 const t=boot(game,13);t.run("FAST=true;newGame('ast')");
 t.run(`var __api=[globalThis.setTimeout,globalThis.setInterval,globalThis.setImmediate,globalThis.queueMicrotask,globalThis.requestAnimationFrame,Promise.prototype.then],__g=G,__ran=[];
  var __view=matchView,__hooks=matchHooks;
  var __ok=()=>{const now=[globalThis.setTimeout,globalThis.setInterval,globalThis.setImmediate,globalThis.queueMicrotask,globalThis.requestAnimationFrame,Promise.prototype.then];
   return [G===__g,rng===MATCH_RNG,aiWorldDepth===0,now.every((f,i)=>f===__api[i]),matchView===__view&&matchHooks===__hooks];};
  var __try=(fn)=>{const u=UID,l=logLines;try{return 'returned '+String(fn());}catch(e){return (UID===u&&logLines===l?'':'STATE ')+e.message;}};`);
 const ok=label=>{const r=JSON.parse(t.run('JSON.stringify(__ok())'));assert.deepStrictEqual(r,[true,true,true,true,true],`contract: state not restored after ${label} (G, stream, depth, blocked APIs, view/hooks: ${r})`);};
 const c0=t.calls();
 // Refused kinds: nothing is installed, nothing runs.
 for(const [label,fn,want] of [['an async callback','async()=>{__ran.push(1);return 1;}',/plain synchronous function/],['an async function','async function(){__ran.push(1);}',/plain synchronous function/],
  ['a generator','function*(){__ran.push(1);yield 1;}',/plain synchronous function/],['an async generator','async function*(){__ran.push(1);}',/plain synchronous function/],
  ['a bound async function','(async function(){__ran.push(1);}).bind(null)',/plain synchronous function/],['a non-function','42',/plain synchronous function/]]){
  const r=t.run(`__try(()=>runAiSandbox(tacticianClone(G),5,${fn}))`);assert(want.test(r)&&!r.startsWith('STATE'),`contract: ${label} not refused (${r})`);ok(label);}
 await tick();assert.equal(t.run('__ran.length'),0,'contract: a refused callback ran');
 // Deferred work inside a world: refused at once, never runs later; also inside a nested world and after it.
 for(const [label,code] of [['setTimeout',"setTimeout(()=>__ran.push('t'+G.turn),0)"],['setInterval',"setInterval(()=>__ran.push('i'),1)"],['setImmediate',"setImmediate(()=>__ran.push('s'))"],
  ['queueMicrotask',"queueMicrotask(()=>__ran.push('m'))"],['requestAnimationFrame',"requestAnimationFrame(()=>__ran.push('r'))"],['a promise reaction',"Promise.resolve().then(()=>__ran.push('p'))"],
  ['a promise catch',"Promise.resolve(1).catch(()=>__ran.push('c'))"],['a promise finally',"Promise.resolve(1).finally(()=>__ran.push('f'))"],['deferral in a nested world',`runAiSandbox(tacticianClone(G),6,()=>{${"setTimeout(()=>__ran.push('n'),0)"};return 0;})`],
  ['deferral after a nested world',"runAiSandbox(tacticianClone(G),6,()=>0),queueMicrotask(()=>__ran.push('a'))"]]){
  const r=t.run(`__try(()=>runAiSandbox(tacticianClone(G),5,()=>{${code};return 'scheduled';}))`);
  assert(/asynchronous work inside an AI world/.test(r)&&!r.startsWith('STATE'),`contract: ${label} not refused inside a world (${r})`);ok(label);}
 await tick();await tick();assert.equal(t.run('JSON.stringify(__ran)'),'[]','contract: deferred work scheduled in a world ran later: '+t.run('JSON.stringify(__ran)'));
 // Thenable results and exceptions.
 for(const [label,fn] of [['a promise result','()=>Promise.resolve(1)'],['a thenable result','()=>({then(){__ran.push("then");}})'],['a thenable function','()=>Object.assign(()=>0,{then(){}})']]){
  const r=t.run(`__try(()=>runAiSandbox(tacticianClone(G),5,${fn}))`);assert(/returned a thenable/.test(r)||/asynchronous work/.test(r),`contract: ${label} accepted (${r})`);ok(label);}
 {const r=t.run(`__try(()=>runAiSandbox(tacticianClone(G),5,()=>{UID+=99;logLines.push('x');return runAiSandbox(tacticianClone(G),6,()=>{throw Error('world failed')});}))`);
  assert(/world failed/.test(r)&&!r.startsWith('STATE'),'contract: an exception in a nested world was lost or left state behind ('+r+')');ok('an exception');}
 {const r=JSON.parse(t.run(`JSON.stringify(runAiSandbox(tacticianClone(G),5,()=>{const a=[];try{runAiSandbox(tacticianClone(G),6,()=>Promise.resolve(0));}catch(e){a.push(e.message);}
   try{setTimeout(()=>0,0);}catch(e){a.push(e.message);}a.push(aiWorldDepth);return a;}))`));
  assert(/thenable|asynchronous/.test(r[0])&&/asynchronous work/.test(r[1])&&r[2]===1,'contract: after a refused nested world the outer world is not intact: '+JSON.stringify(r));ok('a refused nested world');}
 assert.equal(t.calls()-c0,0,'contract: worlds drew from the match stream');
 // A world is a plain hypothetical match: no tutorial hooks and no view, also when the real match has them.
 {t.run("var __uv={changed(){__ran.push('view')}},__th={place(){__ran.push('hook')}};matchView=__uv;matchHooks=__th;__view=__uv;__hooks=__th;");
  const r=JSON.parse(t.run("JSON.stringify(runAiSandbox(tacticianClone(G),5,()=>{const a=[matchHooks===NO_MATCH_HOOKS,matchView===NO_MATCH_VIEW];runAiSandbox(tacticianClone(G),6,()=>a.push(matchHooks===NO_MATCH_HOOKS&&matchView===NO_MATCH_VIEW));return a;}))"));
  assert.deepStrictEqual(r,[true,true,true],'contract: a world sees the tutorial hooks or the view of the real match: '+JSON.stringify(r));ok('hooks and view');
  t.run("__try(()=>runAiSandbox(tacticianClone(G),5,()=>{throw Error('x')}))");ok('hooks and view after an exception');
  t.run("matchView=NO_MATCH_VIEW;matchHooks=NO_MATCH_HOOKS;__view=matchView;__hooks=matchHooks;");}
 // Plain synchronous worlds still work, also nested and with real engine work.
 assert.equal(t.run("runAiSandbox(tacticianClone(G),5,()=>runAiSandbox(tacticianClone(G),6,()=>G.turn)+1)"),2,'contract: a plain nested world failed');ok('plain worlds');
 // World-only functions refuse to run against the real match and run inside a world.
 for(const call of ["tacticianValue(observe('e'),'e',null)","tacticianLane(observe('e'),0,'e')","tacticianWorldPick('e',{kind:'lane',effect:'a5',title:'t',optional:false,options:[0,1,2]})",
  "strategistWorld(observe('e'),tacticianClone(tacticianState(observe('e'))),strategistRemember(observe('e')))","strategistPlayout(observe('e'),'e',2)"]){
  const r=t.run(`__try(()=>${call})`);assert(/outside runAiSandbox/.test(r),`contract: world-only ${call.split('(')[0]} ran outside a world (${r.slice(0,80)})`);
  const w=t.run(`__try(()=>runAiSandbox(tacticianClone(tacticianState(observe('e'))),3,()=>{${call};return 'ok';}))`);assert.equal(w,'returned ok',`contract: world-only ${call.split('(')[0]} failed inside a world (${w.slice(0,120)})`);ok(call.split('(')[0]);}
 // Residual: the await continuation of an async helper called inside a world is not interceptable at run time.
 t.run(`var __late=null;runAiSandbox(tacticianClone(G),5,()=>{(async()=>{await null;__late=(G===__g);})();return 0;});`);await tick();
 return {residualContinuationRanWithRealG:t.run('__late')};
}

async function boundary(game){
 let decisions=0,choices=0,answers=0,own=0;
 for(const [p,e,pf,seed] of [['tactician','strategist','ast',31],['strategist','tactician','kee',32],['strategist','strategist','eng',33],['tactician','tactician','ast',34]]){
  const t=boot(game,seed);
  t.run(`var __viol=[],__allow=0,__poison=0,__real=null,__dec=0,__ch=0,__obsCalls=0,__samples={};
   const __mk=g=>new Proxy(g,{get(t,k){if(!__allow)__viol.push('read '+String(k));return Reflect.get(t,k);},set(t,k,v){if(!__allow)__viol.push('write '+String(k));return Reflect.set(t,k,v);},
    has(t,k){if(!__allow)__viol.push('has '+String(k));return Reflect.has(t,k);},ownKeys(t){if(!__allow)__viol.push('keys');return Reflect.ownKeys(t);}});
   const __in=f=>{__allow++;try{return f();}finally{__allow--;}};
   const __ac=aiContext;aiContext=function(o){const c=__ac(o);if(__poison&&aiWorldDepth===0&&__real===null){__real=G;G=__mk(G);}
    return {...c,play:(u,l)=>__in(()=>c.play(u,l)),observe:()=>__in(()=>c.observe())};};
   const __end=()=>{if(__real!==null){G=__real;__real=null;}};
   const __ap=aiPlan;aiPlan=function(o){if(aiStrategy(o).legacy)return __ap(o);__dec++;__poison++;try{return __ap(o);}finally{__poison--;__end();}};
   const __ach=aiChoose;aiChoose=function(o,...a){if(aiStrategy(o).legacy)return __ach(o,...a);__ch++;const n0=__obsCalls;__poison++;try{return __ach(o,...a);}finally{__poison--;__end();if(__obsCalls-n0!==1)__viol.push('choice observed '+(__obsCalls-n0)+' times');}};
   const __ob=observe;observe=function(o){if(aiWorldDepth===0)__obsCalls++;return __ob(o);};
   const __te=tacticianEvaluate;tacticianEvaluate=function(obs,base,plan,samples){const k=(__inAnswer?'answer':'own')+':'+(samples===undefined?'default':samples);__samples[k]=(__samples[k]||0)+1;return __te(obs,base,plan,samples);};
   var __inAnswer=0;const __tpw=tacticianPlanWith;tacticianPlanWith=function(ctx,samples){if(aiWorldDepth>0)__inAnswer++;try{return __tpw(ctx,samples);}finally{if(aiWorldDepth>0)__inAnswer--;}};
   setAiStrategy('p','${p}');setAiStrategy('e','${e}');FAST=true;newGame('${pf}');`);
  for(let i=0;i<6&&t.run('G.phase')!=='over';i++)await t.run("(async()=>{aiPlan('p');await endTurn()})()");
  const v=JSON.parse(t.run('JSON.stringify(__viol.slice(0,5))'));
  assert.deepStrictEqual(v,[],`boundary: ${p}/${e} read or wrote the real match state outside ctx.play()/ctx.observe(): ${v.join('; ')}`);
  assert(t.run("G.phase==='over'"),`boundary: ${p}/${e} match did not finish`);
  decisions+=t.run('__dec');choices+=t.run('__ch');
  const s=JSON.parse(t.run('JSON.stringify(__samples)'));
  for(const k of Object.keys(s))assert(['own:default','own:2','answer:1'].includes(k),`boundary: unexpected Tactician sample count in ${p}/${e}: ${k} (${JSON.stringify(s)})`);
  answers+=s['answer:1']||0;own+=(s['own:default']||0)+(s['own:2']||0);
 }
 assert(decisions>=40&&choices>=1,`boundary: too few AI decisions observed (${decisions} plans, ${choices} choices)`);
 assert(answers>0,'boundary: the Strategist never modelled an opponent answer with one sample');
 return {decisions,choices,answers,own};
}

async function checks(game,{withStructure=true}={}){const s=withStructure?structure(game):{sites:'-',reachable:'-'};const c=await contract(game);const b=await boundary(game);return {s,c,b};}

// name, changes [[from,to],...], detection by the full check, detection by the run-time sections alone (structure off),
// or null when the change has no run-time effect by design (the structure is then the only layer that sees it).
const CONTROLS=[
 ['module-level flag reintroduced',[["const tacticianStats={plans:0,truncated:0,calls:0};\n","const tacticianStats={plans:0,truncated:0,calls:0};\nlet tacticianFastSamples=0;\n"]],/module-level mutable state/,null],
 ['Strategist bypasses the Tactician API',[["const base=TACTICIAN_API.state(obs);let fallback=null;","const base=tacticianState(obs);let fallback=null;"]],/bypasses TACTICIAN_API/,null],
 ['Tactician choice reads the real state',[["function tacticianChoose(ctx,req){return tacticianPolicy(ctx.observation,req,req.options);}","function tacticianChoose(ctx,req){return tacticianPolicy(observe(ctx.side),req,req.options);}"]],/reads engine state outside a world/,/real match state outside ctx|choice observed 2 times/],
 ['Strategist samples the real face-down cards',[["function strategistPlan(ctx){\n strategistStats.calls++;","function strategistPlan(ctx){\n strategistStats.calls++;globalThis.__realG=G;"],
   ["hidden.forEach((l,i)=>{const c=card(s.hidden[i].def,f);","hidden.forEach((l,i)=>{const rc=globalThis.__realG.board[l].find(x=>x.owner===f&&x.pending);const c=card(rc?rc.def:s.hidden[i].def,f);"]],/reads engine state outside a world/,/real match state outside ctx\.play\(\)\/ctx\.observe\(\): read board/],
 ['world-only guards of the value model removed',[["function tacticianValue(obs,o,first){\n aiWorldOnly();","function tacticianValue(obs,o,first){\n"],["function tacticianLane(obs,l,o){\n aiWorldOnly();","function tacticianLane(obs,l,o){\n"]],/(tacticianLane|tacticianValue) does not start with aiWorldOnly/,/world-only tacticianValue ran outside a world/],
 ['world adapter registered as choose()',[["name:'Тактик',plan:tacticianPlan,choose:(ctx,req)=>tacticianChoose(ctx,req)});","name:'Тактик',plan:tacticianPlan,choose:(ctx,req)=>tacticianWorldPick(ctx.side,{...req,options:req.options.map((x,i)=>i)})});"]],/Tactician choose\(\) is not the descriptor policy/,/AI world function called outside runAiSandbox/],
 ['extra sandbox site with the real state',[["const base=tacticianState(obs);let best=null,bestV=-Infinity;","runAiSandbox(G,1,()=>G.turn);const base=tacticianState(obs);let best=null,bestV=-Infinity;"]],/runAiSandbox called outside the known AI sites|reads engine state outside a world/,/real match state outside ctx/],
 ['async callbacks accepted',[["if(typeof fn!=='function'||AI_WORLD_REFUSED.includes(Object.getPrototypeOf(fn)))throw","if(typeof fn!=='function')throw"]],/an async callback not refused/,/an async callback not refused/],
 ['deferred work not blocked',[["[Promise.prototype,'then']])if(typeof o[k]==='function'){blocked.push([o,k,o[k]]);o[k]=aiWorldDeferred;}","[Promise.prototype,'then']])if(false){}"]],/setTimeout not refused inside a world/,/setTimeout not refused inside a world/],
 ['blocked APIs not restored',[["matchView=view;matchHooks=hooks;for(const [o,k,f] of blocked)o[k]=f;}","matchView=view;matchHooks=hooks;}"]],/state not restored after/,/state not restored after/],
 ['world keeps the tutorial hooks and the view',[["matchView=NO_MATCH_VIEW;matchHooks=NO_MATCH_HOOKS;let r;","let r;"]],/asynchronous code reachable from an AI world|sees the tutorial hooks or the view/,/sees the tutorial hooks or the view/],
 ['depth left behind on exceptions',[["try{r=aiWorldEnter(state,seed,fn);}finally{aiWorldDepth--;matchView=view;matchHooks=hooks;for(const [o,k,f] of blocked)o[k]=f;}","r=aiWorldEnter(state,seed,fn);aiWorldDepth--;matchView=view;matchHooks=hooks;for(const [o,k,f] of blocked)o[k]=f;"]],/state not restored after/,/state not restored after/],
 ['async helper reachable from a world',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","async function strategistNote(){await null;}\nfunction strategistPlayout(obs,o,horizon){\n aiWorldOnly();strategistNote();"]],/asynchronous code reachable from an AI world: .*strategistNote/,null],
 ['thenable result accepted',[["if(r!==null&&(typeof r==='object'||typeof r==='function')&&typeof r.then==='function')throw","if(false)throw"]],/a thenable result accepted|a promise result accepted/,/a thenable result accepted|a promise result accepted/],
 ['Strategist answers with the normal sample count',[["answer:ctx=>tacticianPlanWith(ctx,1)","answer:ctx=>tacticianPlanWith(ctx,TACTICIAN.samples)"]],/unexpected Tactician sample count|never modelled an opponent answer/,/unexpected Tactician sample count|never modelled an opponent answer/],
];

(async()=>{
 let r;try{r=await checks(GAME);}catch(e){console.error('FAIL: '+e.message);process.exit(1);}
 console.log(`  structure: ${r.s.sites} sandbox sites, ${r.s.reachable} declarations reachable from worlds, none asynchronous`);
 console.log(`  boundary: ${r.b.decisions} real-match plans and ${r.b.choices} target choices of non-legacy strategies; Tactician evaluations: own ${r.b.own}, modelled answers ${r.b.answers} (1 sample)`);
 console.log(`  residual: await continuation of an async helper called inside a world ran after it with the real G = ${r.c.residualContinuationRanWithRealG} (not interceptable at run time; excluded statically)`);
 let n=0;
 if(!A['no-controls'])for(const [name,changes,full,run] of CONTROLS){
  let src=GAME;for(const [from,to] of changes){assert.equal(src.split(from).length-1,1,`control "${name}": target text must occur exactly once`);src=src.replace(from,to);}
  const got=[];
  for(const [want,withStructure] of [[full,true],[run,false]]){if(!want)continue;
   let msg=null;try{await checks(src,{withStructure});}catch(e){msg=String(e.message).split('\n')[0];}
   if(msg===null||!want.test(msg)){console.error(`FAIL: control "${name}" not detected by the ${withStructure?'full check':'run-time sections'}${msg?` (got: ${msg})`:''}`);process.exit(1);}
   got.push((withStructure?'full: ':'run-time: ')+msg.slice(0,130));}
  console.log(`DETECTED ${name} — ${got.join('; ')}`);n++;
 }
 console.log(`PASS: AI boundary (no AI module state; Strategist only through TACTICIAN_API; no engine state outside worlds; world-only guards; ${r.s.sites} known sandbox sites with plain callbacks; no async code reachable from worlds; synchronous sandbox contract enforced and restored; real-match plans and choices read only ctx)${A['no-controls']?'':`; ${n}/${CONTROLS.length} negative controls detected`}`);
})();
