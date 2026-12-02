#!/usr/bin/env node
// UI 2.0 P0 (#89): reproducibility of B0-S, UI-C level 1 and the ledger. Two copies of the code in two different
// directories, run under different time zones, locales and process languages; every result must be identical:
//  - B0-S fast components (novice, rules-S, tutorial-S, ui-S, progress) — the same hashes in both and equal to the
//    candidate (the ai/balance bridge is the B0 tool itself; its reproducibility is check-behaviour-reproducibility);
//  - the dual run (B0 v1 hashes reproduced, B0-S dual = port) in both copies;
//  - UI-C level 1: the same per-item PASS/FAIL counts;
//  - the ledger rebuilt from UI_HIST: byte-identical to the committed docs/ui-2.0/assertion-ledger.json.
// Usage: node scripts/check-semantic-reproducibility.cjs [--baseline=docs/ui-2.0/semantic-baseline.json]
'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),{spawnSync}=require('child_process');
const REPO=path.join(__dirname,'..');
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;};
const BASELINE=path.resolve(arg('baseline',path.join(REPO,'docs','ui-2.0','semantic-baseline.json')));
const ENVS=[{TZ:'UTC',LANG:'C.UTF-8',LC_ALL:'C.UTF-8'},{TZ:'Asia/Vladivostok',LANG:'ru_RU.UTF-8',LC_ALL:'ru_RU.UTF-8'}];
let pass=0,failed=0;const ok=(c,m)=>{c?pass++:failed++;console.log(`  ${c?'PASS':'FAIL'} ${m}`);};
const dirs=[fs.mkdtempSync(path.join(os.tmpdir(),'semantic-repro-a-')),fs.mkdtempSync(path.join(os.tmpdir(),'semantic-repro-b-'))];
for(const d of dirs){fs.mkdirSync(path.join(d,'nested','locales'),{recursive:true});}
const roots=[dirs[0],path.join(dirs[1],'nested')];
for(const r of roots){fs.mkdirSync(path.join(r,'locales'),{recursive:true});for(const f of ['game.js','tutorial.js','locales/en.js'])fs.copyFileSync(path.join(REPO,f),path.join(r,f));}
const run=(i,script,args)=>spawnSync(process.execPath,[path.join(__dirname,script),...args],{encoding:'utf8',maxBuffer:1<<27,timeout:900000,cwd:i===0?os.tmpdir():REPO,env:{...process.env,...ENVS[i]}});
try{
 const S=[0,1].map(i=>run(i,'behaviour-semantic.cjs',[`--check=${BASELINE}`,`--root=${roots[i]}`,'--only=novice,rules-S,tutorial-S,ui-S,progress']));
 const hashes=S.map(r=>(r.stdout.match(/^[\w-]+: identical [0-9a-f]{16}$/gm)||[]).join('\n'));
 ok(S.every(r=>r.status===3)&&hashes[0]===hashes[1]&&hashes[0].split('\n').length===5,`B0-S fast components identical in both copies and equal to the candidate (exit ${S.map(r=>r.status)}):\n      ${hashes[0].replace(/\n/g,'\n      ')}`);
 const D=[0,1].map(i=>run(i,'behaviour-semantic.cjs',['--dual',`--root=${roots[i]}`]));
 const tbl=D.map(r=>(r.stdout.match(/^\| (rules|tutorial|ui) \|.*$/gm)||[]).join('\n'));
 ok(D.every(r=>r.status===0)&&tbl[0]===tbl[1]&&tbl[0].length>0,`dual run PASS in both copies, identical tables (exit ${D.map(r=>r.status)})`);
 const U=[0,1].map(i=>run(i,'check-ui-contract.cjs',[roots[i],'--json']));
 const by=U.map(r=>{try{return JSON.stringify(JSON.parse(r.stdout.slice(0,r.stdout.lastIndexOf('}')+1)).by);}catch{return null;}});
 ok(U.every(r=>r.status===0)&&by[0]&&by[0]===by[1],`UI-C level 1 PASS in both copies with identical per-item results (exit ${U.map(r=>r.status)})`);
 const L=[0,1].map(i=>{const r=spawnSync(process.execPath,['-e',`process.stdout.write(JSON.stringify(require(${JSON.stringify(path.join(__dirname,'build-ui-ledger.cjs'))}).build(),null,1)+'\\n')`],{encoding:'utf8',maxBuffer:1<<27,cwd:i===0?os.tmpdir():REPO,env:{...process.env,...ENVS[i]}});return r.stdout;});
 ok(L[0]===L[1]&&L[0]===fs.readFileSync(path.join(REPO,'docs','ui-2.0','assertion-ledger.json'),'utf8'),'ledger rebuilt from UI_HIST under both environments is byte-identical to the committed ledger');
}finally{for(const d of dirs)fs.rmSync(d,{recursive:true,force:true});}
console.log(`\n${pass} PASS, ${failed} FAIL`);process.exit(failed?1:0);
