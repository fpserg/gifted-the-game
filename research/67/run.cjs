// #67 Engineer review (PO 01.01.2027): same 2016 Engineer games as #113 stage A, with Engineer card records. Based on the #113 runner.
// #113 stage A: post-Astro baseline. Research tooling only (not an attestation); game code is not changed.
// Usage: node research/113/run.cjs <shard> <shards> <out.ndjson>
// 3 interfaction pairs x 504 ordered location triples x 2 seat assignments = 3024 games, Strategist vs Strategist,
// symmetric mode (scripts/attest-lib.cjs). Seed = sha256("GIFTED-113|pair|triple"), shared by both seats (block).
// One JSON line per game, appended; line 1 is the identity. A rerun resumes and refuses another identity.
'use strict';
const fs=require('fs'),path=require('path'),L=require('../../scripts/attest-lib.cjs');
const root=path.resolve(__dirname,'../..'),[shard,shards,out]=[+process.argv[2],+process.argv[3],path.resolve(process.argv[4])];
process.chdir(root);
const PAIRS=[['eng','ast'],['eng','kee'],['ast','kee']];
const FIND='const locs=scenario?scenario.locations.map(id=>LOCS.find(l=>l.id===id)):shuffle([...LOCS]).slice(0,3);';
const REPLACE='const locs=__locs?__locs.map(id=>LOCS.find(l=>l.id===id)):scenario?scenario.locations.map(id=>LOCS.find(l=>l.id===id)):shuffle([...LOCS]).slice(0,3);';
const base=L.buildSource();
if(base.split(FIND).length!==2)throw Error('location selection line not found exactly once');
const c=L.makeContext('var __locs=null;\n'+base.replace(FIND,REPLACE));
const ids=c.run('LOCS.map(l=>l.id)'),TRIPLES=[];
for(const a of ids)for(const b of ids)for(const d of ids)if(a!==b&&a!==d&&b!==d)TRIPLES.push([a,b,d]);
if(TRIPLES.length!==504)throw Error('expected 504 triples');
const JOBS=[];for(const pair of PAIRS)for(const [t,locs] of TRIPLES.entries())for(const pSide of [0,1])JOBS.push({pair,t,locs,pSide});
const file=f=>L.sha256(fs.readFileSync(f));
const identity={kind:'gifted-67-engineer',game:file('game.js'),tutorial:file('tutorial.js'),lib:file('scripts/attest-lib.cjs'),runner:file(__filename),
 patches:[...L.PATCHES,{find:FIND,replace:REPLACE}],shard,shards,games:JOBS.length,node:process.version};
const done=new Set();
// Only jobs of the two Engineer pairs (0..2015); seeds and layouts are identical to #113.
JOBS.length=2016;
if(fs.existsSync(out)){
 const lines=fs.readFileSync(out,'utf8').split('\n').filter(Boolean),rows=[];
 for(const [n,l] of lines.entries()){try{rows.push(JSON.parse(l));}catch(e){if(n!==lines.length-1)throw Error('corrupt line '+(n+1));}}
 if(JSON.stringify(rows[0])!==JSON.stringify(identity))throw Error('checkpoint belongs to another identity');
 fs.writeFileSync(out,rows.map(r=>JSON.stringify(r)).join('\n')+'\n');for(const r of rows.slice(1))done.add(r.job);
}else fs.writeFileSync(out,JSON.stringify(identity)+'\n');
const stats=()=>JSON.parse(c.run('JSON.stringify({f:strategistStats.fallbacks,own:strategistStats.ownFallbacks||0,foe:strategistStats.foeFallbacks||0})'));
(async()=>{
 const limit=+(process.env.LIMIT||Infinity);let n=0;
 for(const [job,j] of JOBS.entries()){
  if(job%shards!==shard||done.has(job)||n>=limit)continue;n++;
  const seed=parseInt(L.sha256(`GIFTED-113|${j.pair.join('-')}|${j.t}`).slice(0,8),16)>>>0;
  const [pf,ef]=j.pSide===0?j.pair:[j.pair[1],j.pair[0]];
  c.run(`__locs=${JSON.stringify(j.locs)};UID=1;logLines=[];`);
  const s0=stats();
  const rec=await L.playGame(c,{seed,p:'strategist',e:'strategist',pf,ef,mode:'symmetric'});
  const s1=stats();
  if(rec.locs.join()!==j.locs.join())throw Error('locations not applied');
  if(rec.violations.length||rec.legalRefused)throw Error(`STOP: job ${job}: violations ${JSON.stringify(rec.violations)} refused ${rec.legalRefused}`);
  const lanes=rec.final.lanes,score={p:lanes.filter(l=>l.w==='p').length,e:lanes.filter(l=>l.w==='e').length};
  const eng=pf==='eng'?'p':'e';
  fs.appendFileSync(out,JSON.stringify({job,pair:j.pair.join('-'),t:j.t,pSide:j.pSide,seed,locs:j.locs,fac:rec.fac,
   winner:rec.result===null?null:rec.fac[rec.result],seat:rec.result,score,power:{p:lanes.reduce((a,l)=>a+l.p,0),e:lanes.reduce((a,l)=>a+l.e,0)},
   tiebreak:rec.result!==null&&score.p===score.e,fallbacks:[s1.f-s0.f,s1.own-s0.own,s1.foe-s0.foe],
   eng:rec.turns.map(t=>t.sides[eng]&&{t:t.t,hand:t.sides[eng].hand,afford:t.sides[eng].afford,played:t.sides[eng].played}),
   final:rec.final.board[eng]})+'\n');
 }
})().catch(e=>{console.error(e.message);process.exit(1);});
