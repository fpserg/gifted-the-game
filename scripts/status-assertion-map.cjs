#!/usr/bin/env node
// #96 cycle 4 (PI #7477705579, Architect #7477777016): the assertion map of the authorised status presentation
// (docs/ui-2.0/status-mapping-assertion-map.json) is checked against an EXPLICIT EXPECTED SET, not against itself.
//
// Oracle (below): exactly 17 historical assertions — 7 of B0 v1 ui, 10 of RU layer 2 — whose RAW evidence differs on
// the diagnostic fixture WIP bb04ba6 (9 of 70 B0 v1 ui steps, 122 of 730 RU layer-2 steps; field #board.innerHTML
// only). It was derived from the pinned historical ledger (docs/ui-2.0/assertion-ledger.json, rebuilt from UI_HIST
// 81e3413 by scripts/build-ui-ledger.cjs) and the raw step-by-step differences of bb04ba6 against UI_HIST / main
// 7934730; repeated steps are grouped by the assertion (the step() call or B0 step) that produces them. Every B0 step
// belongs to exactly one B0-ui assertion; every RU step to exactly one step() assertion and also to RU-L2 #1 (the
// snapshot of every step). Docs: docs/ui-2.0/UI-CONTRACT-96.md §3.
//
// validate(map, ledger): complete list of errors — malformed/empty input, duplicate ledger IDs, ledger entries that
// differ from the rebuilt historical ledger, duplicate map IDs, missing / extra / unknown IDs (set equality, order
// independent), per entry: kind, ledger status/target/assertion (= ledger = oracle), status not KEEP/MOVE-S, the exact
// historical and current check of its kind, the exact raw steps, their count and the field.
// trace(dir): recomputes the raw differences of a tree step by step (independently of the gates) and attributes each
// differing step to the oracle; any unattributed step, missing expected step or other field fails.
// Usage: node scripts/status-assertion-map.cjs [--map=<file>] [--ledger=<file>] [--trace=<tree>] [--controls]
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const REPO=path.join(__dirname,'..');
const MAP_FILE=path.join(REPO,'docs/ui-2.0/status-mapping-assertion-map.json'),LEDGER_FILE=path.join(REPO,'docs/ui-2.0/assertion-ledger.json');
const RU_TARGET='scripts/check-ru-preservation.cjs layer 2 (historical evidence on UI_HIST)';
const CHECKS={
 B0:{historical:'node scripts/behaviour-semantic.cjs --dual → HISTORICAL MODE: raw B0 v1 ui = approved fd611c27 on UI_HIST 81e3413',
  current:'node scripts/behaviour-semantic.cjs --dual → CURRENT MODE: B0 v1 ui after the authorised status mapping = approved fd611c27, mapped steps ≠ UI_HIST: 0; B0-S ui-S unchanged (dual = port, full --check 7/7)'},
 RU:{historical:'node scripts/check-ru-preservation.cjs --historical: UI_HIST 81e3413 raw = main 7934730, 730 steps',
  current:'node scripts/check-ru-preservation.cjs [root]: every step of the 6 configurations = main 7934730 after the authorised status mapping; all differences reported'},
};
const FIELD='#board.innerHTML';
const H3=n=>['eng','ast','kee'].map(h=>`${h}|${n}`);
const CHOICES=['Лунная сова: выбери локацию для блока','Галактика: выбери правило для отключения','Сверхновая: выбери новую локацию','Астромантка: выбери карту','Астромантка: выбери карту соперника для сброса','Сверхновая: выбери свою карту для перемещения','Колесо судьбы: выбери карту в локации «${G.locs[0].name}»'];
const COACH=['coach over 0 0','coach reveal 0 0','coach plan 4 0','coach plan 2 0','coach plan 3 0','coach plan 0 1','coach plan 0 0'];
// [id, kind, ledger status, ledger target, ledger assertion text, raw differing steps on the fixture]
// B0 steps: hero|tag|index of the B0 v1 ui scenario; RU steps: hero|step name (each in both current configurations).
const ORACLE=[
 ['B0-ui#15:525b63e9c8c8','B0','MOVE-S','ui-S','eng t3-turn',['eng|turn3|14']],
 ['B0-ui#16:6bdd238d1052','B0','MOVE-S','ui-S','eng t4-planned',['eng|planned|15']],
 ['B0-ui#38:f34323b6212e','B0','MOVE-S','ui-S','ast t3-turn',['ast|turn3|15']],
 ['B0-ui#39:8dea06e99a47','B0','MOVE-S','ui-S','ast t4-planned',['ast|planned|16']],
 ['B0-ui#40:c784d2499722','B0','MOVE-S','ui-S','ast t4-turn',['ast|turn4|18']],
 ['B0-ui#41:043ec121c58e','B0','MOVE-S','ui-S','ast t5-planned',['ast|planned|19']],
 ['B0-ui#46:5cf726d130de','B0','MOVE-S','ui-S','ast choice (dynamic)',['ast|choice|17','ast|choice|20','ast|choice|21']],
 ['check-ru-preservation-L2#1:4a740902e8ac','RU','KEEP',RU_TARGET,'steps.push([name,c.snap()])',['*']],
 ['check-ru-preservation-L2#9:6c5b5ce5a66e','RU','KEEP',RU_TARGET,"step('board: cannot play')",H3('board: cannot play')],
 ['check-ru-preservation-L2#19:eed57aa71fb9','RU','KEEP',RU_TARGET,"step('turn '+t+' planned')",['kee|turn 4 planned','kee|turn 5 planned']],
 ['check-ru-preservation-L2#21:2441173be504','RU','KEEP',RU_TARGET,"step('turn '+t+' revealed')",['kee|turn 3 revealed','kee|turn 4 revealed']],
 ['check-ru-preservation-L2#25:948fe5441872','RU','KEEP',RU_TARGET,"step('lane states')",H3('lane states')],
 ['check-ru-preservation-L2#26:47754abf4d39','RU','KEEP',RU_TARGET,"step('unknown lane, empty hand')",H3('unknown lane, empty hand')],
 ['check-ru-preservation-L2#27:355b2c84d8f8','RU','KEEP',RU_TARGET,"step('choice '+title)",CHOICES.flatMap(t=>H3('choice '+t))],
 ['check-ru-preservation-L2#28:64331c08fbd5','RU','KEEP',RU_TARGET,'step(`coach ${ph} ${st} ${sel}`)',COACH.flatMap(H3)],
 ['check-ru-preservation-L2#29:fb93d7a6324d','RU','KEEP',RU_TARGET,"step('coach no card')",H3('coach no card')],
 ['check-ru-preservation-L2#30:303530f1abe0','RU','KEEP',RU_TARGET,"step('lesson intro')",H3('lesson intro')],
].map(([id,kind,status,target,text,steps])=>({id,kind,status,target,text,steps}));
const RU_CONFIGS=2;
// expected raw counts: B0 = number of steps; RU = steps × 2 configurations; RU-L2 #1 = all RU steps
const ruSteps=ORACLE.filter(o=>o.kind==='RU'&&o.steps[0]!=='*').flatMap(o=>o.steps);
const countOf=o=>o.kind==='B0'?o.steps.length:o.steps[0]==='*'?ruSteps.length*RU_CONFIGS:o.steps.length*RU_CONFIGS;
const EXPECTED={ids:ORACLE.map(o=>o.id),b0Steps:ORACLE.filter(o=>o.kind==='B0').flatMap(o=>o.steps).length,ruSteps:ruSteps.length*RU_CONFIGS};
// the map entry that the oracle expects for an ID (used only to show a correct shape, never as the reference itself)
const expectedEntry=o=>({id:o.id,kind:o.kind,ledgerStatus:o.status,ledgerTarget:o.target,assertion:o.text,steps:o.steps,rawDiffCount:countOf(o),field:FIELD,historical:CHECKS[o.kind].historical,current:CHECKS[o.kind].current});
const sameSet=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&new Set(a).size===a.length&&[...a].sort().join('\n')===[...b].sort().join('\n');

