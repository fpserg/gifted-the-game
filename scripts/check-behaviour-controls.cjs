#!/usr/bin/env node
// GIFTED-004E (#48), stage B0: negative controls of the behaviour gate. Each control is one small change of
// game.js / tutorial.js in a temporary copy (exactly one match of its anchor); the gate
// (behaviour-baseline.cjs --check --fail-fast against the committed baseline) must report a difference.
// The table shows which component detected each change first. The positive control (unchanged copy in another
// directory) must be a full GATE PASS on all six components, so neither the copy nor its path creates a difference.
// Usage: node scripts/check-behaviour-controls.cjs [--baseline=docs/refactor-baseline/behaviour-baseline.json] [--only=<id,…>] [--skip-full-positive]
'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),{spawnSync}=require('child_process');
const REPO=path.join(__dirname,'..');
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;};
const BASELINE=path.resolve(arg('baseline',path.join(REPO,'docs','refactor-baseline','behaviour-baseline.json')));
// [id, area, file, find, replace, components expected to see it (any of them)]
const CONTROLS=[
 ['novice-constant','Новичок','game.js',"let s=c.def.power+cost*1.3+Math.random()*2.5;","let s=c.def.power+cost*1.31+Math.random()*2.5;",['novice']],
 ['novice-dispatch-comment','Новичок (диспетчеризация, обход комментарием)','game.js',"function aiPlan(o){const s=aiStrategy(o);if(s.legacy)return s.plan(o);return s.plan(aiContext(o));}","function aiPlan(o){const s=aiStrategy(o);if(s.legacy)return;return s.plan(aiContext(o));}\n/*\nfunction aiPlan(o){const s=aiStrategy(o);if(s.legacy)return s.plan(o);return s.plan(aiContext(o));}\n*/",['novice']],
 ['novice-threshold','Новичок','game.js',"if(diff<-12)s-=3;","if(diff<-13)s-=3;",['novice']],
 ['tactician-constant','Тактик','game.js',"reduce((s,c)=>s+Math.min(c.def.power,8),0)/8","reduce((s,c)=>s+Math.min(c.def.power,7),0)/8",['ai']],
 ['tactician-uncertainty','Тактик (модель линии)','game.js',"const u=left?1.5+2.4*left+2.5*hidden","const u=left?1.5+2.5*left+2.5*hidden",['ai']],
 ['strategist-seed','Стратег','game.js',"obs.turn*977","obs.turn*978",['ai']],
 ['sandbox-rng','RNG песочницы ИИ','game.js',"Math.imul(n,1664525)+1013904223","Math.imul(n,1664525)+1013904225",['ai']],
 ['match-rng-draw','RNG матча (лишний вызов)','game.js',"const rndOf=a=>a.length?a[Math.floor(Math.random()*a.length)]:null;","const rndOf=a=>a.length?a[Math.floor((Math.random(),Math.random())*a.length)]:null;",['rules','ui','ai','balance']],
 ['initiative-tie','Правило инициативы','game.js',"(Math.random()<.5?'p':'e')","(Math.random()<.5?'e':'p')",['rules','tutorial','ui','ai','balance']],
 ['card-cost','Правило карты (стоимость k1)','game.js',"{id:'k1',f:'kee',name:'Карманник',cost:1,","{id:'k1',f:'kee',name:'Карманник',cost:2,",['rules','ui','ai','balance']],
 ['location-effect','Правило локации (Кузня)','game.js',"onPlay:c=>buff(c,1)","onPlay:c=>buff(c,2)",['rules','ui','ai','balance']],
 // (replaces laneTotal(l,foe)*.05 -> .06: a monotonic rescaling of a tie-breaker, equivalent in every played
 //  scenario; its earlier "detection" came only from the absolute path in the old balance hash)
 ['astro-target','Выбор цели (Астромантка, режим подавления)','game.js',"const w={arena:8,tower:7,","const w={arena:7,tower:8,",['rules','ui','ai','balance']],
 ['tutorial-text','Обучение (текст урока)','tutorial.js',"Выбери Подарочный ящик.","Выбери Подарочный ящик!",['tutorial']],
 ['ui-render','UI стола (разметка)',"game.js","class=\"sc${wp==='e'?' win':''}\"","class=\"sc${wp==='e'?' won':''}\"",['tutorial','ui']],
 ['ui-library','UI библиотеки (текст)','game.js',"Они открываются на ходах 1–3.","Они открываются на ходах 1-3.",['ui']],
];
const only=arg('only',null),list=only?CONTROLS.filter(c=>only.split(',').includes(c[0])):CONTROLS;
const rows=[];let failed=0;
const gate=(root,extra=[])=>spawnSync(process.execPath,[path.join(__dirname,'behaviour-baseline.cjs'),`--check=${BASELINE}`,`--root=${root}`,'--fail-fast',...extra],{encoding:'utf8',maxBuffer:1<<28,timeout:3600000});
const copy=()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'behaviour-control-'));for(const f of ['game.js','tutorial.js'])fs.copyFileSync(path.join(REPO,f),path.join(d,f));return d;};
// Positive control on ALL six components: the unchanged copy lives in a temporary directory (another absolute
// path than the checkout the baseline was written in), so it also proves the gate does not depend on paths.
// It must be a full GATE PASS (exit 0). --skip-full-positive keeps only the fast diagnostic variant (exit 3).
const fullPositive=!process.argv.includes('--skip-full-positive');
{const d=copy(),t=Date.now(),r=gate(d,fullPositive?[]:['--only=novice,rules,tutorial,ui']);
 const ok=fullPositive?(r.status===0&&/GATE PASS: all 6 components/.test(r.stdout)):(r.status===3&&/DIAGNOSTIC ONLY \(partial: novice, rules, tutorial, ui identical/.test(r.stdout));
 rows.push([fullPositive?'positive (unchanged copy in another directory, all 6 components)':'positive (unchanged copy, fast components only — diagnostic)','—',fullPositive?'GATE PASS':'identical (diagnostic)',
  ok?(fullPositive?'GATE PASS, 6/6':'identical, DIAGNOSTIC ONLY'):'DIFFERENT/ERROR: '+(r.stdout+r.stderr).trim().split('\n').pop(),Math.round((Date.now()-t)/1000),ok]);
 if(!ok)failed++;process.stderr.write(`${ok?'PASS    ':'FAIL    '} positive (${Math.round((Date.now()-t)/1000)} s)\n`);fs.rmSync(d,{recursive:true,force:true});}
// For a change seen first by the balance component: confirm a real change of game results — the simulator is
// run on the original and on the changed code at the SAME path, and the game results (whitelist) must differ.
const {simulate}=require('./simulate-balance.cjs'),{BALANCE_FIELDS}=require('./behaviour-baseline.cjs');
async function sameDirBalance(file,src,mutated){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'balance-same-dir-'));for(const f of ['game.js','tutorial.js'])fs.copyFileSync(path.join(REPO,f),path.join(d,f));
 const pick=r=>JSON.stringify(Object.fromEntries(BALANCE_FIELDS.map(k=>[k,r[k]])));
 const ref=JSON.parse(fs.readFileSync(BASELINE,'utf8')).params.balance;
 fs.writeFileSync(path.join(d,file),src);const a=await simulate(path.join(d,'game.js'),ref,20261118);
 fs.writeFileSync(path.join(d,file),mutated);const b=await simulate(path.join(d,'game.js'),ref,20261118);
 fs.rmSync(d,{recursive:true,force:true});
 const wins=r=>Object.entries(r.factions).map(([f,x])=>`${f} ${x.wins}/${x.losses}/${x.draws}`).join(', ');
 return {differs:pick(a)!==pick(b),a:wins(a),b:wins(b)};
}
(async()=>{
for(const [id,area,file,find,repl,expect] of list){
 const d=copy(),f=path.join(d,file),src=fs.readFileSync(f,'utf8'),n=src.split(find).length-1;
 if(n!==1){rows.push([id,area,expect.join('/'),`anchor found ${n} times`,0,false]);failed++;continue;}
 fs.writeFileSync(f,src.replace(find,repl));
 const t=Date.now(),r=gate(d),out=(r.stdout||'').trim();
 const m=/^DIFFERENT: (.*)$/m.exec(out),first=m?m[1].split(' | ')[0].split(/[ :]/)[0]:null;
 let ok=r.status===1&&!!m&&expect.includes(first),note='';
 if(ok&&first==='balance'){const x=await sameDirBalance(file,src,src.replace(find,repl));ok=x.differs;note=` — same path: games ${x.differs?'differ':'IDENTICAL'} (W/L/D ${x.a} → ${x.b})`;}
 rows.push([id,area,expect.join('/'),m?m[1].slice(0,160)+note:`exit ${r.status}: ${(out+(r.stderr||'')).trim().split('\n').pop().slice(0,160)}`,Math.round((Date.now()-t)/1000),ok]);
 if(!ok)failed++;process.stderr.write(`${ok?'DETECTED':'MISSED  '} ${id} (${Math.round((Date.now()-t)/1000)} s)\n`);
 fs.rmSync(d,{recursive:true,force:true});
}
console.log('| Контроль | Область | Ожидаемый компонент | Результат шлюза | с | Итог |\n|---|---|---|---|---|---|');
for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3].replace(/\|/g,'¦')} | ${r[4]} | ${r[5]?'PASS':'FAIL'} |`);
console.log(failed?`FAIL: ${failed} control(s) not as expected`:`PASS: positive control ${fullPositive?'GATE PASS on all 6 components':'identical (diagnostic only)'}, ${list.length}/${list.length} changes detected`);
process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(2);});
