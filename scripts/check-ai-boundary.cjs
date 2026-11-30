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
// Negative controls: each small change below (game.js, tutorial.js or index.html) must fail these checks with the expected
// message, including the inspector's bypass of PR #79 (shown live first); the unchanged code passes (positive control), and
// legitimate synchronous patterns stay accepted. A native await continuation is not interceptable at run time (section 2
// shows it); the fail-closed synchronous contract (syncContract, sections A-E) refuses every way to start async code in a world.
// Usage: node scripts/check-ai-boundary.cjs [--root=<dir with game.js and tutorial.js>] [--no-controls]
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const {codeOnly}=require('./check-novice-contract.cjs');
const A=Object.fromEntries(process.argv.slice(2).map(a=>{const [k,...v]=a.replace(/^--/,'').split('=');return [k,v.length?v.join('='):true];}));
const ROOT=path.resolve(A.root||path.join(__dirname,'..'));
const GAME=fs.readFileSync(path.join(ROOT,'game.js'),'utf8'),TUT0=fs.readFileSync(path.join(ROOT,'tutorial.js'),'utf8'),HTML0=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
let TUT=TUT0,HTML=HTML0;// a control may change them for one run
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
  if(!d){const m=/^(?:async\s+)?function\s*\*?\s*([\w$]+)\s*\(|^(?:const|let|var)\s+([\w$]+)\s*=/.exec(t.slice(k,k+200));
   if(m&&(k===0||/[\s;}]/.test(t[k-1]))){const name=m[1]||m[2];let e;
    if(m[1]){const p=t.indexOf('(',k);const b=t.indexOf('{',close(t,p));e=close(t,b)+1;}
    else{e=k+m[0].length;let dd=0;for(;e<t.length;e++){const c=t[e];if(OPEN[c])dd++;else if(c===')'||c===']'||c==='}')dd--;else if(c===';'&&!dd)break;else if(c==='\n'&&!dd&&/^\s*(const|let|function|async|\/\*|if|registerAiStrategy)\b/.test(t.slice(e+1,e+40)))break;}}
    out.set(name,[k,e]);k=e-1;continue;}}
  if(OPEN[ch])d++;else if(ch===')'||ch===']'||ch==='}')d--;}
 return out;}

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
 const sync=syncContract(game,code,tut,calls);
 return {sites:calls.length,reachable:sync.reachable,calls:sync.calls};
}

// ---- Fail-closed synchronous contract of the AI worlds (GIFTED-004E B4, after the inspection of PR #79) ----
// A native `await` continuation cannot be intercepted at run time, so the absence of asynchronous execution inside a
// world is proved statically, and anything the proof cannot see is refused:
//  A. Inventory (whole game.js, tutorial.js and the inline scripts of index.html): `async`/`await` occur only in the
//     reviewed async functions ASYNC_DECLS and in the literals of the pinned kernel. Any new async code fails.
//  A'. Guard (architectural decision on PR #79, variant 2; the load-bearing rule): every async function starts with
//     `if(aiWorldRefusesAsync())return;` and has no default parameters. Inside a world it returns before any effect or
//     await whatever the call path, and the world fails synchronously (checked at run time in section 2).
//  B. The async functions never escape as values: every occurrence of their names is the declaration or a direct call,
//     and no direct call lies in code that can run in a world.
//  C. No channel can fetch a function by a computed name or evaluate code from a string anywhere in the code: the global
//     object (globalThis, window, self, top, parent, frames, opener, defaultView; window only for addEventListener),
//     eval, Function, constructor, Reflect, Proxy, __proto__, property descriptors, with, import(), workers, `this[...]`
//     or this.<async name>, string timers, document.write, script elements, inline HTML event handlers, javascript: URLs.
//     So no async function value exists anywhere except under its own name (A + B + C).
//  D. Kernel pinned: the contract code (runAiSandbox, aiWorldEnter, aiWorldOnly, aiWorldDeferred, AI_WORLD_REFUSED) must
//     match KERNEL_SHA256; any change of it must be reviewed together with this check.
//  E. Lint, not the proof (A' is): code that can run in a world (world callbacks, world-only functions, card/location/faction data, every declaration
//     they reference by name, every definition of every method they call by name; tutorial hooks and the view are
//     excluded only because the kernel installs NO_MATCH_HOOKS/NO_MATCH_VIEW in every world) may call only known targets:
//     a declaration of these scripts, a local binding, a method whose every definition in these scripts is a function
//     literal or a declaration, a reviewed built-in method or constructor, or a parenthesised function literal (IIFE).
//     Computed calls x[k](), calls of call results, .call/.apply/.bind and tagged templates are refused; so is every
//     unknown target and every call through a local of unknown origin (destructuring, member read of a property that is
//     not always a function, call result). Parameters are not traced. Scope: trusted repository code.
const ASYNC_DECLS=['resolveAstroCard','endTurn'];
const ASYNC_DIRECT_CALLERS={resolveAstroCard:['endTurn'],endTurn:['<top-level UI handler>']};
const KERNEL=['runAiSandbox','aiWorldEnter','aiWorldOnly','aiWorldDeferred','AI_WORLD_REFUSED','aiWorldAsyncRefused','aiWorldRefusesAsync'];
const KERNEL_SHA256='e1397b988458f90e28571db58b384a22b1c39dee7b42009620e9a1dd174c2856';
const BUILTIN_CALLS=new Set(['Array','Error','TypeError','Number','String','Boolean','Object','isNaN','isFinite','parseInt','parseFloat']);
const BUILTIN_NEW=new Set(['Set','Map','WeakMap','Error','TypeError','Array']);
const BUILTIN_METHODS=new Set(['map','reduce','some','every','filter','flatMap','flat','fill','slice','concat','splice','forEach','push','pop','shift','unshift','indexOf','lastIndexOf','includes','find','findIndex','sort','reverse','join','keys','values','entries','at',
 'floor','ceil','round','min','max','abs','exp','log','sqrt','pow','sign','trunc','imul','random','assign','freeze','isFrozen','create','getPrototypeOf','getOwnPropertyNames','fromEntries','parse','stringify','from','isArray','has','get','set','add','delete','clear','now','toFixed','padStart','repeat','replace','split','trim','startsWith','endsWith','toLowerCase','toUpperCase','charAt']);