function validate(map,ledger,rebuilt){
 const e=[];const err=m=>e.push(m);
 if(!ledger||typeof ledger!=='object'||!Array.isArray(ledger.entries)||!ledger.entries.length){err('ledger missing or malformed');return e;}
 {const c=new Map();for(const x of ledger.entries)c.set(x.id,(c.get(x.id)||0)+1);for(const [id,n] of c)if(n>1)err(`ledger: ID ${id} appears ${n}×`);}
 if(ledger.summary&&(ledger.summary.REPLACE||ledger.summary.RETIRE))err('ledger has REPLACE/RETIRE');
 const L=new Map(ledger.entries.map(x=>[x.id,x]));
 const R=rebuilt?new Map(rebuilt.entries.map(x=>[x.id,x])):null;
 if(!map||typeof map!=='object'){err('map missing or malformed');return e;}
 if(map.kind!=='gifted-status-mapping-assertion-map')err('map kind is not gifted-status-mapping-assertion-map');
 if(!Array.isArray(map.entries)||!map.entries.length){err('map entries missing or empty');return e;}
 const ids=map.entries.map(x=>x&&x.id);
 {const c=new Map();for(const id of ids)c.set(id,(c.get(id)||0)+1);for(const [id,n] of c)if(n>1)err(`map: ID ${id} appears ${n}× (duplicate)`);}
 const want=new Set(EXPECTED.ids),got=new Set(ids);
 for(const id of want)if(!got.has(id))err(`map: expected assertion ${id} missing`);
 for(const id of got)if(!want.has(id))err(`map: ID ${id} is not one of the 17 expected assertions${L.has(id)?' (a valid but unrelated ledger entry)':' (unknown to the ledger)'}`);
 if(map.entries.length!==EXPECTED.ids.length)err(`map: ${map.entries.length} entries instead of ${EXPECTED.ids.length}`);
 const byId=new Map(ORACLE.map(o=>[o.id,o]));
 for(const x of map.entries){if(!x||typeof x!=='object'){err('map: malformed entry');continue;}
  const o=byId.get(x.id);if(!o)continue;const l=L.get(x.id);
  if(!l){err(`${x.id}: not in the ledger`);continue;}
  if(l.status!==o.status||l.target!==o.target||l.text!==o.text)err(`${x.id}: ledger entry (status/target/assertion) differs from the expected historical assertion`);
  if(R){const r=R.get(x.id);if(!r||r.status!==l.status||r.target!==l.target||r.text!==l.text)err(`${x.id}: ledger entry differs from the ledger rebuilt from UI_HIST`);}
  if(!['KEEP','MOVE-S'].includes(l.status))err(`${x.id}: ledger status ${l.status} (only KEEP/MOVE-S allowed)`);
  if(x.kind!==o.kind)err(`${x.id}: kind ${x.kind} instead of ${o.kind}`);
  if(x.ledgerStatus!==o.status)err(`${x.id}: ledgerStatus ${x.ledgerStatus} instead of ${o.status}`);
  if(x.ledgerTarget!==o.target)err(`${x.id}: ledgerTarget differs`);
  if(x.assertion!==o.text)err(`${x.id}: assertion text differs`);
  if(x.historical!==CHECKS[o.kind].historical)err(`${x.id}: historical check is not the ${o.kind} historical mode`);
  if(x.current!==CHECKS[o.kind].current)err(`${x.id}: current check is not the ${o.kind} current mode`);
  if(!sameSet(x.steps,o.steps))err(`${x.id}: raw steps differ from the fixture evidence`);
  if(x.rawDiffCount!==countOf(o))err(`${x.id}: rawDiffCount ${x.rawDiffCount} instead of ${countOf(o)}`);
  if(x.field!==FIELD)err(`${x.id}: field ${x.field} instead of ${FIELD}`);
 }
 return e;
}
function readJson(f){try{return JSON.parse(fs.readFileSync(f,'utf8'));}catch(x){return {__error:`${path.basename(f)}: ${x.code==='ENOENT'?'missing':'not JSON'}`};}}
function validateFiles(mapFile=MAP_FILE,ledgerFile=LEDGER_FILE,{rebuild=true}={}){
 const map=readJson(mapFile),ledger=readJson(ledgerFile);
 if(map.__error||ledger.__error)return [map.__error,ledger.__error].filter(Boolean);
 let rebuilt=null;if(rebuild){try{rebuilt=require('./build-ui-ledger.cjs').build();}catch(x){return ['ledger cannot be rebuilt from UI_HIST: '+x.message];}}
 return validate(map,ledger,rebuilt);
}
// ---------- trace on a tree: raw step differences, attributed to the oracle ----------
async function trace(dir){
 const SEM=require('./behaviour-semantic.cjs'),RU=require('./check-ru-preservation.cjs');
 const H=SEM.historicalTree(null);const out={b0:[],ru:[],errors:[]};
 try{
  // B0 v1 ui: the same scenario and the same per-step record as the gate (cross-checked by its sequence hash)
  const replay=async root=>{const {uiContext}=SEM.b0Factory(root);const recs=[];
   for(const [i,hero] of ['eng','ast','kee'].entries()){const u=uiContext(4800+i);let n=0;u.run(SEM.INSTRUMENT);
    const snap=tag=>recs.push({id:`${hero}|${tag}|${n++}`,G:u.run('JSON.stringify(G)'),dom:u.snapshot(),st:u.storage,rng:u.rng()});
    u.run('FAST=true');u.flush();snap('splash');u.run(`pickedHero=${JSON.stringify(hero)};heroPick()`);snap('pick');
    for(const tab of ['loc','eng','ast','kee']){u.run(`library(${JSON.stringify(tab)},'pick')`);snap('lib-'+tab);}
    u.run('heroPick();startMatch(false);render()');u.flush();snap('match');
    u.run("$('menuBtn').onclick&&$('menuBtn').onclick()");snap('menu');u.run('closeOv();render()');snap('menu-closed');
    for(let t=1;t<=6;t++){u.run("setAiStrategy('p','novice');aiPlan('p');render()");snap('planned');await u.settle('endTurn()',()=>snap('choice'));snap('turn'+t);}
    u.flush();snap('result');}
   const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
   const v1=sha(recs.map(r=>r.id+'|'+sha(JSON.stringify([r.G,r.dom,r.st,r.rng]))).join('\n'));return {recs,v1};};
  const [h,c]=[await replay(H.dir),await replay(dir)];
  const gh=(await SEM.uiComponent(H.dir,'dual')).v1,gc=(await SEM.uiComponent(dir,'dual')).v1;
  if(h.v1!==gh||c.v1!==gc)out.errors.push('B0 trace replay is not the gate experiment (sequence hash differs)');
  if(h.recs.length!==c.recs.length)out.errors.push(`B0: ${c.recs.length} steps instead of ${h.recs.length}`);
  for(let k=0;k<h.recs.length;k++){const a=h.recs[k],b=c.recs[k];if(!b)break;const f=[];
   if(a.id!==b.id)f.push('step id '+b.id);if(a.G!==b.G)f.push('G');if(JSON.stringify(a.st)!==JSON.stringify(b.st))f.push('storage');if(a.rng!==b.rng)f.push('rng');
   const bd=new Map(b.dom.map(x=>[x[0],x]));if(a.dom.map(x=>x[0]).join()!==b.dom.map(x=>x[0]).join())f.push('dom elements');
   for(const x of a.dom){const y=bd.get(x[0]);if(y)for(let i=1;i<8;i++)if(JSON.stringify(x[i])!==JSON.stringify(y[i]))f.push(x[0]+'.'+['','innerHTML','textContent','class','hidden','disabled','style','attr'][i]);}
   if(f.length)out.b0.push({step:a.id,fields:f});}
  // tutorial: no raw difference expected
  const th=await SEM.tutorialComponent(H.dir,'dual'),tc=await SEM.tutorialComponent(dir,'dual');
  if(th.v1!==tc.v1)out.errors.push('B0 tutorial raw differs (no tutorial assertion is in the map)');
 }finally{H.cleanup();}
 // RU layer 2: per step and configuration, raw (no mapping)
 const base=RU.readBase(REPO,null),read=f=>fs.readFileSync(path.join(dir,f),'utf8');
 const baseSrc=base['tutorial.js']+'\n'+base['game.js'],curSrc=read('tutorial.js')+'\n'+read('game.js'),en=fs.existsSync(path.join(dir,'locales/en.js'))?read('locales/en.js'):'';
 for(const [i,hero] of ['eng','ast','kee'].entries()){
  const want=await RU.session(RU.context(baseSrc,{seed:4100+i,navigator:{language:'ru-RU',languages:['ru-RU']}}),hero);
  for(const [cfg,src,nav] of [['ru-device+en',en+'\n'+curSrc,{language:'ru-RU',languages:['ru-RU']}],['no-language',curSrc,null]]){
   const got=await RU.session(RU.context(src,{seed:4100+i,navigator:nav}),hero);
   if(got.length!==want.length){out.errors.push(`RU ${hero} ${cfg}: ${got.length} steps instead of ${want.length}`);continue;}
   for(let k=0;k<want.length;k++){if(want[k][1]===got[k][1])continue;let f=[];
    try{const A=JSON.parse(want[k][1]),B=JSON.parse(got[k][1]);if(Array.isArray(A)&&A.length===4){if(A[0]!==B[0])f.push('G');if(JSON.stringify(A[2])!==JSON.stringify(B[2]))f.push('log');if(JSON.stringify(A[3])!==JSON.stringify(B[3]))f.push('storage');
      const bd=new Map(B[1].map(x=>[x[0],x]));for(const x of A[1]){const y=bd.get(x[0]);if(!y){f.push(x[0]+' missing');continue;}for(let j=1;j<8;j++)if(JSON.stringify(x[j])!==JSON.stringify(y[j]))f.push(x[0]+'.'+['','innerHTML','textContent','class','hidden','disabled','style','attr'][j]);}}else f.push('record');}catch{f.push('record');}
    out.ru.push({step:`${hero}|${want[k][0]}`,cfg,fields:f});}
  }
 }
 return out;
}
function attribute(t){
 const e=[...t.errors];
 const b0=new Map(ORACLE.filter(o=>o.kind==='B0').flatMap(o=>o.steps.map(s=>[s,o.id]))),ru=new Map(ORACLE.filter(o=>o.kind==='RU'&&o.steps[0]!=='*').flatMap(o=>o.steps.map(s=>[s,o.id])));
 const per=new Map(ORACLE.map(o=>[o.id,0]));
 for(const d of t.b0){if(d.fields.join()!==FIELD)e.push(`B0 ${d.step}: differs in ${d.fields.join(', ')} (only ${FIELD} is authorised)`);const id=b0.get(d.step);if(!id)e.push(`B0 ${d.step}: raw difference not attributed to any expected assertion`);else per.set(id,per.get(id)+1);}
 for(const d of t.ru){if(d.fields.join()!==FIELD)e.push(`RU ${d.step} (${d.cfg}): differs in ${d.fields.join(', ')} (only ${FIELD} is authorised)`);const id=ru.get(d.step);if(!id)e.push(`RU ${d.step} (${d.cfg}): raw difference not attributed to any expected assertion`);else{per.set(id,per.get(id)+1);per.set(ORACLE[7].id,per.get(ORACLE[7].id)+1);}}
 for(const o of ORACLE)if(per.get(o.id)!==countOf(o))e.push(`${o.id}: ${per.get(o.id)} raw differing steps on the fixture, expected ${countOf(o)}`);
 if(t.b0.length!==EXPECTED.b0Steps)e.push(`B0: ${t.b0.length} raw differing steps, expected ${EXPECTED.b0Steps}`);
 if(t.ru.length!==EXPECTED.ruSteps)e.push(`RU: ${t.ru.length} raw differing steps, expected ${EXPECTED.ruSteps}`);
 return {errors:e,per,b0:t.b0.length,ru:t.ru.length};
}
// ---------- controls: copies of the map / ledger, each must fail for its own reason ----------
function controls(){
 const map=JSON.parse(fs.readFileSync(MAP_FILE,'utf8')),ledger=JSON.parse(fs.readFileSync(LEDGER_FILE,'utf8'));const rebuilt=require('./build-ui-ledger.cjs').build();
 const cp=x=>JSON.parse(JSON.stringify(x));const rows=[];
 const run=(name,m,l,want)=>{const e=validate(m,l,rebuilt);const ok=want?e.some(x=>x.includes(want)):!e.length;rows.push([name,ok,ok?(want?'refused: '+e.find(x=>x.includes(want)):'accepted'):`${want?'missing reason «'+want+'»':'refused'} — got: ${e.slice(0,2).join(' | ')||'accepted'}`]);};
 run('positive: the committed map',cp(map),cp(ledger),null);
 {const m=cp(map);m.entries.reverse();run('positive: same map, entries in reverse order',m,cp(ledger),null);}
 {const m=cp(map);m.entries.sort((a,b)=>a.id<b.id?1:-1);run('positive: same map, entries sorted by ID descending',m,cp(ledger),null);}
 for(let i=0;i<map.entries.length;i++){const m=cp(map);const id=m.entries[i].id;m.entries.splice(i,1);run(`entry ${i+1}/17 removed (${id})`,m,cp(ledger),`expected assertion ${id} missing`);}
 {const m=cp(map);m.entries.push(cp(m.entries[0]));run('entry duplicated (18 entries)',m,cp(ledger),'(duplicate)');}
 {const m=cp(map);const id=m.entries[16].id;m.entries[16]=cp(m.entries[0]);run('one entry replaced by a duplicate of another (count stays 17)',m,cp(ledger),`expected assertion ${id} missing`);}
 {const m=cp(map);const u=ledger.entries.find(x=>x.file==='B0-ui'&&x.status==='MOVE-S'&&!EXPECTED.ids.includes(x.id));const id=m.entries[0].id;
  m.entries[0]={...m.entries[0],id:u.id,ledgerStatus:u.status,ledgerTarget:u.target,assertion:u.text};run(`entry replaced by a valid unrelated ledger entry with consistent metadata (${u.id})`,m,cp(ledger),'not one of the 17 expected assertions (a valid but unrelated ledger entry)');}
 {const m=cp(map);m.entries.push({...cp(m.entries[0]),id:'B0-ui#999:000000000000'});run('extra unknown ID',m,cp(ledger),'(unknown to the ledger)');}
 {const m=cp(map);m.entries[3].ledgerStatus='KEEP';run('wrong ledgerStatus',m,cp(ledger),'ledgerStatus');}
 {const m=cp(map);m.entries[8].ledgerTarget='scripts/check-ui.cjs';run('wrong ledgerTarget',m,cp(ledger),'ledgerTarget differs');}
 {const m=cp(map);m.entries[9].assertion="step('board: placed')";run('wrong assertion text',m,cp(ledger),'assertion text differs');}
 {const m=cp(map);m.entries[0].historical=CHECKS.RU.historical;run('historical check of the other kind',m,cp(ledger),'historical check');}
 {const m=cp(map);delete m.entries[10].current;run('current check missing',m,cp(ledger),'current check');}
 {const m=cp(map);m.entries[6].steps=['ast|choice|17','ast|choice|20'];run('raw step missing',m,cp(ledger),'raw steps differ');}
 {const m=cp(map);m.entries[0].steps=['eng|turn3|13'];run('wrong raw step',m,cp(ledger),'raw steps differ');}
 {const m=cp(map);m.entries[12].steps=[...m.entries[12].steps,m.entries[12].steps[0]];run('raw step duplicated',m,cp(ledger),'raw steps differ');}
 {const m=cp(map);m.entries[13].rawDiffCount=41;run('wrong raw count',m,cp(ledger),'rawDiffCount');}
 {const m=cp(map);m.entries[14].field='#log.innerHTML';run('wrong field',m,cp(ledger),'field');}
 {const m=cp(map);m.entries[2].kind='RU';run('wrong kind',m,cp(ledger),'kind');}
 run('map empty (no entries)',{...cp(map),entries:[]},cp(ledger),'entries missing or empty');
 run('map malformed (not an object)',null,cp(ledger),'map missing or malformed');
 run('map of another kind',{...cp(map),kind:'x'},cp(ledger),'map kind');
 {const m=cp(map);m.entries[5]=null;run('malformed entry',m,cp(ledger),'malformed entry');}
 run('ledger missing',cp(map),null,'ledger missing or malformed');
 {const l=cp(ledger);l.entries.push(cp(l.entries.find(x=>x.id===EXPECTED.ids[0])));run('duplicated ledger ID',cp(map),l,'appears 2×');}
 {const l=cp(ledger);const x=l.entries.find(x=>x.id===EXPECTED.ids[8]);x.text="step('board: placed')";const m=cp(map);m.entries.find(e=>e.id===x.id).assertion=x.text;
  run('ledger and map changed consistently (self-confirming)',m,l,'differs from the expected historical assertion');}
 {const l=cp(ledger);const x=l.entries.find(x=>x.id===EXPECTED.ids[1]);x.status='REPLACE';run('ledger entry turned REPLACE',cp(map),l,'only KEEP/MOVE-S');}
 {const l=cp(ledger);l.entries=l.entries.filter(x=>x.id!==EXPECTED.ids[12]);run('ledger entry deleted',cp(map),l,'not in the ledger');}
 return rows;
}
module.exports={ORACLE,EXPECTED,CHECKS,FIELD,validate,validateFiles,trace,attribute,controls,expectedEntry,MAP_FILE,LEDGER_FILE};
if(require.main===module)(async()=>{
 const args=process.argv.slice(2),arg=k=>{const a=args.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):null;};
 if(args.includes('--controls')){const rows=controls();for(const [n,ok,d] of rows)console.log(`  ${ok?'OK   ':'WRONG'} ${n} — ${d.slice(0,170)}`);
  const bad=rows.filter(r=>!r[1]).length;if(bad){console.error(`FAIL: ${bad} map control(s) wrong`);process.exit(1);}
  console.log(`PASS: assertion-map controls — ${rows.filter(r=>r[0].startsWith('positive')).length} positive, ${rows.filter(r=>!r[0].startsWith('positive')).length} refused for their own reason`);return;}
 const e=validateFiles(path.resolve(arg('map')||MAP_FILE),path.resolve(arg('ledger')||LEDGER_FILE));
 for(const x of e)console.log('  FAIL '+x);
 let te=[];if(arg('trace')){const a=attribute(await trace(path.resolve(arg('trace'))));te=a.errors;for(const x of te)console.log('  FAIL trace: '+x);
  if(!te.length)console.log(`  PASS trace: B0 ${a.b0} and RU ${a.ru} raw differing steps, each attributed to exactly the expected assertion; ${ORACLE.map(o=>o.id.split(':')[0]+'='+a.per.get(o.id)).join(', ')}`);}
 if(e.length||te.length){console.error(`FAIL: assertion map — ${e.length} map error(s), ${te.length} trace error(s)`);process.exit(1);}
 console.log(`PASS: assertion map = the 17 expected assertions (7 B0, 10 RU), exact metadata and raw steps${arg('trace')?'; trace on the fixture complete':''}`);
})().catch(x=>{console.error('FAIL: '+(x&&x.stack||x));process.exit(1);});
