#!/usr/bin/env node
// GIFTED-004E B3 (#48): isolation of the random streams of the real match and of the AI's hypothetical worlds.
//  1. Structure (executable code, comments and strings blanked): Math.random is read in exactly two places — the
//     match stream MATCH_RNG and the frozen Novice body (bound to NOVICE_MATH) — and never assigned; the current
//     stream is assigned only in its declaration and in the world installer (runAiSandbox → aiWorldEnter since B4), which
//     restores it in finally.
//  2. Streams: rand() draws from the platform source in a real match (one draw per call, same value); a stream
//     is frozen and exposes only next(); a sandbox stream is seededRng(seed): the LCG of its seed, independent of
//     the position of the match stream, identical for the same seed, different for another seed.
//  3. Nested worlds: an inner sandbox does not move the outer stream; the outer stream is back afterwards.
//  4. Exceptions and early exits: G, the uid counter, the log and the stream are restored, no match draw is made.
//  5. Novice: in a real match it draws from the match stream; in a sandbox only from the sandbox stream, and the
//     same world gives the same plan whatever the match stream holds.
//  6. No access to the future randomness of the match: Tactician and Strategist plans (both seats) make no match
//     draw and are identical when the upcoming match stream is replaced by another one during planning.
//  7. Reproducibility: the same seed gives the same match (Novice/Novice and Strategist/Tactician), another seed
//     a different one; the observation given to the AI holds no stream.
// Negative controls: each small change of game.js below must make these checks fail with the expected message;
// the unchanged code must pass (positive control). On the code before B3 the structure check fails.
// Usage: node scripts/check-rng-isolation.cjs [--root=<dir with game.js and tutorial.js>] [--no-controls]
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const {codeOnly}=require('./check-novice-contract.cjs');
const A=Object.fromEntries(process.argv.slice(2).map(a=>{const [k,...v]=a.replace(/^--/,'').split('=');return [k,v.length?v.join('='):true];}));
const ROOT=path.resolve(A.root||path.join(__dirname,'..'));
const TUT=fs.readFileSync(path.join(ROOT,'tutorial.js'),'utf8'),GAME=fs.readFileSync(path.join(ROOT,'game.js'),'utf8');
const lcg=seed=>{let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);};
const first=(seed,k)=>{const r=lcg(seed);return Array.from({length:k},r);};

function boot(game,seed=7){
 let src=lcg(seed),calls=0;const math=Object.create(Math);math.random=()=>{calls++;return src();};
 const ctx=vm.createContext({console,Math:math,performance,setTimeout});
 vm.runInContext(TUT+'\n'+game,ctx);
 const run=s=>vm.runInContext(s,ctx);
 return {run,ctx,math,calls:()=>calls,swap:s=>{const k=src;src=s;return k;}};
}
async function playMatch(t,{pf='eng',p='novice',e='novice',onPlan=null}={}){
 t.run(`setAiStrategy('p','${p}');setAiStrategy('e','${e}');FAST=true;`);
 if(onPlan){t.ctx.__onPlan=onPlan;t.run(`{const __ap=aiPlan;aiPlan=function(o){return __onPlan(o,()=>__ap(o));};}`);}
 t.run(`newGame('${pf}')`);
 for(let i=0;i<6&&t.run('G.phase')!=='over';i++)await t.run("(async()=>{aiPlan('p');await endTurn()})()");
 return t.run(`JSON.stringify({fac:G.fac,locs:G.locs.map(l=>l.id),board:G.board.map(l=>l.map(c=>[c.owner,c.def.id,power(c)])),res:matchOutcome().res,uid:UID})`);
}

