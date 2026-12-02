#!/usr/bin/env node
// UI 2.0 P0 (#89): positive and negative controls of B0-S (scripts/behaviour-semantic.cjs) and UI-C level 1
// (scripts/check-ui-contract.cjs). Each negative control is one small change of game.js / tutorial.js in a temporary
// copy (its anchor must match exactly once). Every control names the detectors that MUST see it:
//   S:<a|b…>       the B0-S gate (--check against the candidate, --fail-fast) reports one of these components DIFFERENT
//                  (fail-fast: the first differing component in ORDER is the one named)
//   UIC:<id>       UI-C level 1 fails that contract item
//   RU             the RU text preservation check (scripts/check-ru-preservation.cjs, base 7934730) fails
// and, for presentation-only controls, `S=` — B0-S must stay IDENTICAL (the change is not semantic, so the semantic
// contract must not report it; it is the UI/text layer that must). Read-only for the repository.
// Usage: node scripts/check-semantic-controls.cjs [--baseline=docs/ui-2.0/semantic-baseline.json] [--only=<id,…>] [--with-ai]
//   --with-ai  also runs the four controls only the ai component can see (fail-fast B0 bridge; minutes each)
'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),{spawnSync}=require('child_process');
const REPO=path.join(__dirname,'..');
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;};
const BASELINE=path.resolve(arg('baseline',path.join(REPO,'docs','ui-2.0','semantic-baseline.json')));
const FAST='novice,rules-S,tutorial-S,ui-S,progress';
// [id, area, file, find, replace, detectors]
const C=[
 // --- the 12 semantic B0 controls (scripts/check-behaviour-controls.cjs), same anchors ---
 ['novice-constant','Новичок','game.js',"let s=c.def.power+cost*1.3+Math.random()*2.5;","let s=c.def.power+cost*1.31+Math.random()*2.5;",['S:novice']],
 ['novice-dispatch-comment','Новичок (обход комментарием)','game.js',"function aiPlan(o){const s=aiStrategy(o);if(s.legacy)return s.plan(o);return s.plan(aiContext(o));}","function aiPlan(o){const s=aiStrategy(o);if(s.legacy)return;return s.plan(aiContext(o));}\n/*\nfunction aiPlan(o){const s=aiStrategy(o);if(s.legacy)return s.plan(o);return s.plan(aiContext(o));}\n*/",['S:novice']],
 ['novice-threshold','Новичок','game.js',"if(diff<-12)s-=3;","if(diff<-13)s-=3;",['S:novice']],
 ['tactician-constant','Тактик','game.js',"reduce((s,c)=>s+Math.min(c.def.power,8),0)/8","reduce((s,c)=>s+Math.min(c.def.power,7),0)/8",['S:ai'],'ai'],
 ['tactician-uncertainty','Тактик (модель линии)','game.js',"const u=left?1.5+2.4*left+2.5*hidden","const u=left?1.5+2.5*left+2.5*hidden",['S:ai'],'ai'],
 ['strategist-seed','Стратег','game.js',"obs.turn*977","obs.turn*978",['S:ai'],'ai'],
 ['sandbox-rng','RNG песочницы ИИ','game.js',"Math.imul(n,1664525)+1013904223","Math.imul(n,1664525)+1013904225",['S:ai'],'ai'],
 ['match-rng-draw','RNG матча (лишний вызов)','game.js',"const rndOf=a=>a.length?a[Math.floor(rand()*a.length)]:null;","const rndOf=a=>a.length?a[Math.floor((rand(),rand())*a.length)]:null;",['S:rules-S']],
 ['initiative-tie','Правило инициативы','game.js',"(rand()<.5?'p':'e')","(rand()<.5?'e':'p')",['S:rules-S']],
 ['card-cost','Правило карты (стоимость k1)','game.js',"{id:'k1',f:'kee',name:'Карманник',cost:1,","{id:'k1',f:'kee',name:'Карманник',cost:2,",['S:rules-S']],
 ['location-effect','Правило локации (Кузня)','game.js',"onPlay:c=>buff(c,1)","onPlay:c=>buff(c,2)",['S:rules-S']],
 ['astro-target','Выбор цели (Астромантка)','game.js',"const w={arena:8,tower:7,","const w={arena:7,tower:8,",['S:rules-S']],
 // --- the 3 presentation B0 controls: not semantic (B0-S identical), caught by the UI/text layer ---
 ['tutorial-text','Текст урока','tutorial.js',"Выбери Подарочный ящик.","Выбери Подарочный ящик!",['S=','RU']],
 ['ui-render','Разметка счёта линии','game.js',"class=\"sc${wp==='e'?' win':''}\"","class=\"sc${wp==='e'?' won':''}\"",['S=','UIC:UIC-LEADER']],
 ['ui-library','Текст библиотеки','game.js',"Они открываются на ходах 1–3.","Они открываются на ходах 1-3.",['S=','RU']],
 // --- new controls of P0 (UI-00 §6.2–6.3) ---
 ['render-rng','Отрисовка расходует RNG матча','game.js',"$('end').disabled=G.phase!=='plan';","rand();$('end').disabled=G.phase!=='plan';",['S:ui-S']],
 ['render-mutates-G','Отрисовка меняет состояние (порядок руки)','game.js',"$('end').disabled=G.phase!=='plan';","if(G.phase==='plan'&&G.hand.p.length>1)G.hand.p.reverse();$('end').disabled=G.phase!=='plan';",['S:tutorial-S|ui-S']],
 ['selection-not-reset','Выбор не сбрасывается при раскрытии','game.js',"G.phase='reveal';G.sel=null;","G.phase='reveal';",['S=','UIC:UIC-SELECT']],
 ['end-reentrancy','Повторное раскрытие не блокируется','game.js',"async function endTurn(){if(aiWorldRefusesAsync())return;\n if(G.phase!=='plan')return;","async function endTurn(){if(aiWorldRefusesAsync())return;\n",['S:tutorial-S|ui-S|progress','UIC:UIC-END']],
 ['hint-progression','Подсказки обучения (шаг после возврата)','game.js',"else if(event==='undo'&&tutorialStep===2)tutorialStep=3;","else if(event==='undo'&&tutorialStep===2)tutorialStep=4;",['UIC:UIC-HINTS']],
 ['hidden-hand-leak','Утечка скрытой руки соперника','game.js',"G.hand.e.map((_,i)=>'<i class=\"card-back\" style=","G.hand.e.map((_,i)=>'<i class=\"card-back\" title=\"'+cardName(_.def)+'\" style=",['S=','UIC:UIC-HIDDEN-HAND']],
 ['progress-lang-clears','Смена языка стирает прогресс','game.js',"if(save)try{localStorage.setItem(LANG_KEY,code);}catch{}","if(save)try{localStorage.removeItem('tutorialCompleted');localStorage.setItem(LANG_KEY,code);}catch{}",['S:progress']],
 ['progress-key','Ключ прогресса урока переименован','tutorial.js',"localStorage.setItem('tutorialCompleted','true')","localStorage.setItem('tutorialDone','true')",['S:tutorial-S|progress']],
 ['stale-reveal','Старое раскрытие трогает новый матч','game.js',"matchView.changed();await sleep(650);if(G!==session)return;","matchView.changed();await sleep(650);",['S:progress']],
 ['journal-key','Журнал: другой ключ, тот же русский текст','game.js',"say(first==='p'?tx('log.first.p',","say(first==='p'?tx('log.first.e',",['S:rules-S']],
 ['journal-mask','Журнал: Шпион раскрывает скрытую карту','game.js',"{card:c.owner==='p'?cardName(s.def):'?'}","{card:cardName(s.def)}",['S:rules-S|tutorial-S|ui-S|progress']],
 ['tutorial-error-key','Ошибка урока: другой ключ','tutorial.js',"tutorialState.error=tx('tut.err.play'","tutorialState.error=tx('tut.err.action'",['S:tutorial-S']],
 ['astro-auto','Выбор Астромантки решается без игрока','game.js',"astroChoice={kind,title,cards,resolve,optional};","resolve(cards[0]);return;astroChoice={kind,title,cards,resolve,optional};",['S:ui-S']],
];
const withAi=process.argv.includes('--with-ai'),only=arg('only',null);
const list=C.filter(c=>only?only.split(',').includes(c[0]):(withAi||c[6]!=='ai'));
const node=(script,args,timeout=3600000)=>spawnSync(process.execPath,[path.join(__dirname,script),...args],{encoding:'utf8',maxBuffer:1<<28,timeout});
const copy=()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'semantic-control-'));
 for(const f of ['game.js','tutorial.js'])fs.copyFileSync(path.join(REPO,f),path.join(d,f));
 for(const f of ['index.html','manifest.json'])fs.copyFileSync(path.join(REPO,f),path.join(d,f));
 fs.mkdirSync(path.join(d,'locales'));fs.copyFileSync(path.join(REPO,'locales','en.js'),path.join(d,'locales','en.js'));return d;};
