// Verification of the test build on new seeds. usage: node run.cjs <shard> <shards> <out> <repoRoot> <seedTag>
'use strict';
const fs=require('fs'),path=require('path');
const [shard,shards,out,root,TAG]=[+process.argv[2],+process.argv[3],path.resolve(process.argv[4]),path.resolve(process.argv[5]),process.argv[6]];
const L=require(path.join(root,'scripts/attest-lib.cjs'));
process.chdir(root);
const WANT=(process.env.PAIRS||'eng-ast,eng-kee,ast-kee').split(',');
const PAIRS=[['eng','ast'],['eng','kee'],['ast','kee']];
const FIND='const locs=scenario?scenario.locations.map(id=>LOCS.find(l=>l.id===id)):shuffle([...LOCS]).slice(0,3);';
const REPLACE='const locs=__locs?__locs.map(id=>LOCS.find(l=>l.id===id)):scenario?scenario.locations.map(id=>LOCS.find(l=>l.id===id)):shuffle([...LOCS]).slice(0,3);';
const base=L.buildSource().replace(FIND,()=>REPLACE);
const c=L.makeContext('var __locs=null;\n'+base);
const ids=c.run('LOCS.map(l=>l.id)'),TRIPLES=[];
for(const a of ids)for(const b of ids)for(const d of ids)if(a!==b&&a!==d&&b!==d)TRIPLES.push([a,b,d]);
if(TRIPLES.length!==504)throw Error('expected 504 triples');
const JOBS=[];for(const pair of PAIRS)for(const [t,locs] of TRIPLES.entries())for(const pSide of [0,1])JOBS.push({pair,t,locs,pSide});
const file=f=>L.sha256(fs.readFileSync(f));
const identity={kind:'gifted-67-verify',tag:TAG,game:file('game.js'),lib:file('scripts/attest-lib.cjs'),runner:file(__filename),shard,shards,games:JOBS.length,node:process.version};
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
  const seed=parseInt(L.sha256(`${TAG}|${j.pair.join('-')}|${j.t}`).slice(0,8),16)>>>0;
  const [pf,ef]=j.pSide===0?j.pair:[j.pair[1],j.pair[0]];
  c.run(`__locs=${JSON.stringify(j.locs)};UID=1;logLines=[];`);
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
   final:rec.final.board,destroyed:rec.final.destroyed})+'\n');
 }
})().catch(e=>{console.error(e.message);process.exit(1);});
