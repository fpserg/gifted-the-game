// #67 screening of GD variants (usage: node run.cjs <shard> <shards> <out> <variant>).
// #67 Engineer review (PO 01.01.2027): same 2016 Engineer games as #113 stage A, with Engineer card records. Based on the #113 runner.
// #113 stage A: post-Astro baseline. Research tooling only (not an attestation); game code is not changed.
// Usage: node research/113/run.cjs <shard> <shards> <out.ndjson>
// 3 interfaction pairs x 504 ordered location triples x 2 seat assignments = 3024 games, Strategist vs Strategist,
// symmetric mode (scripts/attest-lib.cjs). Seed = sha256("GIFTED-113|pair|triple"), shared by both seats (block).
// One JSON line per game, appended; line 1 is the identity. A rerun resumes and refuses another identity.
'use strict';
const fs=require('fs'),path=require('path'),L=require('../../scripts/attest-lib.cjs');
const root=path.resolve(__dirname,'../..'),[shard,shards,out,variant]=[+process.argv[2],+process.argv[3],path.resolve(process.argv[4]),process.argv[5]];
process.chdir(root);
// Card variants (GD #67, PO preferences 01.01.2027). Source patches in memory only; game.js is not changed.
const E2={find:"{id:'e2',f:'eng',name:'Заводной жук',cost:1,power:1,icon:'🐞',tag:'ally',text:'При раскрытии: +1 силы случайной другой твоей карте здесь.',onReveal:c=>{const t=rndOf(others(c));if(t)buff(t,1);}},",
 replace:"{id:'e2',f:'eng',name:'Заводной жук',cost:1,power:2,icon:'🐞',art:1,text:'Артефакт.'},"};
const E4={find:"onReveal:c=>others(c).forEach(t=>buff(t,1))},",replace:"onReveal:c=>{const a=others(c);a.forEach(t=>buff(t,1));if(a.length<2)buff(c,1);}},"};
const E6={find:"onReveal:c=>{if(others(c).some(t=>t.def.art))buff(c,3);}},",replace:"onReveal:c=>{if(others(c).some(t=>t.def.art))buff(c,3);else if(allRev(c.owner).some(t=>t!==c&&t.lane!==c.lane&&t.def.art))buff(c,2);}},"};
const E12={find:"onReveal:c=>buff(c,2*others(c).length)},",replace:null};
const machine=f=>({find:E12.find,replace:`onReveal:c=>{const L=others(c).length,D=G.lost?G.lost[c.owner][c.lane]:0,b=${f};if(!aiWorldDepth)__m12.push([L,D,b]);buff(c,b);}},`});
// Destroyed-per-location counter on the match state: counted on real destruction, carried into AI worlds
// through the public observation (destroyed cards and their location are seen by both sides).
const LOST=[
 {find:"publicHistory().destroyed[c.owner].push({uid:c.uid,id:c.def.id});",replace:"{publicHistory().destroyed[c.owner].push({uid:c.uid,id:c.def.id,lane:c.lane});(G.lost||(G.lost={p:[0,0,0],e:[0,0,0]}))[c.owner][c.lane]++;}"},
 {find:"trap:st.trap.map(t=>({...t}))};",replace:"trap:st.trap.map(t=>({...t})),lost:st.lost?{p:[...st.lost.p],e:[...st.lost.e]}:undefined};"}];
const VARIANTS={base:[],e2:[E2],e4:[E4],e6:[E6],e2e6:[E2,E6],pack:[E2,E4,E6],packR3:[E2,E4,E6,...LOST,machine('Math.min(9,3*(L+D))')],packR23:[E2,E4,E6,...LOST,machine('Math.min(9,2*L+3*D)')]};
// Stage C (GD #8286507752). H1 of #69: with the Crooked Arena rule active a side needs a revealed card to win it.
// The AI position value applies the same rule (occupancy); its other choices and the rollout policy are unchanged.
const H1=[
 {find:"function laneWinner(l){const p=laneTotal(l,'p'),e=laneTotal(l,'e');if(p===e)return null;const low=loc(l)&&!locationRuleDisabled(l)&&loc(l).low;",
  replace:"function laneWinner(l){const p=laneTotal(l,'p'),e=laneTotal(l,'e'),low=loc(l)&&!locationRuleDisabled(l)&&loc(l).low;if(low){const a=cardsIn(l,'p').length,b=cardsIn(l,'e').length;if(!a||!b)return a?'p':b?'e':null;}if(p===e)return null;"},
 {find:"const m=low?fo-me:me-fo,",replace:"const na=cardsIn(l,o).length,nb=cardsIn(l,f).length,m=low?(na&&nb?fo-me:na?3:nb?-3:0):me-fo,"}];
// Diagnostic only: Thief keeps cost and power, its effect is off.
const K8OFF=[{find:"onReveal:c=>{const t=maxBy(foes(c));if(t){buff(t,-3);buff(c,3);}}",replace:"onReveal:c=>{}"}];
const R3=[...LOST,machine('Math.min(9,3*(L+D))')];
Object.assign(VARIANTS,{H1,H1packR3:[...H1,E2,E4,E6,...R3],k8off:K8OFF,k8offpackR3:[...K8OFF,E2,E4,E6,...R3],e2R3:[E2,...R3],e2e4R3:[E2,E4,...R3]});
const WANT=(process.argv[6]||'eng-ast,eng-kee,ast-kee').split(',');
const PAIRS=[['eng','ast'],['eng','kee'],['ast','kee']];
const FIND='const locs=scenario?scenario.locations.map(id=>LOCS.find(l=>l.id===id)):shuffle([...LOCS]).slice(0,3);';
const REPLACE='const locs=__locs?__locs.map(id=>LOCS.find(l=>l.id===id)):scenario?scenario.locations.map(id=>LOCS.find(l=>l.id===id)):shuffle([...LOCS]).slice(0,3);';
let base=L.buildSource();
const patches=[{find:FIND,replace:REPLACE},...VARIANTS[variant]];
if(variant.includes('R3')||variant==='packR23')patches.push(
 // The counter travels inside the observation itself, so nested AI worlds (modelled opponent answers) keep it.
 {find:"side:o,turn:G.turn,phase:G.phase,",replace:"side:o,turn:G.turn,phase:G.phase,lost:G.lost||null,"},
 {find:"function tacticianState(obs){",replace:"function tacticianState(obs){const st=__tacticianState(obs);st.lost=obs.lost?{p:[...obs.lost.p],e:[...obs.lost.e]}:undefined;return st;}\nfunction __tacticianState(obs){"});
