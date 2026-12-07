// SI own mutations of the canonical map/ledger in a separate worktree (restored byte for byte after each case).
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{spawnSync}=require('child_process');
const WT=process.argv[2],FIX=process.argv[3];const MF=path.join(WT,'docs/ui-2.0/status-mapping-assertion-map.json'),LF=path.join(WT,'docs/ui-2.0/assertion-ledger.json');
const M0=fs.readFileSync(MF),L0=fs.readFileSync(LF);const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const MAP=JSON.parse(M0),LED=JSON.parse(L0);const cp=x=>JSON.parse(JSON.stringify(x));
const rows=[];
function run(name,{map,ledger,mapRaw,ledgerRaw,rmMap,rmLedger},want,reason){
 try{if(rmMap)fs.rmSync(MF);else if(mapRaw!==undefined)fs.writeFileSync(MF,mapRaw);else if(map)fs.writeFileSync(MF,JSON.stringify(map,null,1)+'\n');
  if(rmLedger)fs.rmSync(LF);else if(ledgerRaw!==undefined)fs.writeFileSync(LF,ledgerRaw);else if(ledger)fs.writeFileSync(LF,JSON.stringify(ledger,null,1)+'\n');
  const r=spawnSync(process.execPath,[path.join(WT,'scripts/check-status-contract.cjs'),FIX],{encoding:'utf8',maxBuffer:1<<28,timeout:900000});
  const out=(r.stdout||'')+(r.stderr||'');const fl=out.split('\n').filter(l=>/FAIL/.test(l));
  const ok=(want==='nonzero'?r.status!==0:r.status===want)&&(!reason||out.includes(reason));rows.push([name,ok?'OK':'WRONG',`exit ${r.status}; ${(fl.find(l=>reason&&l.includes(reason))||fl[0]||out.split('\n').filter(Boolean).pop()||'').trim().slice(0,230)}`]);}
 finally{fs.writeFileSync(MF,M0);fs.writeFileSync(LF,L0);}
}
const E=MAP.entries,ids=E.map(e=>e.id);
run('positive: canonical files',{},0,'exactly the 17 expected assertions');
{const m=cp(MAP);m.entries.pop();run('PI case 1: last entry removed (canonical file)',{map:m},1,'expected assertion check-ru-preservation-L2#30:303530f1abe0 missing');}
{const m=cp(MAP);m.entries.splice(1,0,cp(m.entries[0]));run('PI case 2: first entry duplicated (canonical file)',{map:m},1,'appears 2× (duplicate)');}
for(let i=0;i<17;i++){const m=cp(MAP);const id=m.entries[i].id;m.entries.splice(i,1);run(`removal ${i+1}/17 ${id.split(':')[0]}`,{map:m},1,`expected assertion ${id} missing`);}
// count-preserving duplicate: entry j replaced by a copy of entry i (various pairs, incl. same kind and B0/RU cross)
for(const [i,j] of [[0,1],[6,0],[7,16],[13,14],[16,8],[2,12]]){const m=cp(MAP);const id=m.entries[j].id;m.entries[j]=cp(m.entries[i]);run(`count-preserving duplicate: #${j+1} → copy of #${i+1}`,{map:m},1,`expected assertion ${id} missing`);}
// substitution by a valid unrelated ledger entry with consistent metadata and plausible fields (B0 and RU)
for(const uid of ['B0-ui#17:','B0-ui#23:','check-ru-preservation-L2#10:','check-ru-preservation-L2#20:']){const u=LED.entries.find(x=>x.id.startsWith(uid));const k=uid.startsWith('B0')?0:8;const m=cp(MAP);
 m.entries[k]={...m.entries[k],id:u.id,ledgerStatus:u.status,ledgerTarget:u.target,assertion:u.text};run(`substitution #${k+1} by unrelated ${u.id.split(':')[0]} (consistent metadata)`,{map:m},1,'a valid but unrelated ledger entry');}