async function checks(game,{structure=true}={}){
 // 1. Structure.
 if(structure){const code=codeOnly(game),codeTut=codeOnly(TUT);
 const reads=code.split('Math.random').length-1;
 assert(!/Math\.random\s*=(?!=)/.test(code+codeTut),'structure: Math.random is assigned');
 assert(code.includes('const MATCH_RNG=Object.freeze({next:()=>Math.random()});'),'structure: no match stream MATCH_RNG reading the platform source');
 assert(reads===2&&code.includes('+Math.random()*2.5;'),`structure: Math.random read outside MATCH_RNG and the frozen Novice body (${reads} reads)`);
 const assigns=(code.match(/(?<![.\w$])rng\s*=(?!=)/g)||[]).length;
 assert(assigns===3,`structure: the current stream is assigned ${assigns} times (expected 3: declaration, install and restore in runAiSandbox)`);
 {const w=boot(game,11);// B4: the world is installed by aiWorldEnter (runAiSandbox adds the synchronous contract around it)
  const src=w.run("typeof aiWorldEnter==='function'?aiWorldEnter.toString():runAiSandbox.toString()");
  assert(/finally\{[^}]*\brng=saved\.rng;?\}/.test(src),'structure: runAiSandbox does not restore the stream in finally');}}
 const t=boot(game,11);

 // 2. Streams.
 assert(t.run('Object.isFrozen(MATCH_RNG)&&Object.isFrozen(seededRng(1))'),'streams: a stream is not frozen');
 assert(t.run("JSON.stringify(Object.getOwnPropertyNames(seededRng(1)))")==='["next"]'&&t.run("JSON.stringify(Object.getOwnPropertyNames(MATCH_RNG))")==='["next"]','streams: a stream exposes more than next()');
 t.run("newGame('eng')");
 {const c0=t.calls(),k=t.swap(lcg(4242)),v=JSON.parse(t.run('JSON.stringify([rand(),rand(),rand()])'));t.swap(k);
  assert.deepStrictEqual(v,first(4242,3),'streams: rand() in the match does not return the platform source');assert.equal(t.calls()-c0,3,'streams: rand() in the match is not one draw per call');}
 const sb=s=>JSON.parse(t.run(`JSON.stringify(runAiSandbox(tacticianClone(G),${s},()=>[rand(),rand(),rand(),rand()]))`));
 {t.run('var __mr=Math.random');const c0=t.calls(),a=sb(1234);assert(t.run('Math.random===__mr'),'streams: the sandbox replaced Math.random');assert.equal(t.calls()-c0,0,'streams: the sandbox drew from the match stream');
  assert.deepStrictEqual(a,first(1234,4),'streams: the sandbox stream is not seededRng(seed)');
  t.run('rand();rand();rand();rand();rand()');assert.deepStrictEqual(sb(1234),a,'streams: the sandbox stream depends on the position of the match stream');
  assert.notDeepStrictEqual(sb(1235),a,'streams: different seeds give the same sandbox stream');
  assert(t.run('rng===MATCH_RNG'),'streams: random stream not restored after a sandbox');}

 // 3. Nested worlds.
 {const c0=t.calls();
  const r=JSON.parse(t.run(`JSON.stringify(runAiSandbox(tacticianClone(G),77,()=>{const outer=rng,a1=rand();
   const inner=runAiSandbox(tacticianClone(G),88,()=>[rand(),rand(),rand()]);const back=rng===outer;return {a:[a1,rand(),rand()],inner,back};}))`));
  assert.equal(t.calls()-c0,0,'nested: a nested world drew from the match stream');
  assert(r.back,'nested: random stream not restored to the outer world');
  assert.deepStrictEqual(r.a,first(77,3),'nested: the inner world moved the outer stream');
  assert.deepStrictEqual(r.inner,first(88,3),'nested: the inner world stream is not its own');
  assert(t.run('rng===MATCH_RNG'),'nested: random stream not restored after nested worlds');}

 // 4. Exceptions and early exits.
 {const c0=t.calls(),before=t.run('JSON.stringify([UID,logLines.length])');
  t.run('var __g=G,__log=logLines');
  const thrown=t.run(`(()=>{try{runAiSandbox(tacticianClone(G),5,()=>{rand();UID+=1000;logLines.push('x');throw Error('world failed');});}catch(e){return e.message;}})()`);
  assert.equal(thrown,'world failed','exceptions: the sandbox swallowed the exception');
  assert(t.run('rng===MATCH_RNG'),'exceptions: random stream not restored after an exception');
  assert(t.run('G===__g&&logLines===__log')&&t.run('JSON.stringify([UID,logLines.length])')===before,'exceptions: match state not restored after an exception');
  const r=JSON.parse(t.run(`JSON.stringify(runAiSandbox(tacticianClone(G),9,()=>{const a=[rand()];
   try{runAiSandbox(tacticianClone(G),10,()=>{rand();throw Error('inner');});}catch(e){}a.push(rand());
   for(let i=0;;i++){const x=runAiSandbox(tacticianClone(G),11,()=>{for(let k=0;;k++){if(k===2)return rand();rand();}});if(i===1){a.push(x);break;}}
   a.push(rand());return a;}))`));
  assert.deepStrictEqual([r[0],r[1],r[3]],first(9,3),'exceptions: random stream not restored after an exception in a nested world');
  assert.equal(r[2],first(11,3)[2],'exceptions: early return from a world used a wrong stream');
  assert.equal(t.calls()-c0,0,'exceptions: a failing world drew from the match stream');
  assert(t.run('rng===MATCH_RNG'),'exceptions: random stream not restored after early exits');}

 // 5. Novice.
 {const n=boot(game,23);n.run("FAST=true;newGame('kee')");await n.run('endTurn()');
  const c0=n.calls();const plays=s=>n.run(`JSON.stringify(runAiSandbox(tacticianClone(G),${s},()=>{noviceAiPlan('e');noviceAiPlan('p');return G.board.map(l=>l.filter(c=>c.pending).map(c=>c.owner+c.def.id));}))`);
  const w1=plays(31);assert.equal(n.calls()-c0,0,'novice: the Novice drew from the match stream inside a sandbox');
  n.run('rand();rand();rand()');const w2=plays(31);assert.equal(w1,w2,'novice: the Novice plan in a world depends on the match stream');
  assert(n.run('rng===MATCH_RNG'),'novice: random stream not restored');
  const c1=n.calls();n.run("noviceAiPlan('p')");assert(n.calls()-c1>0,'novice: the Novice does not draw from the match stream in the real match');}

 // 6. No access to the future randomness of the match (AI planning only uses its own sandbox streams).
 for(const [p,e,pf] of [['tactician','strategist','ast'],['strategist','tactician','kee']]){
  const log={a:[],b:[]};let drawn=0;
  const spy=(t,key,other)=>(o,plan)=>{if(aiOf(o)==='novice')return plan();
   const c0=t.calls(),k=other?t.swap(lcg(0xbad5eed)):null;const r=plan();if(other)t.swap(k);drawn+=t.calls()-c0-(other?0:0);
   log[key].push(o+t.run(`JSON.stringify(G.board.map(l=>l.filter(c=>c.owner==='${o}'&&c.pending).map(c=>c.def.id)))`));return r;};
  const aiOf=o=>o==='p'?p:e;
  const ta=boot(game,97),tb=boot(game,97);
  const ra=await playMatch(ta,{pf,p,e,onPlan:spy(ta,'a',false)}),rb=await playMatch(tb,{pf,p,e,onPlan:spy(tb,'b',true)});
  assert.equal(drawn,0,`future: ${p}/${e} planning drew from the match stream`);
  assert(log.a.length>=10,`future: too few AI plans observed (${log.a.length})`);
  assert.deepStrictEqual(log.b,log.a,`future: ${p}/${e} plans changed when the upcoming match stream was replaced`);
  assert.equal(rb,ra,`future: ${p}/${e} match changed when the upcoming match stream was replaced during planning`);
 }

 // 7. Reproducibility and observation.
 for(const [p,e] of [['novice','novice'],['strategist','tactician']]){
  const a=await playMatch(boot(game,2026),{p,e}),b=await playMatch(boot(game,2026),{p,e}),c=await playMatch(boot(game,2027),{p,e});
  assert.equal(a,b,`reproducibility: ${p}/${e} same seed, different match`);assert.notEqual(a,c,`reproducibility: ${p}/${e} another seed, same match`);
 }
 {const o=boot(game,5);o.run("newGame('ast')");
  const keys=o.run("JSON.stringify(Object.keys(aiContext('e')))"),obs=o.run("JSON.stringify(observe('e'))");
  assert.equal(keys,'["side","observation","play","observe"]','observation: the AI context changed');assert(!/rng|seed|random/i.test(obs),'observation: the AI observation holds random-stream data');}
}

