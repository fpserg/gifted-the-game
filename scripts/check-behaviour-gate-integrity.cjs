#!/usr/bin/env node
// GIFTED-004E (#48), stage B0: negative controls for the two defects found by the inspection of PR #68 and the
// related bypasses. Fast (no AI series): every case runs the real tools on a temporary copy.
//  A. Novice contract bypasses — the live Novice code changed while the pinned text survives in a comment,
//     a string or a template, a second definition, a runtime override, a rewired registration:
//     check-novice-contract.cjs and the gate (--only=novice) must both fail.
//  B. Baseline integrity — a damaged or substituted baseline file must be refused (exit 2) before anything
//     is computed.
//  C. Partial runs — --only must report DIAGNOSTIC ONLY (exit 3), never a gate pass; parameter overrides refused.
// Usage: node scripts/check-behaviour-gate-integrity.cjs
'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),{spawnSync}=require('child_process');
const REPO=path.join(__dirname,'..'),BASELINE=path.join(REPO,'docs','refactor-baseline','behaviour-baseline.json');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gate-integrity-'));let pass=0,failed=0;
const ok=(c,m)=>{if(c){pass++;console.log('  PASS '+m);}else{failed++;console.log('  FAIL '+m);}};
const node=(script,args)=>spawnSync(process.execPath,[path.join(__dirname,script),...args],{encoding:'utf8',maxBuffer:1<<28,timeout:900000});
const last=p=>((p.stdout||'')+(p.stderr||'')).trim().split('\n').pop().slice(0,150);
const G=fs.readFileSync(path.join(REPO,'game.js'),'utf8'),T=fs.readFileSync(path.join(REPO,'tutorial.js'),'utf8');
const DISPATCH="function aiPlan(o){const s=aiStrategy(o);if(s.legacy)return s.plan(o);return s.plan(aiContext(o));}";
const BROKEN="function aiPlan(o){const s=aiStrategy(o);if(s.legacy)return;return s.plan(aiContext(o));}";
const once=(src,a,b)=>{const n=src.split(a).length-1;if(n!==1)throw Error(`anchor found ${n} times: ${a.slice(0,60)}`);return src.replace(a,b);};
let k=0;const root=(game,tut=T)=>{const d=path.join(tmp,'r'+(k++));fs.mkdirSync(d);fs.writeFileSync(path.join(d,'game.js'),game);fs.writeFileSync(path.join(d,'tutorial.js'),tut);return d;};
try{
 console.log('A. Novice contract: live code, not text');
 const novStart=G.indexOf('function noviceAiPlan(o){'),plan=G.slice(novStart,G.indexOf('\n}\n',novStart)+2);
 const A=[
  ['dispatch disabled, original kept in a block comment (inspection case)',once(G,DISPATCH,BROKEN+'\n/*\n'+DISPATCH+'\n*/')],
  ['dispatch disabled, original kept in a line comment',once(G,DISPATCH,BROKEN+'\n//'+DISPATCH)],
  ['dispatch disabled, original kept in a string',once(G,DISPATCH,BROKEN+'\nconst __decoy="'+DISPATCH+'";')],
  ['dispatch disabled, original kept in a template',once(G,DISPATCH,BROKEN+'\nconst __decoy=`'+DISPATCH+'`;')],
  ['second, later definition of noviceAiPlan (live one changed)',G+'\nfunction noviceAiPlan(o){}\n'],
  ['earlier decoy definition of aiPlan (ambiguous)',once(G,DISPATCH,BROKEN+'\n'+DISPATCH)],
  ['Novice constant changed, original body kept in a comment',once(G,plan,plan.replace('cost*1.3+','cost*1.31+')+'\n/*\n'+plan+'\n*/')],
  ['runtime reassignment of noviceAiPlan',G+'\nnoviceAiPlan=function(o){};\n'],
  ['registration rewired to a wrapper, original line in a comment',once(G,"registerAiStrategy({...AI_BASELINE,name:'Новичок',legacy:true,plan:noviceAiPlan});","registerAiStrategy({...AI_BASELINE,name:'Новичок',legacy:true,plan:o=>{}});\n// registerAiStrategy({...AI_BASELINE,name:'Новичок',legacy:true,plan:noviceAiPlan});")],
  ['registry entry replaced after registration',G+"\nAI_STRATEGIES.novice=Object.freeze({...AI_STRATEGIES.novice,plan:o=>{}});\n"],
  ['legacy choice reducer changed, original line in a comment',once(G,"if(s.legacy)return kind==='lane'?options.reduce((best,l)=>best===null||score(l)>score(best)?l:best,null)","/* if(s.legacy)return kind==='lane'?options.reduce((best,l)=>best===null||score(l)>score(best)?l:best,null) */if(s.legacy)return kind==='lane'?options.reduce((best,l)=>best===null||score(l)>=score(best)?l:best,null)")],
  ['aiStrategy redirected',once(G,"function aiStrategy(o){return AI_STRATEGIES[aiSides[o]];}","function aiStrategy(o){return AI_STRATEGIES[aiSides[o]]||AI_STRATEGIES.novice;}\n// function aiStrategy(o){return AI_STRATEGIES[aiSides[o]];}")],
  ['AI_BASELINE version changed',once(G,"version:'novice-1',baseCommit","version:'novice-2',baseCommit")],
  ['default seat changed',once(G,"const aiSides={p:AI_BASELINE.id,e:AI_BASELINE.id};","const aiSides={p:AI_BASELINE.id,e:'tactician'};")],
 ];
 for(const [name,game] of A){const d=root(game);
  const c=node('check-novice-contract.cjs',[`--root=${d}`]),g=node('behaviour-baseline.cjs',[`--check=${BASELINE}`,`--root=${d}`,'--only=novice']);
  ok(c.status===1&&/FAIL: Novice implementation contract/.test(c.stderr)&&g.status===1&&/DIFFERENT: novice: contract broken/.test(g.stdout),
   `${name} → contract exit ${c.status}, gate exit ${g.status}: ${last(c)}`);}
 {const d=root(G),c=node('check-novice-contract.cjs',[`--root=${d}`]);ok(c.status===0,'unchanged copy → contract PASS');}

 console.log('B. Baseline integrity (refused before computing)');
 const base=JSON.parse(fs.readFileSync(BASELINE,'utf8')),cp=()=>JSON.parse(JSON.stringify(base));
 const recombine=b=>{b.combinedSha256=sha(['novice','rules','tutorial','ui','ai','balance'].map(x=>x+':'+b.components[x].sha256).join('\n'));return b;};
 const B=[
  ['combinedSha256 replaced by zeros (inspection case)',b=>{b.combinedSha256='0'.repeat(64);}],
  ['balance component missing',b=>{delete b.components.balance;}],
  ['extra component',b=>{b.components.extra={sha256:'0'.repeat(64),detail:{}};}],
  ['games parameter changed',b=>{b.params.games=5;}],
  ['seed formula changed',b=>{b.params.aiSeedFormula='other';}],
  ['component hash changed',b=>{b.components.rules.sha256='1'.repeat(64);}],
  ['component hash changed and combined recomputed (consistent forgery)',b=>{b.components.ui.sha256='2'.repeat(64);recombine(b);}],
  ['code.gameSha256 changed',b=>{b.code.gameSha256='3'.repeat(64);}],
  ['bound to another commit',b=>{b.code.baseCommit='7d3891a8cef879a0ba3fb1aa80a69abe92fa9633';}],
  ['ai series missing',b=>{delete b.components.ai.detail['novice-novice-pve'];}],
  ['ai configuration list shortened',b=>{b.components.ai.detail['tactician-novice-pve'].configs.pop();}],
  ['ai series hash changed',b=>{b.components.ai.detail['strategist-strategist-symmetric'].sha256='4'.repeat(64);}],
  ['novice detail changed',b=>{b.components.novice.detail.planBodySha256='5'.repeat(64);}],
  ['rules case count changed',b=>{b.components.rules.detail.cases=300;}],
  ['kind changed',b=>{b.kind='other';}],
  ['extra top-level field',b=>{b.note='x';}],
  // nested fields that the schema and internal hashes do not cover — caught by the whole-file pin
  ['one AI configuration hash replaced (inspection case)',b=>{b.components.ai.detail['novice-novice-pve'].configs[0]='0'.repeat(64);}],
  ['AI configuration hash replaced in a Strategist series',b=>{b.components.ai.detail['strategist-strategist-symmetric'].configs[17]='6'.repeat(64);}],
  ['two AI configuration hashes swapped',b=>{const c=b.components.ai.detail['tactician-novice-pve'].configs;[c[0],c[1]]=[c[1],c[0]];}],
  ['AI configuration, series, ai and combined hashes all changed consistently',b=>{const x=b.components.ai.detail['tactician-tactician-pve'];x.configs[3]='7'.repeat(64);x.sha256='8'.repeat(64);
   b.components.ai.sha256=sha(Object.entries(b.components.ai.detail).map(([k,v])=>k+':'+v.sha256).join('\n'));recombine(b);}],
  ['rules.detail.first changed (inspection case)',b=>{b.components.rules.detail.first='e1|forge|'+'9'.repeat(64);}],
  ['novice detail changed with novice and combined hashes recomputed',b=>{b.components.novice.detail.planBodySha256='a'.repeat(64);b.components.novice.sha256=sha(JSON.stringify(b.components.novice.detail));recombine(b);}],
  ['component timing (seconds) changed',b=>{b.components.balance.seconds+=1;}],
  ['elapsedSeconds changed',b=>{b.elapsedSeconds+=1;}],
  ['scope text changed',b=>{b.scope+=' ';}],
  ['balance detail field added',b=>{b.components.balance.detail.note='x';}],
 ];
 for(const [name,f] of B){const b=cp();f(b);const file=path.join(tmp,'b'+(k++)+'.json');fs.writeFileSync(file,JSON.stringify(b));
  const t=Date.now(),g=node('behaviour-baseline.cjs',[`--check=${file}`,'--only=novice']);
  ok(g.status===2&&/INTEGRITY FAIL/.test(g.stderr)&&Date.now()-t<60000,`${name} → exit ${g.status}: ${last(g)}`);}
 // byte-level changes that keep the same JSON value
 for(const [name,f] of [['reformatted (same JSON value, other whitespace)',t=>JSON.stringify(JSON.parse(t))+'\n'],['trailing newline removed',t=>t.replace(/\n$/,'')],['extra trailing space',t=>t+' ']]){
  const file=path.join(tmp,'b'+(k++)+'.json');fs.writeFileSync(file,f(fs.readFileSync(BASELINE,'utf8')));
  const g=node('behaviour-baseline.cjs',[`--check=${file}`,'--only=novice']);ok(g.status===2&&/INTEGRITY FAIL: baseline file SHA-256/.test(g.stderr),`${name} → exit ${g.status}: ${last(g)}`);}
 // the second layer (schema, parameters, internal hashes, approved base and combined hash) stays effective on its own
 {const BB=require('./behaviour-baseline.cjs');const layer2=B.slice(0,16);let n=0;
  for(const [name,f] of layer2){const x=cp();f(x);const e=BB.validateBaseline(x);if(e.length)n++;else console.log('    layer 2 accepted: '+name);}
  ok(n===layer2.length,`(layers) schema/consistency layer alone refuses ${n}/${layer2.length} of the structural and hash corruptions`);
  ok(BB.validateBaseline(cp()).length===0,'(layers) schema/consistency layer accepts the approved baseline');}
 // the whole-file pin is the layer that catches nested substitutions: the second layer alone would accept them
 {const BB=require('./behaviour-baseline.cjs');const b=cp();b.components.ai.detail['novice-novice-pve'].configs[0]='0'.repeat(64);b.components.rules.detail.first='x';
  ok(BB.validateBaseline(b).length===0,'(layers) schema/consistency layer alone accepts the nested substitution, so the whole-file pin is required and checked first');}
 {const g=node('behaviour-baseline.cjs',[`--check=${BASELINE}`,'--only=novice']);ok(g.status===3,'approved file byte-exact → accepted (diagnostic run, exit '+g.status+')');}
 // rebuilding never overwrites the approved baseline
 {const before=sha(fs.readFileSync(BASELINE));const g=node('behaviour-baseline.cjs',[`--write=${BASELINE}`]);
  ok(g.status===2&&/would overwrite the approved baseline/.test(g.stderr)&&sha(fs.readFileSync(BASELINE))===before,`--write onto the approved baseline → refused, file unchanged (exit ${g.status})`);
  const copyFile=path.join(tmp,'copy-of-approved.json');fs.copyFileSync(BASELINE,copyFile);const g2=node('behaviour-baseline.cjs',[`--write=${copyFile}`]);
  ok(g2.status===2&&/would overwrite the approved baseline/.test(g2.stderr),`--write onto a copy of the approved baseline → refused (exit ${g2.status})`);}
 {const BB=require('./behaviour-baseline.cjs'),src=fs.readFileSync(path.join(__dirname,'behaviour-baseline.cjs'),'utf8');
  ok(BB.APPROVED.fileSha256===sha(fs.readFileSync(BASELINE))&&(src.match(/fileSha256:'[0-9a-f]{64}'/g)||[]).length===1&&!/writeFileSync\([^)]*behaviour-baseline\.cjs/.test(src),
   'pinned file SHA-256 equals the committed approved file; it is a literal in the source and the tool never writes its own source');}
 {const file=path.join(tmp,'notjson.json');fs.writeFileSync(file,'{"kind":');const g=node('behaviour-baseline.cjs',[`--check=${file}`]);ok(g.status===2&&/INTEGRITY FAIL/.test(g.stderr),'not JSON → exit '+g.status);}

 console.log('C. Partial runs are diagnostics, never a gate pass');
 let g=node('behaviour-baseline.cjs',[`--check=${BASELINE}`,'--only=novice']);
 ok(g.status===3&&/DIAGNOSTIC ONLY/.test(g.stdout)&&/NOT a pass of the behaviour gate/.test(g.stdout)&&!/GATE PASS/.test(g.stdout),`--only=novice on intact code → exit ${g.status}: ${last(g)}`);
 g=node('behaviour-baseline.cjs',[`--check=${BASELINE}`,'--only=novice,rules,tutorial,ui']);
 ok(g.status===3&&/DIAGNOSTIC ONLY/.test(g.stdout),`fast components on intact code → exit ${g.status}`);
 g=node('behaviour-baseline.cjs',[`--check=${BASELINE}`,'--games=5','--only=novice']);
 ok(g.status===2&&/fixed by the baseline/.test(g.stderr),`--games override → exit ${g.status}`);
 g=node('behaviour-baseline.cjs',[`--check=${BASELINE}`,'--only=nothing']);ok(g.status===2,`unknown component → exit ${g.status}`);
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
console.log(`\n${pass} PASS, ${failed} FAIL`);process.exit(failed?1:0);
