#!/usr/bin/env node
// UI 2.0 P0 (#89), P1 (#91): integrity of the B0-S gate (scripts/behaviour-semantic.cjs), analogous to the B0 integrity check
// (scripts/check-behaviour-gate-integrity.cjs). Fast: no AI series is computed. Read-only for the repository.
//  A. Schema/consistency layer: a damaged or substituted B0-S file is refused (exit 2) before anything is computed.
//  B. Approved mode on an ISOLATED FIXTURE (a synthetic B0-S file with artificial hashes and base commit; the real
//     candidate is never pinned): byte changes, nested substitutions, consistent recomputation, a substituted file
//     and forged pins are refused; incomplete pins are refused; only the byte-exact fixture is accepted.
//  B1. The committed APPROVED pins (P1 #91): they equal the SHA-256 of the exact bytes of the approved file, its
//     combined SHA-256 and its provenance commit; the approved file is accepted, consistent forgeries of the real file
//     (a component replaced and combined recomputed, also with forged pins) are refused — in-process and by the CLI.
//  B2. Verdict of --check: with empty pins (CANDIDATE mode) a full match is CANDIDATE MATCH — DIAGNOSTIC ONLY,
//     exit 3, never GATE PASS; differences exit 1; GATE PASS (exit 0) only in approved mode (fixture and real pins).
//  C. Partial runs are DIAGNOSTIC ONLY (exit 3); unknown, repeated or empty component lists (NIT-A, #91), bad files and
//     writes onto existing files are refused (exit 2).
//  D. Projection and journal guards: an unclassified field of G or of a card, a journal line without a message key,
//     two cards with one name — all fail loudly instead of passing silently.
//  E. (--full-cli, about 20 min) the standard CLI on the committed tool and the approved file: the full --check
//     computes all 7 components and must end with exit 0, mode APPROVED, GATE PASS 7/7.
// Usage: node scripts/check-semantic-gate-integrity.cjs [--baseline=docs/ui-2.0/semantic-baseline.json] [--full-cli]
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
// Isolated test FIXTURE for the approved mode: a synthetic B0-S file with artificial component hashes and an
// artificial base commit, so no test ever pins (approves) the real candidate. Its pins exist only in this test.
const FIX=(()=>{const b=JSON.parse(TEXT);for(const k of S.ORDER){b.components[k].sha256=sha('fixture:'+k);if(b.components[k].detail&&'b0' in b.components[k].detail)b.components[k].detail.b0=sha('fixture:'+k);}
 b.code.commit='f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1';recombine(b);return JSON.stringify(b,null,1)+'\n';})();
