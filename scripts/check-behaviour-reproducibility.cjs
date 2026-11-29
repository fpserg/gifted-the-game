#!/usr/bin/env node
// GIFTED-004E (#48), stage B0: reproducibility of the behaviour gate across checkouts.
// Two git worktrees of the same commit at different absolute paths (different lengths and depth), run with
// different working directories, time zones, locales and environment, compute all six components with small
// fixed parameters; every component hash and detail (timings excluded) must be identical, and identical to the
// same computation in this checkout. A dependency on paths, time, locale or other non-game metadata shows up
// as a difference. The full-size check of the same property is the positive control of
// check-behaviour-controls.cjs (unchanged copy in a temporary directory: GATE PASS on all six components).
// Usage: node scripts/check-behaviour-reproducibility.cjs [--games=1] [--balance=200]
'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),{spawnSync,execFileSync}=require('child_process');
const REPO=path.join(__dirname,'..');
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;};
const P={games:+arg('games','1'),balance:+arg('balance','200')};
const git=(...a)=>execFileSync('git',a,{cwd:REPO,encoding:'utf8',stdio:['ignore','pipe','pipe']});
const dirty=git('status','--porcelain','--','game.js','tutorial.js','scripts').trim();
if(dirty){console.error('FAIL: uncommitted changes in game.js, tutorial.js or scripts/ — the worktrees would not test them:\n'+dirty);process.exit(1);}
const head=git('rev-parse','HEAD').trim();
const base=fs.mkdtempSync(path.join(os.tmpdir(),'repro-'));
const sites=[
 {name:'A',dir:path.join(base,'a'),cwd:'/',env:{TZ:'UTC',LANG:'C',LC_ALL:'C'}},
 {name:'B',dir:path.join(base,'a much longer directory name','nested','deeper','checkout-b'),cwd:os.tmpdir(),env:{TZ:'Pacific/Kiritimati',LANG:'ru_RU.UTF-8',LC_ALL:'ru_RU.UTF-8',GIFTED_NOISE:'x'.repeat(100)}},
];
const SCRIPT=`const B=require(process.argv[1]);B.compute(${JSON.stringify(P)}).then(r=>{for(const k of Object.keys(r)){delete r[k].seconds;}process.stdout.write(JSON.stringify(r));}).catch(e=>{console.error(e);process.exit(1);});`;
const runAt=(site,scriptPath)=>{const t=Date.now(),p=spawnSync(process.execPath,['-e',SCRIPT,scriptPath],{cwd:site.cwd,encoding:'utf8',maxBuffer:1<<28,timeout:1800000,env:{PATH:process.env.PATH,HOME:process.env.HOME,...site.env}});
 if(p.status!==0)throw Error(`site ${site.name}: exit ${p.status}: ${(p.stderr||'').trim().split('\n').pop()}`);return {r:JSON.parse(p.stdout),s:Math.round((Date.now()-t)/1000)};};
let failed=0;const ok=(c,m)=>{console.log(`  ${c?'PASS':'FAIL'} ${m}`);if(!c)failed++;};
try{
 for(const s of sites){fs.mkdirSync(path.dirname(s.dir),{recursive:true});git('worktree','add','--detach',s.dir,head);}
 console.log(`commit ${head}; parameters games=${P.games} balance=${P.balance}`);
 const res={};
 for(const s of sites){const x=runAt(s,path.join(s.dir,'scripts','behaviour-baseline.cjs'));res[s.name]=x.r;console.log(`  site ${s.name}: ${s.dir} (cwd ${s.cwd}, TZ ${s.env.TZ}, ${x.s} s)`);}
 const here=runAt({name:'here',cwd:REPO,env:{TZ:process.env.TZ||'',LANG:process.env.LANG||''}},path.join(__dirname,'behaviour-baseline.cjs'));res.here=here.r;
 const comps=Object.keys(res.A);
 ok(comps.join()==='novice,rules,tutorial,ui,ai,balance','all six components computed: '+comps.join(', '));
 for(const k of comps){const a=JSON.stringify(res.A[k]),b=JSON.stringify(res.B[k]),h=JSON.stringify(res.here[k]);
  ok(a===b&&a===h,`${k}: identical in both worktrees and here (${res.A[k].sha256.slice(0,16)})`);}
 // the hashed payloads carry no path of either site
 const all=JSON.stringify(res);ok(![base,REPO,...sites.map(s=>s.dir)].some(p=>all.includes(p)),'no checkout path appears in any component result or detail');
}finally{
 for(const s of sites){try{git('worktree','remove','--force',s.dir);}catch{}}
 fs.rmSync(base,{recursive:true,force:true});
}
console.log(failed?`FAIL: ${failed} check(s)`:'PASS: behaviour components reproducible across checkouts, working directories, time zones and locales');
process.exit(failed?1:0);