const KW=new Set('if for while switch catch return typeof function new await yield else do in of instanceof void delete throw case async'.split(' '));
const sha256=t=>require('crypto').createHash('sha256').update(t).digest('hex');
// Declared names of a fragment: variables, functions, parameters (also destructured and defaulted), catch and loop bindings.
function localsOf(t){const out=new Set(),addList=l=>{for(const p of l.replace(/[{}\[\]()]/g,',').split(','))
  {const n=p.split('=')[0].replace(/\.\.\./,'').trim().split(':').pop().trim();if(/^[\w$]+$/.test(n))out.add(n);}};
 // Every declarator of a const/let/var statement (a,b=…,[c,d]=…), split at top-level commas.
 for(const m of t.matchAll(/(?<![\w$.])(?:const|let|var)(?![\w$])/g)){let k=m.index+m[0].length,d=0,s0=k;const parts=[];
  for(;k<t.length;k++){const c=t[k];if(OPEN[c])d++;else if(c===')'||c===']'||c==='}'){if(!d)break;d--;}else if(!d&&(c===';'||(c===','&&true))){parts.push(t.slice(s0,k));s0=k+1;if(c===';')break;}
   else if(!d&&/\b(of|in)\s/.test(t.slice(k,k+3))&&/^\s*[\w$\[\]{},\s]*$/.test(t.slice(s0,k)))break;}
  parts.push(t.slice(s0,k));
  for(const p of parts){const lhs=p.split('=')[0].trim().replace(/\s+(of|in)\b[\s\S]*$/,'');if(/^[\w$]+$/.test(lhs))out.add(lhs);else if(/^[\[{]/.test(lhs))addList(lhs);}}
 for(const m of t.matchAll(/function\s*\*?\s*([\w$]*)\s*\(/g)){if(m[1])out.add(m[1]);const o=t.indexOf('(',m.index);addList(t.slice(o+1,close(t,o)));}
 for(const m of t.matchAll(/\)\s*=>/g)){let d=0,k=m.index;for(;k>=0;k--){if(t[k]===')')d++;else if(t[k]==='('&&!--d)break;}if(k>=0)addList(t.slice(k+1,m.index));}
 for(const m of t.matchAll(/(?<![\w$.])([\w$]+)\s*=>/g))out.add(m[1]);
 for(const m of t.matchAll(/catch\s*\(\s*([\w$]+)/g))out.add(m[1]);
 return out;}
// Property definitions by name across both scripts: object-literal keys, method shorthands and member assignments.
function propertyDefs(t){const defs=new Map(),put=(n,kind,v,at)=>{if(!defs.has(n))defs.set(n,[]);defs.get(n).push({kind,v,at});};
 const valueAt=k=>{let e=k,d=0;for(;e<t.length;e++){const c=t[e];if(OPEN[c])d++;else if(c===')'||c===']'||c==='}'){if(!d)break;d--;}else if((c===','||c===';')&&!d)break;}return t.slice(k,e).trim();};
 for(const m of t.matchAll(/([{,]\s*)([\w$]+)\s*:(?!:)/g)){const k=m.index+m[0].length;put(m[2],'key',valueAt(k),m.index);}
 for(const m of t.matchAll(/([{,]\s*)([\w$]+)\s*\(([^()]*)\)\s*\{/g)){if(KW.has(m[2]))continue;const b=t.indexOf('{',m.index+m[1].length+m[2].length);put(m[2],'method','function'+t.slice(t.indexOf('(',m.index+m[1].length),close(t,b)+1),m.index);}
 for(const m of t.matchAll(/\.([\w$]+)\s*=(?![=>])/g))put(m[1],'assign',valueAt(m.index+m[0].length),m.index);
 return defs;}
// A local is of unknown origin when some binding of it in the fragment is not a function literal or a declaration
// name: destructuring, a member read, a call result, a let/var assignment from such a value. Parameters are not traced
// (their values come from the callers); the guard of the async functions covers every such path at run time.
function unknownOrigin(t,name){
 const esc=name.replace(/[$]/g,'\\$');
 // A value read from a property is known when every definition of that property in the scripts is a function.
 const propKnown=p=>{const ds=(DEFS.get(p)||[]).filter(d=>!EXCL.some(([a,b])=>a<=d.at&&d.at<b));
  return ds.length>0&&ds.every(d=>{const v=descriptorValue(d.v)??d.v;return isFnLiteral(v)||d.kind==='method'||(/^[\w$]+$/.test(v)&&FN_DECLS.has(v));});};
 const valueKnown=v0=>{const v=v0.replace(/\s*\|\|\s*\(*\s*(\([^()]*\)|[\w$]+)\s*=>[\s\S]*$/,'').trim();// `x.p || fallback literal`
  if(isFnLiteral(v))return true;const id=/^[\w$]+(?=\s*$)/.exec(v);if(id)return FN_DECLS.has(id[0]);
  const pr=/^[\w$.\]\[?]*\.\s*([\w$]+)\s*$/.exec(v);return !!pr&&propKnown(pr[1]);};
 for(const m of t.matchAll(new RegExp(`(?<![\\w$.])(?:const|let|var)\\s*([\\[{][^=;]*(?<![\\w$])${esc}(?![\\w$])[^=;]*[\\]}])\\s*=`,'g'))){
  const pat=m[1];const km=new RegExp(`([\\w$]+)\\s*:\\s*${esc}(?![\\w$])`).exec(pat);const prop=km?km[1]:(pat.startsWith('{')?name:null);
  if(!prop||!propKnown(prop))return true;}
 for(const m of t.matchAll(new RegExp(`(?<![\\w$.])${esc}\\s*=(?![=>])`,'g'))){let e=m.index+m[0].length,d=0;
  for(;e<t.length;e++){const c=t[e];if(OPEN[c])d++;else if(c===')'||c===']'||c==='}'){if(!d)break;d--;}else if(!d&&(c===','||c===';'||c==='\n'))break;}
  if(!valueKnown(t.slice(m.index+m[0].length,e).trim()))return true;}
 return false;}
let DEFS=new Map(),EXCL=[];
let FN_DECLS=new Set();
const isFnLiteral=v=>/^(function\b|\(([^()]|\([^()]*\))*\)\s*=>|[\w$]+\s*=>)/.test(v);
// A data property descriptor {value:f} (Object.create) defines the property as f.
const descriptorValue=v=>{const m=/^\{\s*value\s*:([\s\S]*)\}$/.exec(v);return m&&!/[{,]\s*(get|set)\s*:/.test(v)?m[1].trim():null;};

function syncContract(raw,code,tut,calls){
 const html=HTML;
 const inline=[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>codeOnly(m[1])).join('\n');
 const files=[['game.js',code],['tutorial.js',tut],['index.html inline script',inline]];
 const nodes=new Map(),nodeFile=new Map();
 for(const [f,t] of files)for(const [n,[a,b]] of decls(t)){nodes.set(n,t.slice(a,b));nodeFile.set(n,f);}
 const line=(t,i)=>t.slice(0,i).split('\n').length;
 const kernelText=KERNEL.map(n=>{assert(nodes.has(n),'sync contract D: kernel declaration missing: '+n);return nodes.get(n);});
 const outsideKernel=t=>{let r=t;for(const k of kernelText){const i=r.indexOf(k);if(i>=0)r=r.slice(0,i)+k.replace(/[^\n]/g,' ')+r.slice(i+k.length);}return r;};
 // D. Kernel pin.
 const ks=sha256(kernelText.join('\n'));
 assert.equal(ks,KERNEL_SHA256,`sync contract D: the kernel of the world contract changed (sha256 ${ks.slice(0,16)}…); review it and update KERNEL_SHA256`);
 // A. Inventory of asynchronous code.
 const asyncDecls=new Map();
 for(const [f,t0] of files){const t=outsideKernel(t0);
  for(const m of t.matchAll(/(?<![\w$])async(?![\w$])/g)){const d=/^async\s+function\s+([\w$]+)\s*\(/.exec(t.slice(m.index,m.index+80));
   assert(d&&ASYNC_DECLS.includes(d[1])&&nodes.get(d[1])&&t.slice(m.index).startsWith(nodes.get(d[1])),`sync contract A: asynchronous code outside the reviewed inventory in ${f}:${line(t,m.index)} «${t.slice(m.index,m.index+60).trim()}»`);
   asyncDecls.set(d[1],f);}
  for(const m of t.matchAll(/(?<![\w$])await(?![\w$])/g)){const inside=ASYNC_DECLS.some(n=>{const b=nodes.get(n),i=b?t.indexOf(b):-1;return i>=0&&i<=m.index&&m.index<i+b.length;});
   assert(inside,`sync contract A: await outside the reviewed async functions in ${f}:${line(t,m.index)}`);}}
 assert.deepStrictEqual([...asyncDecls.keys()].sort(),[...ASYNC_DECLS].sort(),'sync contract A: the reviewed async functions are not all present');
 // A'. The guard (variant 2 of the architectural decision on PR #79): every async function starts with
 // `if(aiWorldRefusesAsync())return;` as its first statement and has no default parameters (they would run first).
 for(const n of ASYNC_DECLS){const b=nodes.get(n),m=/^async\s+function\s+[\w$]+\s*\(([^()]*)\)\s*\{\s*([\s\S]{0,60})/.exec(b);
  assert(m&&!/=/.test(m[1]),`sync contract A: async function ${n} has default parameters (evaluated before the guard)`);
  assert(/^if\s*\(\s*aiWorldRefusesAsync\s*\(\s*\)\s*\)\s*return\s*;/.test(m[2]),`sync contract A: async function ${n} does not start with the guard if(aiWorldRefusesAsync())return;`);}
 // C. Channels to a function by computed name or to code in strings (raw text for strings, code text otherwise).
 // As properties too: the channels from any object to a window, a constructor (Function) or a property descriptor.
 const FORBIDDEN_PROPS=['constructor','__proto__','defaultView','contentWindow','parentWindow','view','defineProperty','defineProperties','getOwnPropertyDescriptor','getOwnPropertyDescriptors','opener'];
 const FORBIDDEN_TOKENS=['contentWindow','parentWindow','view','globalThis','self','top','parent','frames','opener','defaultView','eval','Function','Reflect','Proxy','constructor','__proto__','defineProperty','defineProperties','getOwnPropertyDescriptor','getOwnPropertyDescriptors','Worker','SharedWorker','importScripts','with','arguments'];
 for(const [f,t0] of files){const t=outsideKernel(t0).replace(/([{,]\s*)[\w$]+(\s*:)/g,(x,a,b)=>a+' '.repeat(x.length-a.length-b.length)+b);
  for(const tok of FORBIDDEN_TOKENS){const m=new RegExp(`(?<![\\w$.])${tok}(?![\\w$])`+(FORBIDDEN_PROPS.includes(tok)?`|\\.\\s*${tok}(?![\\w$])`:'')).exec(t);
   if(m&&!(tok==='with'&&!/^with\s*\(/.test(t.slice(m.index))))assert.fail(`sync contract C: ${tok} in ${f}:${line(t,m.index)} «${t.slice(Math.max(0,m.index-20),m.index+40).trim()}»`);}
  for(const m of t.matchAll(/(?<![\w$.])window(?![\w$])/g))assert(/^window\s*\.\s*(addEventListener|removeEventListener)\s*\(/.test(t.slice(m.index)),`sync contract C: window used other than for event listeners in ${f}:${line(t,m.index)}`);
  for(const m of t.matchAll(/(?<![\w$.])this(?![\w$])/g)){assert(f==='tutorial.js',`sync contract C: this in ${f}:${line(t,m.index)}`);
   assert(!/^this\s*(\[|\.\s*(resolveAstroCard|endTurn)\b)/.test(t.slice(m.index)),`sync contract C: computed or async member of this in ${f}:${line(t,m.index)}`);}
  assert(!/(?<![\w$])import\s*\(/.test(t),`sync contract C: dynamic import in ${f}`);
  {const m=/(?<![\w$.])(get|set)\s+[\w$]+\s*\(|[{,]\s*(get|set)\s*:\s*(function|\(|[\w$]+\s*=>)/.exec(t);assert(!m,`sync contract C: accessor (implicit call on property access) in ${f}:${m?line(t,m.index):0}`);}
  assert(!/\.\s*(write|writeln)\s*\(/.test(t),`sync contract C: document.write in ${f}`);}
 for(const [f,r] of [['game.js',raw],['tutorial.js',TUT],['index.html',html]]){
  for(const [re,what] of [[/(setTimeout|setInterval)\s*\(\s*['"`]/,'a string timer'],[/createElement\s*\(\s*['"`]script/i,'a script element'],[/<[a-z][^<>]*\son[a-z]+\s*=/i,'an inline HTML event handler'],
   [/javascript\s*:/i,'a javascript: URL'],[/\bsrcdoc\b|<\s*(iframe|object|embed|frame)\b/i,'an embedded document (iframe/srcdoc)'],[/setAttribute\s*\(\s*['"`]on/i,'an event-handler attribute'],[/<script(?![^>]*\bsrc=)[^>]*>[^<]*\b(endTurn|resolveAstroCard)\b/,'an async function named in an inline script']]){
   const m=re.exec(r);assert(!m,`sync contract C: ${what} in ${f}:${m?r.slice(0,m.index).split('\n').length:0}`);}}
 // B. Async functions only under their own names and only in direct calls outside world code.
 const asyncUse=new Map();
 for(const [f,t] of files)for(const n of ASYNC_DECLS)for(const m of t.matchAll(new RegExp(`(?<![\\w$.])${n}(?![\\w$])`,'g'))){
  if(/^\s*:/.test(t.slice(m.index+n.length))&&/[{,]\s*$/.test(t.slice(Math.max(0,m.index-40),m.index)))continue;// an object key of the same name
  const decl=nodes.get(n);if(t.slice(m.index-15,m.index).includes('function')&&t.slice(m.index-15).includes(decl.slice(0,30)))continue;
  assert(/^\s*\(/.test(t.slice(m.index+n.length)),`sync contract B: async function ${n} used as a value in ${f}:${line(t,m.index)} «${t.slice(Math.max(0,m.index-25),m.index+n.length+15).trim()}»`);
  let owner='<top-level UI handler>';for(const [k,body] of nodes)if(nodeFile.get(k)===f){const i=t.indexOf(body);if(i>=0&&i<=m.index&&m.index<i+body.length){owner=k;break;}}
  assert((ASYNC_DIRECT_CALLERS[n]||[]).includes(owner),`sync contract B: async function ${n} called from ${owner} (${f}:${line(t,m.index)}); reviewed callers: ${ASYNC_DIRECT_CALLERS[n].join(', ')}`);
  asyncUse.set(n+'←'+owner,(asyncUse.get(n+'←'+owner)||0)+1);}
 // E. World code: reachable fragments and the targets of every call in them.
 const idsOf=t=>t.replace(/\$\{/g,' {').replace(/([{,]\s*)[\w$]+(\s*:)/g,'$1$2').match(/(?<![\w$.])[\w$]+/g)||[];
 const both=[code,tut].join('\n'),defs=propertyDefs(both);
 DEFS=defs;
 FN_DECLS=new Set([...nodes].filter(([,b])=>/^(async\s+)?function\b/.test(b)||/^const\s+[\w$]+\s*=\s*(\([^)]*\)|[\w$]+)\s*=>/.test(b)).map(([n])=>n));
 const spanOf=n=>{const i=both.indexOf(nodes.get(n));return i<0?null:[i,i+nodes.get(n).length];};
 const KERNEL_FORCED={matchHooks:'NO_MATCH_HOOKS',matchView:'NO_MATCH_VIEW'};
 const EXCLUDED=new Set(['TUTORIAL_HOOKS','UI_VIEW']);// never installed in a world (kernel, checked at run time)
 const excludedSpans=[...EXCLUDED].map(spanOf).filter(Boolean);EXCL=excludedSpans;
 const frags=[],seen=new Set(),queue=[];
 const addNode=n=>{if(KERNEL_FORCED[n])n=KERNEL_FORCED[n];if(seen.has(n)||!nodes.has(n)||EXCLUDED.has(n))return;seen.add(n);frags.push([n,nodes.get(n)]);queue.push(nodes.get(n));};
 const addFrag=(name,t)=>{const key='frag:'+name+':'+t;if(seen.has(key))return;seen.add(key);frags.push([name,t]);queue.push(t);};
 for(const n of [...WORLD_ONLY,'CARDS','LOCS','FACTIONS'])addNode(n);
 calls.forEach((c,i)=>addFrag('world callback '+(i+1),code.slice(...c.list[2])));
 const methodsCalled=new Set();let n=0;
 while(queue.length){const t=queue.shift();
  for(const x of idsOf(t))if(nodes.has(x))addNode(x);
  for(const m of t.matchAll(/(?<!\.\.)\.\s*([\w$]+)\s*(?:\?\.)?\(/g)){const name=m[1];
   if(/(?<![\w$.])(matchView|matchHooks)\s*$/.test(t.slice(0,m.index)))continue;// resolved against the kernel-installed no-op objects
   if(methodsCalled.has(name))continue;methodsCalled.add(name);
   for(const d0 of (defs.get(name)||[]).filter(d=>!excludedSpans.some(([a,b])=>a<=d.at&&d.at<b))){const d={...d0,v:descriptorValue(d0.v)??d0.v};if(isFnLiteral(d.v)||d.kind==='method')addFrag('method '+name,d.v);else if(/^[\w$]+$/.test(d.v)&&nodes.has(d.v))addNode(d.v);}}
  if(++n>5000)throw Error('sync contract E: fixpoint did not converge');}
 let nCalls=0;
 const checkedSpans=[...seen].filter(x=>nodes.has(x)&&!KERNEL.includes(x)).map(spanOf).filter(Boolean);
 for(const [name,t] of frags){if(KERNEL.includes(name))continue;const locals=localsOf(t),where=x=>`${name}: «${t.slice(Math.max(0,x-30),x+20).replace(/\s+/g,' ').trim()}»`;
  {const tg=t.search(/(?<![\w$])(?!(?:return|case|typeof|void|in|of|else|do|yield)\s*`)[\w$]+\s*`|[)\]]\s*`/);assert(tg<0,'sync contract E: tagged template in world code: '+where(tg));}
  assert(!/\.\s*(call|apply|bind)\s*\(/.test(t),'sync contract E: .call/.apply/.bind in world code: '+where(t.search(/\.\s*(call|apply|bind)\s*\(/)));
  for(const m of t.matchAll(/([\w$]+|\]|\))\s*(\?\.)?\(/g)){const tok=m[1],at=m.index,before=t.slice(0,at),open=at+m[0].length-1;
   if(/^\s*\{/.test(t.slice(close(t,open)+1))&&tok!==')'&&tok!==']')continue;// method shorthand or a statement head: a definition, not a call
   if(KW.has(tok)&&tok!=='async')continue;if(/function\s*\*?\s*$/.test(before))continue;nCalls++;
   if(tok===']')assert.fail('sync contract E: computed call in world code: '+where(at));
   if(tok===')'){let d=0,k=at;for(;k>=0;k--){if(t[k]===')')d++;else if(t[k]==='('&&!--d)break;}const inner=t.slice(k+1,at).trim();
    assert(isFnLiteral(inner),'sync contract E: call of a computed value in world code: '+where(at));continue;}
   {const rv=/(?<![\w$.])(matchView|matchHooks)\s*\.\s*$/.exec(before);// kernel-installed no-op objects inside every world
    if(rv){const obj=nodes.get(KERNEL_FORCED[rv[1]]);const d=new RegExp(`[{,]\\s*${tok}\\s*(:|\\()`).exec(obj);
     assert(!d||/^[{,]\s*[\w$]+\s*\(/.test(obj.slice(d.index))||isFnLiteral(obj.slice(d.index+d[0].length).trim()),`sync contract E: ${KERNEL_FORCED[rv[1]]}.${tok} is not a function literal`);continue;}}
   if(/(?<!\.\.)\.\s*$/.test(before)&&!/\.\.\.\s*$/.test(before)){const ms=(defs.get(tok)||[]).filter(d=>!excludedSpans.some(([a,b])=>a<=d.at&&d.at<b));
    if(ms.length){for(const d0 of ms){const d={...d0,v:descriptorValue(d0.v)??d0.v};
     const fn=isFnLiteral(d.v)||d.kind==='method'||(/^[\w$]+$/.test(d.v)&&nodes.has(d.v)&&!/^async\b/.test(nodes.get(d.v)));
     const checkedData=!/^[\w$]+$/.test(d.v)&&checkedSpans.some(([a,b])=>a<=d.at&&d.at<b);// data computed by code checked here
     const primitive=/^(true|false|null|undefined|-?\d[\d.e+-]*|'\s*'|"\s*"|`\s*`|''|"")$/.test(d.v.replace(/'[^']*'/g,"''"));// not callable
     assert(fn||checkedData||primitive,`sync contract E: method ${tok} has a definition that is not a known synchronous function: «${d.v.slice(0,50)}» at «${both.slice(Math.max(0,d.at-40),d.at+20).replace(/\s+/g,' ')}»`);}}
    else assert(BUILTIN_METHODS.has(tok),`sync contract E: unknown method ${tok}() in world code: ${where(at)}`);continue;}
   if(/\bnew\s+$/.test(before)){assert(BUILTIN_NEW.has(tok)||nodes.has(tok),'sync contract E: unknown constructor in world code: '+where(at));continue;}
   if(locals.has(tok)&&unknownOrigin(t,tok))assert.fail(`sync contract E: call through a value of unknown origin ${tok}() in world code: ${where(at)}`);
   if(nodes.has(tok)||locals.has(tok)||BUILTIN_CALLS.has(tok))continue;
   assert.fail(`sync contract E: unknown call target ${tok}() in world code: ${where(at)}`);}}
 return {reachable:frags.length,calls:nCalls,asyncUse:[...asyncUse.keys()]};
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
 // The guard of the async functions of the game: whatever the call path inside a world, the body does not start (no
 // effect, no await), the world fails synchronously after the restore, no promise is rejected, nothing is unhandled.
 {const unhandled=[];const onU=e=>unhandled.push(String(e&&e.message||e));process.on('unhandledRejection',onU);
  t.run(`var __bodyRan=0;var __turn0=G.turn,__phase0=G.phase,__busy0=G.busy,__log0=logLines.length;`);
  const FORMS=[['direct',"endTurn()"],['alias',"const f=endTurn;f()"],['destructured from world data',"G.__hook=endTurn;const {__hook:g}=G;g()"],
   ['member read from world data',"G.__hook=resolveAstroCard;const h=G.__hook;h(G.board[0][0]||{def:{}})"],['computed global name',"globalThis['end'+'Turn']()"],
   ['built-in callback',"[0].forEach(endTurn)"],['call()',"endTurn.call(null)"],['Reflect.apply',"Reflect.apply(resolveAstroCard,null,[{def:{}}])"],
   ['nested world',"runAiSandbox(tacticianClone(G),6,()=>{endTurn();return 0;})"],['refusal caught inside the world',"try{runAiSandbox(tacticianClone(G),6,()=>{endTurn();return 0;});}catch(e){}"]];
  for(const [label,code] of FORMS){const r=t.run(`__try(()=>runAiSandbox(tacticianClone(G),5,()=>{${code};return 'started';}))`);
   assert(/an async function was started inside the world/.test(r)&&!r.startsWith('STATE'),`contract: async function started inside a world (${label}) not refused (${r})`);ok('async guard: '+label);}
  await tick();await tick();
  assert(t.run('G.turn===__turn0&&G.phase===__phase0&&G.busy===__busy0&&logLines.length===__log0'),'contract: a refused async function changed the real match');
  assert.equal(t.run('aiWorldAsyncRefused')>0,true,'contract: refusals not counted');
  process.off('unhandledRejection',onU);assert.deepStrictEqual(unhandled,[],'contract: unhandled promise rejections after refused async functions: '+unhandled.join('; '));}
 // Outside worlds the guard does nothing: a normal turn end runs (the regression suites cover full matches).
 {const before=t.run('G.turn');await t.run('endTurn()');assert.equal(t.run('G.turn'),before+1,'contract: endTurn outside a world did not run');}
 // Foreign code (not part of the trusted repository code): an async function injected from outside and started in a world
 // still continues after it with the real G. Shown explicitly; outside the contract by the Architect's decision.
 t.run(`var __late=null;runAiSandbox(tacticianClone(G),5,()=>{(async()=>{await null;__late=(G===__g);})();return 0;});`);await tick();
 return {foreignContinuationRanWithRealG:t.run('__late')};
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

// Liveness of the inspector's mutation: with an async helper injected from outside, its continuation runs after the world with
// the real G (what the static contract must refuse, since no run-time guard can stop a native await).
async function liveLeak(game){
 const t=boot(game,41);
 t.run(`var __leak=null;globalThis.__inspectAsync=async()=>{const inWorld=aiWorldDepth>0;await null;__leak={ran:true,startedInWorld:inWorld,depth:aiWorldDepth,real:G===__real,phase:G&&G.phase};};
  setAiStrategy('e','strategist');FAST=true;newGame('kee');var __real=G;`);
 await tick();const r=JSON.parse(t.run('JSON.stringify(__leak)'));
 assert(r&&r.ran&&r.startedInWorld&&r.real&&r.depth===0,'control mutation is not live: '+JSON.stringify(r));
 return `continuation started in a world ran after it with the real G (${JSON.stringify(r)})`;
}
// Run time for the inspector's mutations of PR #79: a playout in a world whose data carries the game's async function under
// the hook name. The unchanged code ignores it; the mutated code calls it, and the guard refuses it (the world fails).
async function hookCheck(game,mutated){
 const t=boot(game,43);t.run("FAST=true;newGame('ast');var __t0=G.turn,__p0=G.phase;");
 const unhandled=[];const onU=e=>unhandled.push(String(e));process.on('unhandledRejection',onU);
 let msg=null;try{t.run("runAiSandbox(tacticianClone(tacticianState(observe('e'))),3,()=>{G.__hook=endTurn;return strategistPlayout(observe('e'),'e',2);})");}catch(e){msg=e.message;}
 await tick();process.off('unhandledRejection',onU);
 assert(t.run('G.turn===__t0&&G.phase===__p0'),'hook check: the real match changed');assert.deepStrictEqual(unhandled,[],'hook check: unhandled rejections');
 if(!mutated){assert.equal(msg,null,'hook check: unchanged code failed: '+msg);return 'unchanged code ignores the hook';}
 assert(/an async function was started inside the world/.test(msg||''),'hook check: the async function in world data was not refused ('+msg+')');
 return 'the guard refused endTurn called through world data; real match untouched, no unhandled rejection';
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
 ['async callbacks accepted',[["if(typeof fn!=='function'||AI_WORLD_REFUSED.includes(Object.getPrototypeOf(fn)))throw","if(typeof fn!=='function')throw"]],/kernel of the world contract changed/,/an async callback not refused|returned a thenable/],
 ['deferred work not blocked',[["[Promise.prototype,'then']])if(typeof o[k]==='function'){blocked.push([o,k,o[k]]);o[k]=aiWorldDeferred;}","[Promise.prototype,'then']])if(false){}"]],/kernel of the world contract changed/,/setTimeout not refused inside a world/],
 ['blocked APIs not restored',[["matchView=view;matchHooks=hooks;for(const [o,k,f] of blocked)o[k]=f;}","matchView=view;matchHooks=hooks;}"]],/kernel of the world contract changed/,/state not restored after/],
 ['world keeps the tutorial hooks and the view',[["matchView=NO_MATCH_VIEW;matchHooks=NO_MATCH_HOOKS;let r;","let r;"]],/kernel of the world contract changed/,/sees the tutorial hooks or the view/],
 ['depth left behind on exceptions',[["try{r=aiWorldEnter(state,seed,fn);}finally{aiWorldDepth--;matchView=view;matchHooks=hooks;for(const [o,k,f] of blocked)o[k]=f;}","r=aiWorldEnter(state,seed,fn);aiWorldDepth--;matchView=view;matchHooks=hooks;for(const [o,k,f] of blocked)o[k]=f;"]],/kernel of the world contract changed/,/state not restored after/],
 ['async helper reachable from a world',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","async function strategistNote(){await null;}\nfunction strategistPlayout(obs,o,horizon){\n aiWorldOnly();strategistNote();"]],/asynchronous code outside the reviewed inventory .*strategistNote/,null],
 ['thenable result accepted',[["if(r!==null&&(typeof r==='object'||typeof r==='function')&&typeof r.then==='function')throw","if(false)throw"]],/kernel of the world contract changed/,/a thenable result accepted|a promise result accepted/],
 ['Strategist answers with the normal sample count',[["answer:ctx=>tacticianPlanWith(ctx,1)","answer:ctx=>tacticianPlanWith(ctx,TACTICIAN.samples)"]],/unexpected Tactician sample count|never modelled an opponent answer/,/unexpected Tactician sample count|never modelled an opponent answer/],
 // ---- Fail-closed synchronous contract (inspection of PR #79). The first one is the inspector's reproduction: an indirect call
 // through the global object to an async helper that awaits and then reads G; `live` proves at run time that the defect is real
 // (the continuation runs after the world with the real G), the static layer must refuse it.
 ['inspector: indirect globalThis call to an async helper',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); globalThis['__inspectAsync']&&globalThis['__inspectAsync']();"]],/sync contract C: globalThis|computed call/,null,'live'],
 ['inspector variant: async helper declared in game.js',[["const rndOf=","async function __inspectAsync(){await null;return G;}\nconst rndOf="],["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); __inspectAsync();"]],/asynchronous code outside the reviewed inventory/,null],
 ['unknown call target (could be injected)',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); __inspectAsync();"]],/unknown call target __inspectAsync/,null],
 ['computed call on a known object',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); TACTICIAN_API['value'];TACTICIAN_API['state'](obs);"]],/computed call in world code/,null],
 ['call of a computed value',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); rndOf([()=>0])();"]],/call of a computed value/,null],
 ['async function as a value (alias)',[["const rndOf=","const aiLater=endTurn;\nconst rndOf="],["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); aiLater();"]],/async function endTurn used as a value/,null],
 ['async function passed to a built-in',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); [].forEach(resolveAstroCard);"]],/async function resolveAstroCard used as a value/,null],
 ['async function via .call',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); endTurn.call(null);"]],/async function endTurn used as a value|\.call/,null],
 ['async function called directly from world code',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); resolveAstroCard(G.board[0][0]);"]],/async function resolveAstroCard called from strategistPlayout/,null],
 ['async method in an object',[["const rndOf=","const AI_NOTES={go:async()=>{await null;return G;}};\nconst rndOf="],["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); AI_NOTES.go();"]],/asynchronous code outside the reviewed inventory/,null],
 ['async card effect',[["onPlay:c=>buff(c,1)","onPlay:async c=>{await null;buff(c,1);}"]],/asynchronous code outside the reviewed inventory/,null],
 ['async closure inside a world function',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); (async()=>{await null;return G;})();"]],/asynchronous code outside the reviewed inventory/,null],
 ['window lookup by name',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); window['endTurn']&&0;"]],/window used other than for event listeners/,null],
 ['self lookup by name',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); self.endTurn&&0;"]],/sync contract C: self/,null],
 ['code from a string (Function)',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); Function('return 1');"]],/sync contract C: Function/,null],
 ['constructor of a function',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); (()=>0).constructor('return 1');"]],/sync contract C: constructor/,null],
 ['eval',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); eval('1');"]],/sync contract C: eval/,null],
 ['string timer in the UI',[["function showMatchResult({w,lanes,res},finishedSession,resultVersion){","function showMatchResult({w,lanes,res},finishedSession,resultVersion){setTimeout('endTurn()',9);"]],/string timer/,null],
 ['inline HTML event handler in the UI',[["<div class=\"art\" style=","<div class=\"art\" onmouseover=\"AI_X=endTurn\" style="]],/inline HTML event handler/,null],
 ['this lookup by name in the tutorial',[["tutorial","const Tutorial = {","const Tutorial = {\n  later(){return this['end'+'Turn'];},"]],/computed or async member of this/,null],
 ['inline script naming an async function',[["html","</body>","<script>window.addEventListener('load',()=>{globalThis.AI_X=endTurn;});</script></body>"]],/async function named in an inline script|globalThis/,null],
 ['accessor (implicit call)',[["const rndOf=","const AI_A={get v(){return 1;}};\nconst rndOf="]],/accessor/,null],
 ['.bind in world code',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); tSig.bind(null);"]],/\.call\/\.apply\/\.bind/,null],
 ['unknown method in world code',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); G.__hook&&G.__hook();"]],/unknown method __hook/,null],
 ['method defined only by the tutorial hooks',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); G.afterReveal&&G.afterReveal();"]],/unknown method/,null],// by name it also reaches Tutorial.afterReveal (UI code), refused
 ['embedded document in the UI',[["<div class=\"art\" style=","<iframe srcdoc=\"\"></iframe><div class=\"art\" style="]],/embedded document/,null],
 ['new Promise in world code',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); new Promise(r=>r(1));"]],/unknown constructor/,null],
 ['promise reaction in world code',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); G.ready&&G.ready.then(()=>0);"]],/unknown method then|unknown method ready/,null],
 ['async function in a shorthand property',[["const rndOf=","const AI_H={endTurn};\nconst rndOf="]],/async function endTurn used as a value/,null],
 ['animation frame from world code',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); requestAnimationFrame(()=>0);"]],/unknown call target requestAnimationFrame/,null],
 ['async call inside a template in world code',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); const msg=`${resolveAstroCard(G.board[0][0])}`;"]],/async function resolveAstroCard called from strategistPlayout/,null],
 // ---- Variant 2 (callee-side guard), re-inspection of PR #79: the inspector's two mutations, then ways to break the guard.
 ['inspector: call of a world-data property through a local',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); const f=G.__hook;if(f)f();"]],/call through a value of unknown origin f/,null,'hook'],
 ['inspector: call of a destructured world-data property',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); const {__hook:f}=G;if(f)f();"]],/call through a value of unknown origin f/,null,'hook'],
 ['guard removed from endTurn',[["async function endTurn(){if(aiWorldRefusesAsync())return;","async function endTurn(){"]],/endTurn does not start with the guard/,/async function started inside a world \(direct\) not refused/],
 ['guard removed from resolveAstroCard',[["async function resolveAstroCard(c){if(aiWorldRefusesAsync())return;","async function resolveAstroCard(c){"]],/resolveAstroCard does not start with the guard/,/async function started inside a world \(member read from world data\) not refused/],
 ['guard not the first statement',[["async function endTurn(){if(aiWorldRefusesAsync())return;","async function endTurn(){const __x=G&&G.turn;if(aiWorldRefusesAsync())return;"]],/endTurn does not start with the guard/,null],
 ['default parameter evaluated before the guard',[["async function resolveAstroCard(c){","async function resolveAstroCard(c,__x=G&&G.turn){"]],/resolveAstroCard has default parameters/,null],
 ['guarded async helper outside the inventory',[["const rndOf=","async function aiLater(){if(aiWorldRefusesAsync())return;await null;}\nconst rndOf="]],/asynchronous code outside the reviewed inventory/,null],
 ['async arrow with an expression body',[["const rndOf=","const AI_Q=async()=>G;\nconst rndOf="]],/asynchronous code outside the reviewed inventory/,null],
 ['kernel: refusal does not fail the world',[["if(aiWorldAsyncRefused!==refused)throw","if(false)throw"]],/kernel of the world contract changed/,/async function started inside a world .* not refused/],
 ['kernel: guard never refuses',[["function aiWorldRefusesAsync(){if(!aiWorldDepth)return false;","function aiWorldRefusesAsync(){if(true)return false;"]],/kernel of the world contract changed/,/async function started inside a world .* not refused/],
 ['kernel: refusal counter reset by a nested world',[["aiWorldDepth--;matchView=view;matchHooks=hooks;","aiWorldDepth--;aiWorldAsyncRefused=refused;matchView=view;matchHooks=hooks;"]],/kernel of the world contract changed/,/async function started inside a world .* not refused/],
 ['kernel of the contract changed',[["function aiWorldOnly(){if(!aiWorldDepth)throw","function aiWorldOnly(){if(aiWorldDepth<0)throw"]],/kernel of the world contract changed/,/world-only .* ran outside a world/],
];
// Legitimate synchronous code that the contract must keep accepting (structure only: nothing at run time changes).
const POSITIVE=[
 ['local arrow helper in a world function',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); const twice=x=>x*2;twice(1);"]]],
 ['new synchronous helper declaration',[["const rndOf=","function aiNoop(x){return x;}\nconst rndOf="],["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); aiNoop(1);"]]],
 ['synchronous object method dispatch',[["const rndOf=","const AI_NOTE={note(x){return x;},twice:x=>x*2};\nconst rndOf="],["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); AI_NOTE.note(1);AI_NOTE.twice(2);"]]],
 ['named synchronous callback to a built-in',[["const rndOf=","function aiNoop(x){return x;}\nconst rndOf="],["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); [0,1].map(aiNoop).forEach(aiNoop);"]]],
 ['synchronous IIFE',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); (()=>0)();"]]],
 ['card effect with a local helper',[["onPlay:c=>buff(c,1)","onPlay:c=>{const k=n=>n;buff(c,k(1));}"]]],
 ['local bound to a property that is always a function',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); const pickFx=c=>{const f=c.def.onPlay;if(f)f(c);return 1;};pickFx({def:{}});"]]],
 ['local bound to a function or a literal fallback',[["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); const q={};const sc=q.score||((c)=>c);sc(1);"]]],
 ['generator used synchronously',[["const rndOf=","function* aiSeq(){yield 1;}\nconst rndOf="],["function strategistPlayout(obs,o,horizon){\n aiWorldOnly();","function strategistPlayout(obs,o,horizon){\n aiWorldOnly(); [...aiSeq()];"]]],
];

(async()=>{
 let r;try{r=await checks(GAME);console.log('  hook: '+await hookCheck(GAME,false));}catch(e){console.error('FAIL: '+e.message);process.exit(1);}
 console.log(`  structure: ${r.s.sites} sandbox sites; sync contract: async inventory ${ASYNC_DECLS.join(', ')} (direct calls outside worlds only), kernel pinned, ${r.s.reachable} fragments of world code, ${r.s.calls} calls checked (lint E: direct targets known, locals traced to functions; parameters are not traced — the guard at the entry of every async function covers every call path)`);
 console.log(`  boundary: ${r.b.decisions} real-match plans and ${r.b.choices} target choices of non-legacy strategies; Tactician evaluations: own ${r.b.own}, modelled answers ${r.b.answers} (1 sample)`);
 console.log(`  foreign code: an async function injected from outside the repository and started in a world continues after it with the real G = ${r.c.foreignContinuationRanWithRealG} (outside the contract: trusted repository code only)`);
 let n=0,np=0;
 // Applies the changes of a control; a change is [from,to] in game.js or ['tutorial'|'html',from,to].
 const apply=(name,changes)=>{const out={game:GAME,tutorial:TUT0,html:HTML0};
  for(const ch of changes){const [file,from,to]=ch.length===3?ch:['game',...ch];
   assert.equal(out[file].split(from).length-1,1,`control "${name}": target text must occur exactly once in ${file}`);out[file]=out[file].replace(from,to);}
  return out;};
 const runWith=async(v,opts)=>{TUT=v.tutorial;HTML=v.html;try{return await checks(v.game,opts);}finally{TUT=TUT0;HTML=HTML0;}};
 if(!A['no-controls']){
  for(const [name,changes,full,run,live] of CONTROLS){
   const v=apply(name,changes),got=[];
   if(live==='live')got.push('live: '+await liveLeak(v.game));
   if(live==='hook')got.push('run-time: '+await hookCheck(v.game,true));
   for(const [want,withStructure] of [[full,true],[run,false]]){if(!want)continue;
    let msg=null;try{await runWith(v,{withStructure});}catch(e){msg=String(e.message).split('\n')[0];}
    if(msg===null||!want.test(msg)){console.error(`FAIL: control "${name}" not detected by the ${withStructure?'full check':'run-time sections'}${msg?` (got: ${msg})`:''}`);process.exit(1);}
    got.push((withStructure?'full: ':'run-time: ')+msg.slice(0,120));}
   console.log(`DETECTED ${name} — ${got.join('; ')}`);n++;}
  for(const [name,changes] of POSITIVE){const v=apply(name,changes);TUT=v.tutorial;HTML=v.html;
   try{structure(v.game);}catch(e){console.error(`FAIL: legitimate synchronous code refused — ${name}: ${String(e.message).split('\n')[0]}`);process.exit(1);}finally{TUT=TUT0;HTML=HTML0;}
   console.log(`ACCEPTED ${name}`);np++;}
 }
 console.log(`PASS: AI boundary (no AI module state; Strategist only through TACTICIAN_API; no engine state outside worlds; world-only guards; ${r.s.sites} known sandbox sites with plain callbacks; fail-closed synchronous contract (async inventory, no async values, no name lookup channels, pinned kernel, only known synchronous call targets in world code); run-time sandbox contract enforced and restored; real-match plans and choices read only ctx)${A['no-controls']?'':`; ${n}/${CONTROLS.length} negative controls detected, ${np}/${POSITIVE.length} legitimate synchronous patterns accepted`}`);
})();