for(const p of patches){if(base.split(p.find).length!==2)throw Error('patch not found exactly once: '+p.find.slice(0,60));base=base.replace(p.find,()=>p.replace);}
const c=L.makeContext('var __locs=null,__m12=[];\n'+base);
module.exports={c,VARIANTS};
const ids=c.run('LOCS.map(l=>l.id)'),TRIPLES=[];
for(const a of ids)for(const b of ids)for(const d of ids)if(a!==b&&a!==d&&b!==d)TRIPLES.push([a,b,d]);
if(TRIPLES.length!==504)throw Error('expected 504 triples');
const JOBS=[];for(const pair of PAIRS)for(const [t,locs] of TRIPLES.entries())for(const pSide of [0,1])JOBS.push({pair,t,locs,pSide});
const file=f=>L.sha256(fs.readFileSync(f));
const identity={kind:'gifted-67-c',variant,pairs:WANT,game:file('game.js'),tutorial:file('tutorial.js'),lib:file('scripts/attest-lib.cjs'),runner:file(__filename),
 patches:[...L.PATCHES,...patches],shard,shards,games:JOBS.length,node:process.version};
const done=new Set();
// Pairs to run are argv[6]; job numbers, seeds and layouts are identical to #113.
if(fs.existsSync(out)){
 const lines=fs.readFileSync(out,'utf8').split('\n').filter(Boolean),rows=[];
 for(const [n,l] of lines.entries()){try{rows.push(JSON.parse(l));}catch(e){if(n!==lines.length-1)throw Error('corrupt line '+(n+1));}}
 if(JSON.stringify(rows[0])!==JSON.stringify(identity))throw Error('checkpoint belongs to another identity');
 fs.writeFileSync(out,rows.map(r=>JSON.stringify(r)).join('\n')+'\n');for(const r of rows.slice(1))done.add(r.job);
}else fs.writeFileSync(out,JSON.stringify(identity)+'\n');
const stats=()=>JSON.parse(c.run('JSON.stringify({f:strategistStats.fallbacks,own:strategistStats.ownFallbacks||0,foe:strategistStats.foeFallbacks||0})'));
if(require.main===module)(async()=>{
 const limit=+(process.env.LIMIT||Infinity);let n=0;
 for(const [job,j] of JOBS.entries()){
  if(job%shards!==shard||done.has(job)||n>=limit||!WANT.includes(j.pair.join('-')))continue;n++;
  const seed=parseInt(L.sha256(`GIFTED-113|${j.pair.join('-')}|${j.t}`).slice(0,8),16)>>>0;
  const [pf,ef]=j.pSide===0?j.pair:[j.pair[1],j.pair[0]];
  c.run(`__locs=${JSON.stringify(j.locs)};UID=1;logLines=[];__m12=[];`);
  const s0=stats();
  const rec=await L.playGame(c,{seed,p:'strategist',e:'strategist',pf,ef,mode:'symmetric'});
  const s1=stats();
  if(rec.locs.join()!==j.locs.join())throw Error('locations not applied');
  if(rec.violations.length||rec.legalRefused)throw Error(`STOP: job ${job}: violations ${JSON.stringify(rec.violations)} refused ${rec.legalRefused}`);
  const lanes=rec.final.lanes,score={p:lanes.filter(l=>l.w==='p').length,e:lanes.filter(l=>l.w==='e').length};
  const eng=pf==='eng'?'p':ef==='eng'?'e':null;
  fs.appendFileSync(out,JSON.stringify({job,pair:j.pair.join('-'),t:j.t,pSide:j.pSide,seed,locs:j.locs,fac:rec.fac,
   winner:rec.result===null?null:rec.fac[rec.result],seat:rec.result,score,power:{p:lanes.reduce((a,l)=>a+l.p,0),e:lanes.reduce((a,l)=>a+l.e,0)},
   tiebreak:rec.result!==null&&score.p===score.e,fallbacks:[s1.f-s0.f,s1.own-s0.own,s1.foe-s0.foe],
   eng:eng&&rec.turns.map(t=>t.sides[eng]&&{t:t.t,hand:t.sides[eng].hand,afford:t.sides[eng].afford,played:t.sides[eng].played}),
   lanes:JSON.parse(c.run("JSON.stringify([0,1,2].map(l=>[G.locs[l].id,laneTotal(l,'p'),laneTotal(l,'e'),cardsIn(l,'p').length,cardsIn(l,'e').length,laneWinner(l),locationRuleDisabled(l)]))")),
   final:rec.final.board,destroyed:rec.final.destroyed,m12:JSON.parse(c.run('JSON.stringify(__m12)'))})+'\n');
 }
})().catch(e=>{console.error(e.message);process.exit(1);});
