#!/usr/bin/env node
// UI 2.0 P0 (#89): machine check of the assertion ledger docs/ui-2.0/assertion-ledger.json (UI-00 §6.4).
//  1. Automatic: the committed ledger equals the ledger rebuilt from UI_HIST by scripts/build-ui-ledger.cjs (no hand
//     edits; every historical assertion has exactly one entry; a missing or extra entry fails).
//  2. Statuses: only KEEP / MOVE-S / MOVE-UI without a decision. REPLACE / RETIRE need decision fields (#53 item,
//     decision link, PR) — in P0 there are none, and no new product expectation is allowed.
//  3. KEEP: the target assertion still exists unchanged at HEAD (same normalised text in the same file; B0 v1 steps:
//     the approved B0 file keeps its pinned SHA-256; REACH: the message is still in the list).
//  4. MOVE-UI: the target UI-C item exists and passes on HEAD (check-ui-contract.cjs --json, ≥1 PASS, 0 FAIL).
//  5. MOVE-S: the target B0-S component exists in the candidate; every G.<field> the entry reads is projected
//     (whitelist), none excluded (sel, info).
//  6. `covers` pointers name an existing UI-C item, B0-S component or file.
//  7. Risky entries (all MOVE-* and DOM-bound KEEP) are listed for the Inspector's manual review (UI-00 §9: ≥ 20%).
// --controls: corrupted ledgers must be refused (entry removed, status forged, MOVE-S on an excluded field, KEEP whose
// assertion was deleted from its test, REPLACE without decision, extra entry).
// Usage: node scripts/check-ui-ledger.cjs [--controls] [--risky]
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{spawnSync}=require('child_process');
const REPO=path.join(__dirname,'..'),LEDGER=path.join(REPO,'docs','ui-2.0','assertion-ledger.json');
const BL=require('./build-ui-ledger.cjs'),SEM=require('./behaviour-semantic.cjs');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const norm=s=>s.replace(/\s+/g,' ').trim();
const UIC_IDS=['UIC-HIDDEN-HAND','UIC-NUMBERS','UIC-LEADER','UIC-END','UIC-SELECT','UIC-UNDO','UIC-CHOICE','UIC-HINTS','UIC-LANG','UIC-RESULT'];
const G_FIELDS=JSON.parse(/__G_FIELDS=(\[[^\]]*\])/.exec(SEM.INSTRUMENT)[1].replace(/'/g,'"'));
const G_EXCL=JSON.parse(/__G_EXCLUDED=(\[[^\]]*\])/.exec(SEM.INSTRUMENT)[1].replace(/'/g,'"'));
let UIC=null;const uic=()=>{if(UIC)return UIC;const r=spawnSync(process.execPath,[path.join(__dirname,'check-ui-contract.cjs'),'--json'],{encoding:'utf8',maxBuffer:1<<27,timeout:600000});
 UIC=JSON.parse(r.stdout.slice(0,r.stdout.lastIndexOf('}')+1)).by;return UIC;};
const headText={};const headOf=f=>headText[f]??=fs.existsSync(path.join(REPO,f))?norm(fs.readFileSync(path.join(REPO,f),'utf8')):null;
function check(L,{rebuilt=BL.build(),head=headOf}={}){
 const e=[];const bad=m=>e.push(m);
 // 1. automatic and complete
 if(!L||L.kind!=='gifted-ui-assertion-ledger'||L.uiHist!==BL.UI_HIST)bad('ledger kind/uiHist');
 const want=new Map(rebuilt.entries.map(x=>[x.id,x])),got=new Map((L.entries||[]).map(x=>[x.id,x]));
 for(const id of want.keys())if(!got.has(id))bad('historical assertion without a ledger entry: '+id);
 for(const id of got.keys())if(!want.has(id))bad('ledger entry for no historical assertion: '+id);
 for(const [id,x] of got){const w=want.get(id);if(!w)continue;
  for(const k of ['status','target','class','covers','risky'])if(JSON.stringify(x[k]??null)!==JSON.stringify(w[k]??null))bad(`${id}: ${k} ${JSON.stringify(x[k])} differs from the rule (${JSON.stringify(w[k])}) — statuses are set only by build-ui-ledger.cjs`);}
 // 2-6 per entry
 const sem=fs.existsSync(path.join(REPO,'docs','ui-2.0','semantic-baseline.json'))?JSON.parse(fs.readFileSync(path.join(REPO,'docs','ui-2.0','semantic-baseline.json'),'utf8')):null;
 const B0=require('./behaviour-baseline.cjs');const b0ok=sha(fs.readFileSync(path.join(REPO,'docs','refactor-baseline','behaviour-baseline.json')))===B0.APPROVED.fileSha256;
 const reach=head('scripts/check-ru-preservation.cjs');
 for(const x of L.entries||[]){
  if(!['KEEP','MOVE-S','MOVE-UI','REPLACE','RETIRE'].includes(x.status)){bad(x.id+': unknown status '+x.status);continue;}
  if(x.status==='REPLACE'||x.status==='RETIRE'){const d=x.decision||{};
   if(!(d.issue53Item&&/^(UI-0[1-8]|#53 .+)/.test(d.issue53Item)&&/^https:\/\/github\.com\/.+(issuecomment-\d+|pull\/\d+)/.test(d.link||'')&&/^#\d+$/.test(d.pr||'')&&(x.status==='RETIRE'?/PO/.test(d.by||''):/DESIGN APPROVED|READY/.test(d.decision||''))))
    bad(x.id+': '+x.status+' without a #53 item, decision link and PR');
   continue;}
  if(x.status==='KEEP'){
   const src={'check-localization§5-6':'scripts/check-localization.cjs','check-ru-preservation-L2':'scripts/check-ru-preservation.cjs'}[x.file]||(/^check-/.test(x.file)&&x.file!=='check-ru-preservation-REACH'?`scripts/${x.file}.cjs`:null);
   if(src){const t=head(src);if(t===null||!t.includes(x.text))bad(`${x.id}: KEEP — ${src} no longer contains the assertion`);}
   else if(x.file==='check-ru-preservation-REACH'){if(!(reach&&reach.includes("'"+x.text.replace(/^REACH /,'')+"'")))bad(x.id+': KEEP — REACH message gone');}
   else if(/^B0-(tutorial|ui)$/.test(x.file)){if(!b0ok)bad(x.id+': KEEP — the approved B0 file changed');}
   else if(x.file==='B0-controls'){for(const f of ['scripts/check-behaviour-controls.cjs','scripts/check-semantic-controls.cjs'])if(!(head(f)||'').includes(`['${x.n}',`))bad(`${x.id}: control ${x.n} missing in ${f}`);}
   else bad(x.id+': KEEP with no verifiable target');}
  if(x.status==='MOVE-UI'){if(!UIC_IDS.includes(x.target))bad(x.id+': MOVE-UI target is not a UI-C item');else{const r=uic()[x.target];if(!r||!r.pass||r.fail)bad(`${x.id}: UI-C ${x.target} does not pass on HEAD`);}}
  if(x.status==='MOVE-S'){if(!SEM.ORDER.includes(x.target)||!(sem&&sem.components[x.target]))bad(x.id+': MOVE-S target is not a B0-S component of the candidate');
   for(const m of x.text.matchAll(/\bG\.(\w+)/g)){if(G_EXCL.includes(m[1]))bad(`${x.id}: MOVE-S reads G.${m[1]}, which B0-S excludes`);else if(!G_FIELDS.includes(m[1]))bad(`${x.id}: MOVE-S reads G.${m[1]}, not projected`);}}
  if(x.covers&&!(UIC_IDS.includes(x.covers)||SEM.ORDER.includes(x.covers)||/^(scripts|tools)\//.test(x.covers)))bad(x.id+': covers points nowhere: '+x.covers);
 }
 return e;
}
module.exports={check};
if(require.main===module){
 const L=JSON.parse(fs.readFileSync(LEDGER,'utf8'));
 if(process.argv.includes('--controls')){
  const rebuilt=BL.build(),cp=()=>JSON.parse(JSON.stringify(L));let pass=0,fail=0;
  const t=(name,mut,headMut)=>{const x=cp();mut(x);const h=headMut?f=>headMut(f,headOf(f)):headOf;const e=check(x,{rebuilt,head:h});(e.length?pass++:fail++);console.log(`  ${e.length?'REFUSED':'ACCEPTED ✗'} ${name}${e.length?' — '+e[0].slice(0,120):''}`);};
  const pos=check(cp(),{rebuilt});console.log(`  ${pos.length?'REFUSED ✗':'ACCEPTED'} positive: the committed ledger`);pos.length?fail++:pass++;
  const keep=L.entries.find(x=>x.status==='KEEP'&&x.target==='scripts/check-ui.cjs');
  t('one entry removed',x=>{x.entries.splice(10,1);});
  t('extra entry',x=>{x.entries.push({...x.entries[0],id:'check-ui#999:000000000000'});});
  t('MOVE-UI forged into KEEP',x=>{const y=x.entries.find(e=>e.status==='MOVE-UI');y.status='KEEP';});
  t('REPLACE without decision',x=>{const y=x.entries[3];y.status='REPLACE';});
  t('RETIRE with a decision not by PO',x=>{const y=x.entries[4];y.status='RETIRE';y.decision={issue53Item:'UI-04',link:'https://github.com/fpserg/gifted-the-game/issues/53#issuecomment-1',pr:'#99',by:'Builder'};});
  t('MOVE-S on the excluded field G.sel',x=>{const y=x.entries.find(e=>e.status==='MOVE-S');y.text+=" G.sel===null";});
  t('MOVE-UI to a non-existent UI-C item',x=>{const y=x.entries.find(e=>e.status==='MOVE-UI');y.target='UIC-NEW';});
  t('covers pointing nowhere',x=>{const y=x.entries.find(e=>e.covers);y.covers='somewhere';});
  t('KEEP whose assertion was deleted from its test (HEAD)',()=>{},(f,s)=>f==='scripts/check-ui.cjs'?s.replace(keep.text,''):s);
  t('uiHist changed',x=>{x.uiHist='1a5e883321465521cca3c506d35a21b496c5714b';});
  // the decision layer on its own: the rule itself (rebuilt) and the ledger both say REPLACE/RETIRE, without a valid decision
  {const y=rebuilt.entries[3],z=rebuilt.entries[4];const keepY={...y},keepZ={...z};
   Object.assign(y,{status:'REPLACE'});Object.assign(z,{status:'RETIRE',decision:{issue53Item:'UI-04',link:'https://github.com/fpserg/gifted-the-game/issues/53#issuecomment-1',pr:'#99',by:'Builder'}});
   t('REPLACE without decision (decision layer)',x=>{Object.assign(x.entries[3],{status:'REPLACE'});Object.assign(x.entries[4],{status:'RETIRE',decision:z.decision});});
   Object.assign(y,keepY);delete y.decision;Object.assign(z,keepZ);delete z.decision;}
  console.log(fail?`FAIL: ${fail} ledger control(s) not as expected`:`PASS: ledger controls — positive accepted, ${pass-1} corruptions refused`);process.exit(fail?1:0);
 }
 const e=check(L);
 const risky=L.entries.filter(x=>x.risky);
 if(process.argv.includes('--risky'))for(const x of risky)console.log(`RISKY ${x.status} ${x.id} → ${x.target}${x.covers?' (covers '+x.covers+')':''}: ${x.meaning||x.text.slice(0,100)}`);
 console.log(`ledger: ${L.entries.length} entries ${JSON.stringify(L.summary)}; risky for manual review: ${risky.length} (MOVE ${risky.filter(x=>x.status!=='KEEP').length}, KEEP ${risky.filter(x=>x.status==='KEEP').length})`);
 if(e.length){for(const m of e.slice(0,40))console.error('  ✗ '+m);console.error(`FAIL: ${e.length} ledger problem(s)`);process.exit(1);}
 console.log('PASS: ledger complete and automatic, statuses by rule, KEEP targets present, MOVE-UI targets pass, MOVE-S on projected state only, 0 REPLACE/RETIRE');
}
