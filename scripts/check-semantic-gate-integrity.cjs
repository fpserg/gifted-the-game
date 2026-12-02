#!/usr/bin/env node
// UI 2.0 P0 (#89): integrity of the B0-S gate (scripts/behaviour-semantic.cjs), analogous to the B0 integrity check
// (scripts/check-behaviour-gate-integrity.cjs). Fast: no AI series is computed. Read-only for the repository.
//  A. Schema/consistency layer: a damaged or substituted B0-S file is refused (exit 2) before anything is computed.
//  B. Whole-file pin layer, with SIMULATED approved pins (no B0-S is approved yet, APPROVED stays null until the
//     Architect decision): byte changes, nested detail substitutions and consistent recomputation are refused, and
//     only the byte-exact file is accepted.
//  C. Partial runs are DIAGNOSTIC ONLY (exit 3); unknown components, bad files and writes onto existing files refused.
//  D. Projection and journal guards: an unclassified field of G or of a card, a journal line without a message key,
//     two cards with one name — all fail loudly instead of passing silently.
// Usage: node scripts/check-semantic-gate-integrity.cjs [--baseline=docs/ui-2.0/semantic-baseline.json]
'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),{spawnSync}=require('child_process');
const REPO=path.join(__dirname,'..');
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;};
const BASELINE=path.resolve(arg('baseline',path.join(REPO,'docs','ui-2.0','semantic-baseline.json')));
const S=require('./behaviour-semantic.cjs');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'semantic-integrity-'));let pass=0,failed=0;
const ok=(c,m)=>{if(c){pass++;console.log('  PASS '+m);}else{failed++;console.log('  FAIL '+m);}};
const node=(script,args)=>spawnSync(process.execPath,[path.join(__dirname,script),...args],{encoding:'utf8',maxBuffer:1<<28,timeout:900000});
const last=p=>((p.stdout||'')+(p.stderr||'')).trim().split('\n').pop().slice(0,150);
if(!fs.existsSync(BASELINE)){console.error('no B0-S candidate at '+BASELINE);process.exit(2);}
const TEXT=fs.readFileSync(BASELINE,'utf8'),base=JSON.parse(TEXT),cp=()=>JSON.parse(JSON.stringify(base));
const recombine=b=>{b.combinedSha256=S.combined(b.components);return b;};
const PIN={fileSha256:sha(TEXT),combinedSha256:base.combinedSha256,baseCommit:base.code.commit};
let k=0;const file=t=>{const f=path.join(tmp,'b'+(k++)+'.json');fs.writeFileSync(f,t);return f;};
const G=fs.readFileSync(path.join(REPO,'game.js'),'utf8'),T=fs.readFileSync(path.join(REPO,'tutorial.js'),'utf8'),EN=fs.readFileSync(path.join(REPO,'locales','en.js'),'utf8');
const root=(game=G,tut=T)=>{const d=path.join(tmp,'r'+(k++));fs.mkdirSync(path.join(d,'locales'),{recursive:true});fs.writeFileSync(path.join(d,'game.js'),game);fs.writeFileSync(path.join(d,'tutorial.js'),tut);fs.writeFileSync(path.join(d,'locales','en.js'),EN);return d;};
const once=(src,a,b)=>{const n=src.split(a).length-1;if(n!==1)throw Error(`anchor found ${n} times: ${a.slice(0,60)}`);return src.replace(a,b);};
(async()=>{try{
 console.log('A. Schema and consistency (refused before computing)');
 ok(S.validate(cp(),{}).length===0,'the candidate itself is valid');
 const A=[
  ['combinedSha256 replaced by zeros',b=>{b.combinedSha256='0'.repeat(64);}],
  ['component missing (progress)',b=>{delete b.components.progress;}],
  ['extra component',b=>{b.components.extra={sha256:'0'.repeat(64),detail:{}};}],
  ['component hash changed',b=>{b.components['rules-S'].sha256='1'.repeat(64);}],
  ['component hash not hex',b=>{b.components['ui-S'].sha256='z'.repeat(64);}],
  ['kind changed',b=>{b.kind='gifted-behaviour-baseline';}],
  ['issue changed',b=>{b.issue='#53';}],
  ['extra top-level field',b=>{b.note='x';}],
  ['top-level field code removed',b=>{delete b.code;}],
  ['unknown field in a component',b=>{b.components['tutorial-S'].approved=true;}],
  ['novice not equal to approved B0',b=>{b.components.novice.detail.equalToB0=false;}],
  ['ai not equal to approved B0',b=>{b.components.ai.detail.equalToB0=false;}],
  ['balance bridge detail removed',b=>{delete b.components.balance.detail;}],
  ['rules-S case count changed',b=>{b.components['rules-S'].detail.cases=300;}],
  ['tutorial-S step count changed',b=>{b.components['tutorial-S'].detail.steps=55;}],
  ['rules-S journal lines without key',b=>{b.components['rules-S'].detail.untrackedEvents=1;}],
  ['components out of the declared set (renamed)',b=>{b.components['rulesS']=b.components['rules-S'];delete b.components['rules-S'];}],
  ['array instead of object',b=>{Object.keys(b).forEach(x=>delete b[x]);}],
  ['code.commit removed',b=>{delete b.code.commit;}],
  ['code.gameSha256 not hex',b=>{b.code.gameSha256='g'.repeat(64);}],
  ['extra field in code',b=>{b.code.branch='main';}],
  ['combinedSha256 missing',b=>{delete b.combinedSha256;}],
  ['component hash in upper case',b=>{b.components['ui-S'].sha256=b.components['ui-S'].sha256.toUpperCase();}],
  ['balance not equal to approved B0',b=>{b.components.balance.detail.equalToB0=false;}],
 ];
 for(const [name,f] of A){const b=cp();f(b);const e=S.validate(b,{});
  const g=node('behaviour-semantic.cjs',[`--check=${file(JSON.stringify(b))}`,'--only=novice']);
  ok(e.length>0&&g.status===2&&/INTEGRITY FAIL/.test(g.stderr),`${name} → layer refuses (${e[0]||'—'}); CLI exit ${g.status}`);}
 {const g=node('behaviour-semantic.cjs',[`--check=${file('{"kind":')}`]);ok(g.status===2&&/not JSON/.test(g.stderr),'not JSON → exit '+g.status);}

 console.log('B. Whole-file pin (simulated approved pins: file SHA, combined, commit)');
 ok(S.integrity(TEXT,PIN).errors.length===0,'byte-exact file accepted under the simulated pins');
 const nested=[
  ['rules-S detail value changed',b=>{b.components['rules-S'].detail.untrackedEvents=0;b.components['rules-S'].detail.cases=324;b.components['rules-S'].seconds=(b.components['rules-S'].seconds||0)+1;}],
  ['progress detail value list changed',b=>{b.components.progress.detail.values[0]='x';}],
  ['rules-S data hash in detail changed',b=>{b.components['rules-S'].detail.dataSha256='9'.repeat(64);}],
  ['ui-S detail changed',b=>{b.components['ui-S'].detail={...b.components['ui-S'].detail,note:'x'};}],
  ['novice detail b0 hash changed',b=>{b.components.novice.detail.b0='0'.repeat(64);}],
  ['code.gameSha256 changed',b=>{b.code.gameSha256='3'.repeat(64);}],
  ['component hash changed and combined recomputed (consistent forgery)',b=>{b.components['ui-S'].sha256='2'.repeat(64);recombine(b);}],
  ['two component hashes swapped and combined recomputed',b=>{const c=b.components;[c['rules-S'].sha256,c['tutorial-S'].sha256]=[c['tutorial-S'].sha256,c['rules-S'].sha256];recombine(b);}],
 ];
 for(const [name,f] of nested){const b=cp();f(b);const t=JSON.stringify(b,null,1)+'\n';
  ok(S.integrity(t,PIN).errors.length>0,`${name} → refused by the pin (${S.integrity(t,PIN).errors[0]||'ACCEPTED'})`);}
 {const b=cp();b.components['rules-S'].detail.dataSha256='9'.repeat(64);b.components['tutorial-S'].detail.probes=3;
  ok(S.validate(b,{}).length===0,'(layers) schema layer alone accepts a nested detail substitution, so the file pin is required and checked first');}
 {const b=cp();b.code.commit='7d3891a8cef879a0ba3fb1aa80a69abe92fa9633';ok(S.validate(b,{baseCommit:PIN.baseCommit}).length>0,'(layers) bound to another commit → refused by the commit pin');}
 {const b=cp();b.components['ui-S'].sha256='2'.repeat(64);recombine(b);ok(S.validate(b,{combinedSha256:PIN.combinedSha256}).length>0,'(layers) consistent forgery → refused by the combined pin alone');}
 for(const [name,f] of [['reformatted (same JSON value)',t=>JSON.stringify(JSON.parse(t))+'\n'],['trailing newline removed',t=>t.replace(/\n$/,'')],['extra trailing space',t=>t+' '],['CRLF line ends',t=>t.replace(/\n/g,'\r\n')]])
  ok(S.integrity(f(TEXT),PIN).errors.length>0,`${name} → refused by the pin`);
 {const src=fs.readFileSync(path.join(__dirname,'behaviour-semantic.cjs'),'utf8');
  ok(/const APPROVED=\{fileSha256:null,combinedSha256:null,baseCommit:null\};/.test(src)&&S.APPROVED.fileSha256===null,'no B0-S is approved in this package: APPROVED pins are null (set only after the Architect decision)');
  ok(!/writeFileSync\([^)]*behaviour-semantic\.cjs/.test(src)&&!/writeFileSync\([^)]*__filename/.test(src),'the tool never writes its own source');}

 console.log('C. Partial runs, writes, usage');
 let g=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,'--only=novice']);
 ok(g.status===3&&/DIAGNOSTIC ONLY/.test(g.stdout)&&!/GATE PASS/.test(g.stdout),`--only=novice on intact code → exit ${g.status}: ${last(g)}`);
 g=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,'--only=novice,rules-S,tutorial-S,ui-S,progress']);
 ok(g.status===3&&/DIAGNOSTIC ONLY/.test(g.stdout),`fast components on intact code → exit ${g.status}`);
 g=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,'--only=nothing']);ok(g.status===2&&/unknown component/.test(g.stderr),`unknown component → exit ${g.status}`);
 g=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,'--only=novice,rules']);ok(g.status===2,`B0 component name instead of B0-S → exit ${g.status}`);
 {const before=sha(fs.readFileSync(BASELINE));g=node('behaviour-semantic.cjs',[`--write=${BASELINE}`]);
  ok(g.status===2&&/refusing/.test(g.stderr)&&sha(fs.readFileSync(BASELINE))===before,`--write onto the candidate → refused, file unchanged (exit ${g.status})`);
  const c=file(TEXT);g=node('behaviour-semantic.cjs',[`--write=${c}`]);ok(g.status===2&&/refusing/.test(g.stderr)&&fs.readFileSync(c,'utf8')===TEXT,`--write onto a copy → refused (exit ${g.status})`);
  const o=path.join(tmp,'other.json');fs.writeFileSync(o,'{}');g=node('behaviour-semantic.cjs',[`--write=${o}`]);ok(g.status===2&&fs.readFileSync(o,'utf8')==='{}',`--write onto any existing file → refused (exit ${g.status})`);}
 g=node('behaviour-semantic.cjs',[]);ok(g.status===2&&/usage/.test(g.stderr),'no mode → usage, exit '+g.status);
 g=node('behaviour-semantic.cjs',[`--check=${path.join(tmp,'missing.json')}`]);ok(g.status!==0&&g.status!==3,'missing file → error exit '+g.status);

 console.log('D. Projection, journal and naming guards');
 const D=[
  ['unclassified field of G (added in newGame)',once(G,"function startTurn(){","function startTurn(){G.extraField=1;"),/unclassified field/],
  ['unclassified field of a card',once(G,"c.revealed=true;c.pending=false;c.revAt=now();","c.revealed=true;c.pending=false;c.revAt=now();c.glow=1;"),/unclassified card field/],
  ['two cards with one name (journal parameters ambiguous)',once(G,"{id:'k1',f:'kee',name:'Карманник',","{id:'k1',f:'kee',name:'Шпион',"),/name|ambiguous|unique/i],
 ];
 for(const [name,game,re] of D){const d=root(game);let msg='';try{await S.rulesComponent(d);}catch(e){msg=String(e&&e.message||e);}
  const gg=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,`--root=${d}`,'--only=rules-S']);
  ok(re.test(msg)&&gg.status===2,`${name} → throws (${msg.slice(0,70)}); CLI exit ${gg.status}`);}
 {const d=root(once(G,"c.revealed=true;c.pending=false;c.revAt=now();","c.revealed=true;c.pending=false;c.revAt=now();say('raw line '+c.uid);"));
  const r=await S.rulesComponent(d);const n=r.S.detail.untrackedEvents;
  ok(n>0,`journal line with no message key → counted (${n}); a candidate with it is refused by the schema layer`);}
 {const d=root(),r=await S.rulesComponent(d);ok(r.S.sha256===base.components['rules-S'].sha256&&r.S.detail.untrackedEvents===0,'unchanged copy in another directory → rules-S identical, 0 lines without key');}
 {const d=root(once(G,"onPlay:c=>buff(c,1)","onPlay:c=>buff(c,2)"));const r=await S.rulesComponent(d);ok(r.S.sha256!==base.components['rules-S'].sha256,'(sanity) a rule change changes rules-S');}
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
console.log(`\n${pass} PASS, ${failed} FAIL`);process.exit(failed?1:0);
})().catch(e=>{console.error(e);fs.rmSync(tmp,{recursive:true,force:true});process.exit(2);});