// substitution by a fabricated ID with matching text of the replaced entry (unknown ID)
{const m=cp(MAP);m.entries[3]={...m.entries[3],id:'B0-ui#39:000000000000'};run('substitution by a forged hash suffix (B0-ui#39:000…)',{map:m},1,'unknown to the ledger');}
// steps swapped between two entries, counts preserved
{const m=cp(MAP);const a=m.entries[0].steps,b=m.entries[1].steps;m.entries[0].steps=b;m.entries[1].steps=a;run('B0 steps swapped between #15 and #16 (counts kept)',{map:m},1,'raw steps differ');}
{const m=cp(MAP);const a=m.entries.find(e=>e.id.includes('L2#25')),b=m.entries.find(e=>e.id.includes('L2#26'));const t=a.steps;a.steps=b.steps;b.steps=t;run('RU steps swapped between #25 and #26 (counts kept)',{map:m},1,'raw steps differ');}
{const m=cp(MAP);const a=m.entries.find(e=>e.id.includes('L2#27'));a.steps=[...a.steps.slice(1),'eng|card info e1'];run('RU #27: one step replaced by an unrelated step (count kept)',{map:m},1,'raw steps differ');}
{const m=cp(MAP);const a=m.entries.find(e=>e.id.includes('L2#1:'));a.steps=['eng|lane states'];run('RU #1: wildcard replaced by a single step',{map:m},1,'raw steps differ');}
{const m=cp(MAP);const a=m.entries.find(e=>e.id.includes('L2#1:'));a.rawDiffCount=121;run('RU #1: rawDiffCount 121',{map:m},1,'rawDiffCount');}
{const m=cp(MAP);m.entries[6].rawDiffCount=2;run('B0 #46: rawDiffCount 2',{map:m},1,'rawDiffCount');}
{const m=cp(MAP);m.entries[6].rawDiffCount='3';run('B0 #46: rawDiffCount as string "3"',{map:m},1,'rawDiffCount');}
{const m=cp(MAP);m.entries[4].field='#board.textContent';run('wrong field',{map:m},1,'field');}
{const m=cp(MAP);delete m.entries[4].field;run('field missing',{map:m},1,'field');}
{const m=cp(MAP);m.entries[5].ledgerStatus='KEEP';run('wrong ledgerStatus',{map:m},1,'ledgerStatus');}
{const m=cp(MAP);m.entries[9].ledgerTarget='ui-S';run('wrong ledgerTarget',{map:m},1,'ledgerTarget');}
{const m=cp(MAP);m.entries[2].assertion='ast t3-planned';run('wrong assertion text',{map:m},1,'assertion text');}
{const m=cp(MAP);m.entries[11].kind='B0';run('wrong kind',{map:m},1,'kind');}
{const m=cp(MAP);m.entries[1].current=m.entries[10].current;run('current check of the other kind',{map:m},1,'current check');}
{const m=cp(MAP);m.entries[12].historical='';run('historical check empty',{map:m},1,'historical check');}
{const m=cp(MAP);m.entries[0].id=m.entries[0].id.toLowerCase();run('ID case changed',{map:m},1,'missing');}
{const m=cp(MAP);m.kind='gifted-assertion-ledger';run('map kind changed',{map:m},1,'map kind');}
{const m=cp(MAP);m.entries={};run('entries is an object',{map:m},1,'entries missing or empty');}
// ledger tampering
{const l=cp(LED);const x=l.entries.find(e=>e.id===ids[0]);x.status='KEEP';const m=cp(MAP);m.entries[0].ledgerStatus='KEEP';run('ledger+map: #15 MOVE-S→KEEP consistently',{map:m,ledger:l},1,'differs from the expected historical assertion');}
{const l=cp(LED);const x=l.entries.find(e=>e.id===ids[9]);x.target='scripts/check-ui.cjs';const m=cp(MAP);m.entries[9].ledgerTarget=x.target;run('ledger+map: RU target changed consistently',{map:m,ledger:l},1,'differs from the expected historical assertion');}
{const l=cp(LED);l.entries=l.entries.filter(e=>e.id!==ids[3]);run('ledger: entry of the 17 deleted',{ledger:l},1,'not in the ledger');}
{const l=cp(LED);l.entries.push(cp(l.entries.find(e=>e.id===ids[14])));run('ledger: duplicated ID of the 17',{ledger:l},1,'appears 2×');}
{const l=cp(LED);l.summary.REPLACE=1;run('ledger: summary REPLACE 1',{ledger:l},1,'REPLACE/RETIRE');}
{const l=cp(LED);const x=l.entries.find(e=>e.id===ids[2]);x.status='REPLACE';const m=cp(MAP);m.entries[2].ledgerStatus='REPLACE';run('ledger+map: entry REPLACE consistently',{map:m,ledger:l},1,'only KEEP/MOVE-S');}
// map/ledger files missing or malformed
run('map file missing',{rmMap:true},1,'missing');
run('map file not JSON',{mapRaw:'{"kind":"gifted-status-mapping-assertion-map","entries":['},1,'not JSON');
run('map file empty',{mapRaw:''},1,'not JSON');
run('map JSON null',{mapRaw:'null'},'nonzero');
run('ledger file missing',{rmLedger:true},1,'missing');
run('ledger file not JSON',{ledgerRaw:'[1,'},1,'not JSON');
run('ledger without entries',{ledgerRaw:'{"kind":"x"}'},1,'ledger missing or malformed');
// harmless: extra property in an entry (not part of the contract) — informational
{const m=cp(MAP);m.entries[0].note='extra';run('INFO: extra property on an entry (expected accepted)',{map:m},0,null);}
const bad=rows.filter(r=>r[1]!=='OK'&&!(r[0].startsWith('map JSON null')&&/exit [12]/.test(r[2])));
console.log('| # | Case | Result | Detail |\n|---|---|---|---|');rows.forEach((r,i)=>console.log(`| ${i+1} | ${r[0]} | ${r[1]} | ${r[2].replace(/\|/g,'\\|')} |`));
console.log(`restored: map ${sha(fs.readFileSync(MF))===sha(M0)} ledger ${sha(fs.readFileSync(LF))===sha(L0)}; ${rows.length} cases, wrong ${bad.length}`);