// the RU base (main 7934730, pinned SHA-256 inside check-ru-preservation) taken once from the git objects
const RU_BASE=fs.mkdtempSync(path.join(os.tmpdir(),'semantic-ru-base-'));
for(const f of ['game.js','tutorial.js','index.html','manifest.json'])fs.writeFileSync(path.join(RU_BASE,f),spawnSync('git',['-C',REPO,'show',`7934730eef32777f11c5a6008b7ab80338d0ad3b:${f}`],{encoding:'utf8',maxBuffer:1<<26}).stdout);
process.on('exit',()=>fs.rmSync(RU_BASE,{recursive:true,force:true}));
const S=(d,comps)=>{const r=node('behaviour-semantic.cjs',[`--check=${BASELINE}`,`--root=${d}`,`--only=${comps}`,'--fail-fast']);
 const diff=/^DIFFERENT: (.*)$/m.exec(r.stdout||'');return {status:r.status,diff:diff?diff[1].split(', '):[],tail:((r.stdout||'')+(r.stderr||'')).trim().split('\n').pop()};};
const UIC=d=>{const r=node('check-ui-contract.cjs',[d,'--json'],600000);let j=null;try{j=JSON.parse(r.stdout.slice(0,r.stdout.lastIndexOf('}')+1));}catch{}
 const failed=j?Object.entries(j.by).filter(([,v])=>v.fail).map(([k])=>k):[];
 const missing=['UIC-HIDDEN-HAND','UIC-NUMBERS','UIC-LEADER','UIC-END','UIC-SELECT','UIC-UNDO','UIC-CHOICE','UIC-HINTS','UIC-LANG','UIC-RESULT'].filter(k=>j&&(!j.by[k]||!j.by[k].pass));
 return {status:r.status,failed:[...failed,...missing.map(k=>k+'(never)')],err:j?'':((r.stderr||'').trim().split('\n').pop()||'').slice(0,120)};};