const fix=()=>JSON.parse(FIX);
const PIN={fileSha256:sha(FIX),combinedSha256:JSON.parse(FIX).combinedSha256,baseCommit:'f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1'};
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
 {const g=node('behaviour-semantic.cjs',[`--check=${file('{"kind":')}`]);ok(g.status===2&&/not the approved B0-S file/.test(g.stderr)&&S.integrity('{"kind":',{fileSha256:null,combinedSha256:null,baseCommit:null}).errors[0]==='not JSON','not JSON → CLI exit '+g.status+' (file pin first); schema layer alone: not JSON');}

 console.log('B. Approved mode on an isolated fixture (pins of a synthetic file, never of the real candidate)');
 ok(FIX!==TEXT&&PIN.fileSha256!==sha(TEXT)&&PIN.combinedSha256!==base.combinedSha256,'the fixture is not the real candidate (other file, other combined, other commit)');
 ok(S.validate(fix(),{}).length===0,'the fixture is schema-valid');
 ok(S.integrity(FIX,PIN).errors.length===0,'byte-exact fixture accepted under its pins (approved mode)');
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
 for(const [name,f] of nested){const b=fix();f(b);const t=JSON.stringify(b,null,1)+'\n';
  ok(S.integrity(t,PIN).errors.length>0,`${name} → refused by the pin (${S.integrity(t,PIN).errors[0]||'ACCEPTED'})`);}
 {const b=fix();b.components['rules-S'].detail.dataSha256='9'.repeat(64);b.components['tutorial-S'].detail.probes=3;
  ok(S.validate(b,{}).length===0,'(layers) schema layer alone accepts a nested detail substitution, so the file pin is required and checked first');}
 {const b=fix();b.code.commit='7d3891a8cef879a0ba3fb1aa80a69abe92fa9633';ok(S.validate(b,{baseCommit:PIN.baseCommit}).length>0,'(layers) bound to another commit → refused by the commit pin');}
 {const b=fix();b.components['ui-S'].sha256='2'.repeat(64);recombine(b);ok(S.validate(b,{combinedSha256:PIN.combinedSha256}).length>0,'(layers) consistent forgery → refused by the combined pin alone');}
 for(const [name,f] of [['reformatted (same JSON value)',t=>JSON.stringify(JSON.parse(t))+'\n'],['trailing newline removed',t=>t.replace(/\n$/,'')],['extra trailing space',t=>t+' '],['CRLF line ends',t=>t.replace(/\n/g,'\r\n')]])
  ok(S.integrity(f(FIX),PIN).errors.length>0,`${name} → refused by the pin`);
 ok(S.integrity(TEXT,PIN).errors.length>0,'another self-consistent file (the real candidate) under the fixture pins → refused by the file pin');
 {const b=fix();b.components['ui-S'].sha256='a'.repeat(64);recombine(b);const t=JSON.stringify(b,null,1)+'\n';
  const e=S.integrity(t,PIN).errors;ok(e.length>0,'inspection case: ui-S replaced by a×64 and combined recomputed → refused ('+(e[0]||'ACCEPTED')+')');
  const e2=S.integrity(t,{...PIN,fileSha256:sha(t)}).errors;ok(e2.length>0,'same forgery with the file pin forged too → refused by the combined pin ('+(e2[0]||'ACCEPTED')+')');
  const b2=JSON.parse(t);b2.code.commit=PIN.baseCommit;const t2=JSON.stringify(b2,null,1)+'\n';
  ok(S.integrity(t2,{fileSha256:sha(t2),combinedSha256:b2.combinedSha256,baseCommit:'0'.repeat(40)}).errors.length>0,'file and combined pins forged, provenance pin intact → refused by the base commit pin');}
 for(const [name,a] of [['only fileSha256 set',{fileSha256:PIN.fileSha256,combinedSha256:null,baseCommit:null}],['only combined and commit set',{fileSha256:null,combinedSha256:PIN.combinedSha256,baseCommit:PIN.baseCommit}]])
  ok(S.approvedMode(a)==='incomplete'&&S.integrity(FIX,a).errors.some(x=>/incomplete approval pins/.test(x)),`incomplete pins (${name}) → refused`);
 console.log('B1. Committed APPROVED pins (P1 #91)');
 const REAL={fileSha256:sha(TEXT),combinedSha256:base.combinedSha256,baseCommit:base.code.commit};
 ok(S.approvedMode()==='approved'&&S.integrity(TEXT).mode==='approved'&&S.integrity(TEXT).errors.length===0,'the tool as committed is in APPROVED mode and accepts the approved file');
 ok(S.APPROVED.fileSha256===REAL.fileSha256,`file pin = SHA-256 of the exact bytes of ${path.relative(REPO,BASELINE)} (${REAL.fileSha256.slice(0,16)})`);
 ok(S.APPROVED.combinedSha256===REAL.combinedSha256&&REAL.combinedSha256===S.combined(base.components)&&REAL.combinedSha256==='2713f7cb5e1fd53b1864449284f8c5f5d134132079e93b96c6033bffe752f778','combined pin = the file\'s recomputed combined = the independently reproduced 2713f7cb…');
 ok(S.APPROVED.baseCommit===REAL.baseCommit&&REAL.baseCommit==='1a5e883321465521cca3c506d35a21b496c5714b','provenance pin = 1a5e883 = code.commit of the file');
 {const b=cp();b.components['ui-S'].sha256='a'.repeat(64);recombine(b);const t=JSON.stringify(b,null,1)+'\n';
  ok(S.integrity(t).errors.some(x=>/not the approved B0-S file/.test(x)),'real file: ui-S replaced by a×64, combined recomputed → refused by the committed file pin');
  ok(S.integrity(t,{...S.APPROVED,fileSha256:sha(t)}).errors.some(x=>/combined/.test(x)),'same forgery with the file pin forged → refused by the committed combined pin');
  const b2=JSON.parse(t);b2.code.commit='0'.repeat(40);const t2=JSON.stringify(b2,null,1)+'\n';
  ok(S.integrity(t2,{...S.APPROVED,fileSha256:sha(t2),combinedSha256:b2.combinedSha256}).errors.some(x=>/commit/.test(x)),'forgery with file and combined pins forged, other provenance → refused by the committed commit pin');
  const g=node('behaviour-semantic.cjs',[`--check=${file(t)}`,'--only=novice']);
  ok(g.status===2&&/INTEGRITY FAIL: baseline file SHA-256 is not the approved B0-S file/.test(g.stderr),`CLI on the forged file → exit ${g.status} before computing`);}
 for(const [name,f] of [['reformatted',t=>JSON.stringify(JSON.parse(t))+'\n'],['one trailing space',t=>t+' '],['CRLF',t=>t.replace(/\n/g,'\r\n')]])
  ok(S.integrity(f(TEXT)).errors.length>0,`real file ${name} → refused by the committed file pin`);
 ok(S.integrity(TEXT,{fileSha256:null,combinedSha256:null,baseCommit:null}).mode==='candidate','with empty pins the same file is only a candidate (CANDIDATE mode)');

 console.log('B2. Verdict of --check: a candidate match is never a gate pass');
 {const ref=JSON.parse(TEXT),same=JSON.parse(JSON.stringify(ref.components)),all=S.ORDER;
  const E0={fileSha256:null,combinedSha256:null,baseCommit:null};
  let v=S.verdict({only:all,computed:same,ref,approved:E0});ok(v.code===3&&/CANDIDATE MATCH — DIAGNOSTIC ONLY/.test(v.line)&&!/GATE PASS/.test(v.line),'empty APPROVED, all 7 identical → exit 3, CANDIDATE MATCH, no GATE PASS');
  const other={...same,'ui-S':{...same['ui-S'],sha256:'b'.repeat(64)}};
  v=S.verdict({only:all,computed:other,ref,approved:E0});ok(v.code===1&&/DIFFERENT: ui-S/.test(v.line),'empty APPROVED, one component differs → exit 1');
  v=S.verdict({only:['novice'],computed:{novice:same.novice},ref,approved:E0});ok(v.code===3&&/DIAGNOSTIC ONLY/.test(v.line),'partial run → exit 3');
  const fr=fix(),fsame=JSON.parse(JSON.stringify(fr.components));
  v=S.verdict({only:all,computed:fsame,ref:fr,approved:PIN});ok(v.code===0&&/GATE PASS/.test(v.line),'fixture approved mode, all identical, combined = pin → exit 0 GATE PASS');
  v=S.verdict({only:all,computed:fsame,ref:fr,approved:{...PIN,combinedSha256:'c'.repeat(64)}});ok(v.code===1,'approved mode, components equal to the file but combined ≠ approved pin → exit 1');
  v=S.verdict({only:all,computed:fsame,ref:fr,approved:{...PIN,baseCommit:null}});ok(v.code===2,'incomplete pins at verdict → exit 2');
  v=S.verdict({only:all,computed:{...fsame,ai:{sha256:'d'.repeat(64)}},ref:fr,approved:PIN});ok(v.code===1,'approved mode, ai differs → exit 1');
  v=S.verdict({only:all,computed:same,ref});ok(v.code===0&&/GATE PASS: all 7/.test(v.line),'committed pins, all 7 identical to the approved file → exit 0 GATE PASS');
  v=S.verdict({only:all,computed:other,ref});ok(v.code===1,'committed pins, ui-S differs → exit 1');
  v=S.verdict({only:['novice','rules-S'],computed:{novice:same.novice,'rules-S':same['rules-S']},ref});ok(v.code===3&&!/GATE PASS/.test(v.line),'committed pins, partial run → exit 3, never GATE PASS');}
 {const src=fs.readFileSync(path.join(__dirname,'behaviour-semantic.cjs'),'utf8');
  ok(/const APPROVED=\{fileSha256:'9278b4a60f2be6ca3fdc21fbd24e652ae8f2ebc49c1d16f0ece1598055d84de1',\n combinedSha256:'2713f7cb5e1fd53b1864449284f8c5f5d134132079e93b96c6033bffe752f778',\n baseCommit:'1a5e883321465521cca3c506d35a21b496c5714b'\};/.test(src),'the three pins are literal constants in the source (no environment, file or argument can supply them)');
  ok(!/process\.env/.test(src.slice(src.indexOf('const APPROVED'),src.indexOf('const HEX'))),'no environment override near the pins');
  ok(!/writeFileSync\([^)]*behaviour-semantic\.cjs/.test(src)&&!/writeFileSync\([^)]*__filename/.test(src),'the tool never writes its own source');}

 console.log('C. Partial runs, writes, usage');
 let g=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,'--only=novice']);
 ok(g.status===3&&/DIAGNOSTIC ONLY/.test(g.stdout)&&!/GATE PASS/.test(g.stdout),`--only=novice on intact code → exit ${g.status}: ${last(g)}`);
 g=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,'--only=novice,rules-S,tutorial-S,ui-S,progress']);
 ok(g.status===3&&/DIAGNOSTIC ONLY/.test(g.stdout),`fast components on intact code → exit ${g.status}`);
 // NIT-A (#91): repeated or empty component lists are refused explicitly (no TypeError, no silent full run)
 for(const [o,re] of [[['--only='],/empty component list/],[['--only=,novice'],/empty item/],[['--only=novice,'],/empty item/],[['--only=ui-S,ui-S,ui-S,ui-S,ui-S,ui-S,ui-S'],/repeats component\(s\): ui-S/],
  [['--only=novice,rules-S,tutorial-S,ui-S,progress,novice,rules-S'],/repeats component\(s\): novice, rules-S/],[['--only'],/--only needs =/],[['--only=novice','--only=rules-S'],/more than once/]]){
  const q=Date.now(),r=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,...o]);
  ok(r.status===2&&re.test(r.stderr)&&!/TypeError|\n\s+at /.test(r.stderr)&&Date.now()-q<10000,`${o.join(' ')} → exit ${r.status}, explicit usage error before computing`);}
 g=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,'--only=nothing']);ok(g.status===2&&/unknown component/.test(g.stderr),`unknown component → exit ${g.status}`);
 g=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,'--only=novice,rules']);ok(g.status===2,`B0 component name instead of B0-S → exit ${g.status}`);
 {const before=sha(fs.readFileSync(BASELINE));g=node('behaviour-semantic.cjs',[`--write=${BASELINE}`]);
  ok(g.status===2&&/refusing/.test(g.stderr)&&sha(fs.readFileSync(BASELINE))===before,`--write onto the candidate → refused, file unchanged (exit ${g.status})`);
  const c=file(TEXT);g=node('behaviour-semantic.cjs',[`--write=${c}`]);ok(g.status===2&&/refusing/.test(g.stderr)&&fs.readFileSync(c,'utf8')===TEXT,`--write onto a copy → refused (exit ${g.status})`);
  const o=path.join(tmp,'other.json');fs.writeFileSync(o,'{}');g=node('behaviour-semantic.cjs',[`--write=${o}`]);ok(g.status===2&&fs.readFileSync(o,'utf8')==='{}',`--write onto any existing file → refused (exit ${g.status})`);}
 g=node('behaviour-semantic.cjs',[]);ok(g.status===2&&/usage/.test(g.stderr),'no mode → usage, exit '+g.status);
 g=node('behaviour-semantic.cjs',[`--check=${path.join(tmp,'missing.json')}`]);ok(g.status!==0&&g.status!==3,'missing file → error exit '+g.status);

 {const src=fs.readFileSync(path.join(__dirname,'behaviour-semantic.cjs'),'utf8');const cli=src.slice(src.indexOf(' if(check){'));
  ok(/const v=verdict\(\{only,computed:c,ref\}\)/.test(cli)&&/process\.exit\(v\.code\)/.test(cli)&&!/GATE PASS/.test(cli),'the CLI --check decides only through verdict() with the committed APPROVED (no other GATE PASS path in the CLI)');
  ok((src.match(/GATE PASS:/g)||[]).length===1&&/if\(mode==='candidate'\)return \{code:3/.test(src),'GATE PASS appears once in the tool, after the CANDIDATE-mode return');}
 g=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,'--only=novice,rules-S,tutorial-S,ui-S,progress']);
 ok(g.status===3&&/mode: APPROVED/.test(g.stdout)&&/DIAGNOSTIC ONLY: partial run/.test(g.stdout)&&!/GATE PASS/.test(g.stdout),`standard CLI, committed pins, fast components → exit ${g.status}, mode APPROVED, DIAGNOSTIC ONLY, no GATE PASS`);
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
 if(process.argv.includes('--full-cli')){console.log('E. Standard CLI, full approved-mode --check (all 7 components)');
  const t=Date.now(),g=spawnSync(process.execPath,[path.join(__dirname,'behaviour-semantic.cjs'),`--check=${BASELINE}`],{encoding:'utf8',maxBuffer:1<<28,timeout:3600000});
  ok(g.status===0&&/mode: APPROVED/.test(g.stdout)&&/GATE PASS: all 7 B0-S components identical to the approved B0-S/.test(g.stdout),
   `full --check on the approved file → exit ${g.status} in ${Math.round((Date.now()-t)/1000)} s: ${last(g)}`);}
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
console.log(`\n${pass} PASS, ${failed} FAIL`);process.exit(failed?1:0);
})().catch(e=>{console.error(e);fs.rmSync(tmp,{recursive:true,force:true});process.exit(2);});
