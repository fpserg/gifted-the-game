const A=require('/home/claude/pr97/scripts/status-assertion-map.cjs');const d=require(process.argv[2]);
let bad=0;for(const o of A.ORACLE){const mine=d.ids[o.id];if(!mine){console.log('MISSING in mine',o.id);bad++;continue;}
 let exp;if(o.kind==='B0')exp=o.steps;else if(o.steps[0]==='*')exp=A.ORACLE.filter(x=>x.kind==='RU'&&x.steps[0]!=='*').flatMap(x=>x.steps).flatMap(s=>[s+'@ru-device+en',s+'@no-language']);else exp=o.steps.flatMap(s=>[s+'@ru-device+en',s+'@no-language']);
 const a=[...mine.steps].sort().join('\n'),b=[...exp].sort().join('\n');console.log((a===b?'SAME ':'DIFF ')+o.id+' '+mine.steps.length);if(a!==b)bad++;}
for(const k of Object.keys(d.ids))if(!A.ORACLE.find(o=>o.id===k)){console.log('EXTRA in mine',k);bad++;}
console.log(bad?'MISMATCH':'oracle == independent derivation (IDs, steps, configs)');