const CONTROLS=[// name, change, detection by the full check, detection by the behaviour sections alone (structure off)
 ['sandbox shares the match stream',"G=state;logLines=[];rng=seededRng(seed);","G=state;logLines=[];",/stream is assigned 2 times/,/the sandbox drew from the match stream/],
 ['sandbox does not restore the stream',"logLines=saved.logLines;rng=saved.rng;}","logLines=saved.logLines;}",/stream is assigned 2 times/,/random stream not restored after a sandbox/],
 ['restore skipped on exceptions',"try{return fn();}finally{G=saved.G;UID=saved.UID;logLines=saved.logLines;rng=saved.rng;}","const r=fn();G=saved.G;UID=saved.UID;logLines=saved.logLines;rng=saved.rng;return r;",/does not restore the stream in finally/,/random stream not restored after an exception/],
 ['sandbox replaces Math.random (design before B3)',"G=state;logLines=[];rng=seededRng(seed);","G=state;logLines=[];const __s=seededRng(seed);Math.random=()=>__s.next();",/Math\.random is assigned/,/the sandbox replaced Math\.random/],
 ['Novice reads the global Math',"const noviceAiPlan=(Math=>function noviceAiPlan(o){","const noviceAiPlan=(M=>function noviceAiPlan(o){",/novice: the Novice drew from the match stream inside a sandbox/,/novice: the Novice drew from the match stream inside a sandbox/],
 ['Strategist sampling from Math.random',"const sShuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));","const sShuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));",/Math\.random read outside/,/future: .*(drew from the match stream|plans changed)/],
 ['Strategist world seed from the match stream',"   const seed=(0x51ed27*(w+1)+obs.turn*977+(o==='p'?13:29))>>>0;","   const seed=(rand()*4294967296)>>>0;",/future: .*(drew from the match stream|plans changed)/,/future: .*(drew from the match stream|plans changed)/],
 ['streams share one state',"function seededRng(seed){let n=seed>>>0;return Object.freeze({next:()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)});}","const SHARED={n:0};function seededRng(seed){SHARED.n=seed>>>0;return Object.freeze({next:()=>((SHARED.n=(Math.imul(SHARED.n,1664525)+1013904223)>>>0)/4294967296)});}",/nested: the inner world moved the outer stream/,/nested: the inner world moved the outer stream/],
 ['stream exposes its state',"function seededRng(seed){let n=seed>>>0;return Object.freeze({next:","function seededRng(seed){let n=seed>>>0;return Object.freeze({get state(){return n;},next:",/exposes more than next/,/exposes more than next/],
 ['match draw replaced in rand()',"const rand=()=>rng.next();","const rand=()=>rng===MATCH_RNG?0.5:rng.next();",/rand\(\) in the match does not return the platform source/,/rand\(\) in the match does not return the platform source/],
];

(async()=>{
 try{await checks(GAME);}catch(e){console.error('FAIL: '+e.message);process.exit(1);}
 let n=0;
 if(!A['no-controls']){
  for(const [name,from,to,...want] of CONTROLS){
   assert.equal(GAME.split(from).length-1,1,`control "${name}": target text must occur exactly once`);
   const got=[];
   for(const [k,structure] of [[0,true],[1,false]]){let msg=null;try{await checks(GAME.replace(from,to),{structure});}catch(e){msg=String(e.message);}
    if(msg===null||!want[k].test(msg)){console.error(`FAIL: control "${name}" not detected by the ${structure?'full check':'behaviour sections'}${msg?` (got: ${msg})`:''}`);process.exit(1);}got.push(msg);}
   console.log(`DETECTED ${name} — full: ${got[0]}; behaviour: ${got[1]}`);n++;
  }
 }
 console.log(`PASS: RNG isolation (structure; match stream = platform source; sandbox streams seeded, independent and restored in nested worlds, on exceptions and early exits; Novice bound to the current stream; Tactician/Strategist plans make no match draw and ignore the upcoming match stream; same seed reproducible; no stream in the observation)${A['no-controls']?'':`; ${n}/${CONTROLS.length} negative controls detected`}`);
})();