const RU=d=>{const r=node('check-ru-preservation.cjs',[d,`--base-dir=${RU_BASE}`],600000);return {status:r.status,tail:((r.stdout||'')+(r.stderr||'')).trim().split('\n').pop()};};
if(!fs.existsSync(BASELINE)){console.error('no B0-S candidate at '+BASELINE+' (write one with behaviour-semantic.cjs --write)');process.exit(2);}
const rows=[];let failed=0;
// Positive control: unchanged copy in another directory — B0-S fast components identical (diagnostic exit 3, the
// full gate is run separately), UI-C PASS, RU preservation PASS.
{const d=copy(),t=Date.now(),s=S(d,FAST),u=UIC(d),r=RU(d);
 const ok=s.status===3&&u.status===0&&r.status===0;
 rows.push(['positive','копия без изменений в другом каталоге','S identical, UI-C PASS, RU PASS',`S exit ${s.status} (${s.tail.slice(0,60)}); UI-C exit ${u.status}; RU exit ${r.status}`,Math.round((Date.now()-t)/1000),ok]);
 if(!ok)failed++;process.stderr.write(`${ok?'PASS    ':'FAIL    '} positive\n`);fs.rmSync(d,{recursive:true,force:true});}
for(const [id,area,file,find,repl,det,kind] of list){
 const d=copy(),f=path.join(d,file),src=fs.readFileSync(f,'utf8'),n=src.split(find).length-1,t=Date.now();
 if(n!==1){rows.push([id,area,det.join(' '),`anchor found ${n} times`,0,false]);failed++;fs.rmSync(d,{recursive:true,force:true});continue;}
 fs.writeFileSync(f,src.replace(find,repl));
 const need=c=>det.some(x=>x.startsWith(c));const got=[];let ok=true;
 if(need('S')){const comps=kind==='ai'?'ai':FAST,s=S(d,comps);
  if(det.includes('S=')){const same=s.status===3;ok=ok&&same;got.push(same?'S identical':'S DIFFERENT '+s.diff.join(',')+' (exit '+s.status+')');}
  // 'S:a|b': any of these components (the gate runs with --fail-fast, so it names the first component that differs)
  for(const x of det.filter(x=>x.startsWith('S:'))){const c=x.slice(2).split('|'),seen=s.diff.filter(d=>c.includes(d)),hit=s.status===1&&seen.length>0;ok=ok&&hit;got.push(hit?'S '+seen.join(',')+' DIFFERENT':`S ${c.join('|')} NOT seen (exit ${s.status}; ${s.diff.join(',')||s.tail.slice(0,80)})`);}}
 if(need('UIC')){const u=UIC(d);for(const x of det.filter(x=>x.startsWith('UIC:'))){const c=x.slice(4),hit=u.status!==0&&u.failed.some(y=>y.startsWith(c));ok=ok&&hit;
   got.push(hit?'UI-C '+c+' FAIL':`UI-C ${c} NOT seen (exit ${u.status}; ${u.failed.join(',')||u.err})`);}}
 if(need('RU')){const r=RU(d),hit=r.status!==0;ok=ok&&hit;got.push(hit?'RU FAIL':'RU NOT seen');}
 rows.push([id,area,det.join(' '),got.join('; '),Math.round((Date.now()-t)/1000),ok]);
 if(!ok)failed++;process.stderr.write(`${ok?'DETECTED':'MISSED  '} ${id} (${Math.round((Date.now()-t)/1000)} s)\n`);
 fs.rmSync(d,{recursive:true,force:true});
}
console.log('| Контроль | Область | Обязаны увидеть | Результат | с | Итог |\n|---|---|---|---|---|---|');
for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${r[2]} | ${String(r[3]).replace(/\|/g,'¦')} | ${r[4]} | ${r[5]?'PASS':'FAIL'} |`);
const skipped=C.length-list.length;
console.log(failed?`FAIL: ${failed} control(s) not as expected`:`PASS: positive control + ${list.length}/${list.length} changes as expected${skipped&&!only?` (${skipped} ai-only controls not run: --with-ai)`:''}`);
process.exit(failed?1:0);
