#!/usr/bin/env node
// #96 (UI-CONTRACT): contract proof of the authorised lane status presentation on a given tree, and controls showing
// that the CURRENT modes of scripts/behaviour-semantic.cjs --dual and scripts/check-ru-preservation.cjs layer 2
// refuse everything except that presentation. Read-only (copies into a temp dir). Not UI-A acceptance: no browser,
// no layout, no device — only the contract of the markup, the texts, the accessible name and the inspection.
//
// Contract (per language RU and EN, all three statuses on the same board: own blocked, opponent blocked, rule off):
//  1. the board, mapped by scripts/ui-status-markup.cjs, equals the board rendered by the UNCHANGED UI_HIST code in the
//     same state and language (git objects of 81e3413) — so name, rule, status text, side, duration, lane and every
//     other byte are the historical ones; on code without the new markup this is the identity (0 fragments);
//  2. the accessible name of every status control is «NAME. STATUS» with the historical text of its side;
//  3. inspection: a click on the status control with a playable card selected shows the location with its full status
//     and changes nothing else (board, hand, selection, energy, phase, turn, blocks, journal); the same click on the
//     lane body (control of the test) does place the card.
// --controls <fixture>: mutations of the fixture (the WIP status code) must each be refused, for its stated reason,
// by the contract above and/or the current modes of B0 dual and RU layer 2; the unmodified fixture must pass.
// --integrity <fixture>: missing/substituted UI_HIST, a substituted RU base, failed runs and a wrong status all end
// non-zero in both tools (historical and current mode); only exact sources are accepted.
// Usage: node scripts/check-status-contract.cjs [root] [--controls | --integrity] [--base-dir=<dir with the 4 RU base files>]
'use strict';
const fs=require('fs'),os=require('os'),path=require('path');
const M=require('./ui-status-markup.cjs'),RU=require('./check-ru-preservation.cjs'),SEM=require('./behaviour-semantic.cjs');
const REPO=path.join(__dirname,'..');
const args=process.argv.slice(2),root=path.resolve(args.find(a=>!a.startsWith('--'))||REPO);
const baseDir=(args.find(a=>a.startsWith('--base-dir='))||'').slice(11)||null;
const LANGS={ru:{navigator:{language:'ru-RU',languages:['ru-RU']},withEn:false},en:{navigator:{language:'en-US',languages:['en-US']},withEn:true}};
const read=(dir,f)=>fs.existsSync(path.join(dir,f))?fs.readFileSync(path.join(dir,f),'utf8'):'';
function boardRun(src,lang){
 const c=RU.context(src,{seed:4242,navigator:LANGS[lang].navigator});
 c.run("FAST=true");c.flush();
 c.run("newGame('eng');G.locs=LOCS.slice(0,3);G.locRev=[true,true,true];G.turn=3;G.spent={p:0,e:0};G.phase='plan';"+
  "G.blockedUntil.p[0]=G.turn;G.blockedUntil.e[1]=G.turn;G.locDisabledUntil[2]=G.turn;"+
  "G.hand.p=[inst(CARDS.find(d=>d.id==='e1'),'p')];G.sel=G.hand.p[0].uid;G.info=null;render()");
 return c;
}
const board=c=>c.run("document.getElementById('board').innerHTML");
const state=c=>c.run("JSON.stringify({board:G.board,hand:G.hand,sel:G.sel,spent:G.spent,phase:G.phase,turn:G.turn,blocked:G.blockedUntil,off:G.locDisabledUntil,log:logLines})");
function contract(dir,hist){
 const res=[];const ok=(c,m)=>res.push([c?'PASS':'FAIL',m]);
 for(const lang of ['ru','en']){
  const src=(LANGS[lang].withEn?read(dir,'locales/en.js')+'\n':'')+read(dir,'tutorial.js')+'\n'+read(dir,'game.js');
  const hsrc=(LANGS[lang].withEn?hist['locales/en.js']+'\n':'')+hist['tutorial.js']+'\n'+hist['game.js'];
  let c,h;try{c=boardRun(src,lang);h=boardRun(hsrc,lang);}catch(e){ok(false,`${lang}: session failed: ${e.message}`);continue;}
  const m=M.toHistorical(board(c),lang),want=board(h);
  ok(!m.errors.length,`${lang}: status markup accepted by the mapping${m.errors.length?' — '+m.errors[0]:''} (fragments: ${m.mapped.map(x=>x.lane+':'+x.side).join(', ')||'none — historical presentation'})`);
  ok(m.html===want,`${lang}: mapped board = board of the unchanged UI_HIST in the same state and language${m.html===want?'':' — differs'}`);
  ok(m.mapped.length===0||JSON.stringify(m.mapped.map(x=>x.lane+':'+x.side))===JSON.stringify(['0:own','1:foe','2:off']),`${lang}: sides on the real lanes (0 own, 1 foe, 2 off)`);
  for(const [l,side] of [[0,'own'],[1,'foe'],[2,'off']]){
   const t=M.TEXTS[lang][M.SIDES[side].key];
   if(!m.mapped.length){ok(want.includes(`<br>${t}</div>`)&&board(c).includes(`<br>${t}</div>`),`${lang} lane ${l}: historical status line «${t}» (no new markup on this code)`);continue;}
   const name=(new RegExp(`aria-label="([^"]*)\\. ${t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}"`).exec(board(c))||[])[1];
   ok(!!name,`${lang} lane ${l}: accessible name «${name}. ${t}»`);
   const before=state(c),rng=c.run('0'),info0=c.run('G.info');
   c.fire('board','click',{target:RU.target({'.loc-status':{dataset:{l:String(l)}},'.lane':{dataset:{l}},'.loc':{dataset:{l}}})});
   const info=c.run('G.info')||'';
   ok(info.includes(t)&&info.includes(name||'\u0000'),`${lang} lane ${l}: inspection shows the location and «${t}»`);
   ok(state(c)===before,`${lang} lane ${l}: inspection changes nothing else (board, hand, selection, energy, phase, journal)`);
   c.run('G.info=null;render()');}
  if(m.mapped.length){const before=state(c);c.fire('board','click',{target:RU.target({'.lane':{dataset:{l:2}}})});
   ok(state(c)!==before,`${lang}: control — the same click on the lane body of the playable lane 2 does play the card`);}
 }
 return res;
}
// The assertion map (docs/ui-2.0/status-mapping-assertion-map.json): every entry names a ledger entry that exists with
// the same status and target (the ledger is not changed: no REPLACE / RETIRE), and both its checks name existing modes.
function validateMap(){
 const e=[];let map,L;
 try{map=JSON.parse(fs.readFileSync(path.join(REPO,'docs/ui-2.0/status-mapping-assertion-map.json'),'utf8'));L=JSON.parse(fs.readFileSync(path.join(REPO,'docs/ui-2.0/assertion-ledger.json'),'utf8'));}catch(x){return ['map or ledger not readable: '+x.message];}
 const by=new Map(L.entries.map(x=>[x.id,x]));
 if(map.kind!=='gifted-status-mapping-assertion-map'||!Array.isArray(map.entries)||!map.entries.length)e.push('map kind/entries');
 for(const x of map.entries||[]){const l=by.get(x.id);
  if(!l){e.push(x.id+': not in the ledger');continue;}
  if(l.status!==x.ledgerStatus||l.target!==x.ledgerTarget||l.text!==x.assertion)e.push(x.id+': status/target/assertion differ from the ledger');
  if(['REPLACE','RETIRE'].includes(x.ledgerStatus))e.push(x.id+': '+x.ledgerStatus);
  if(!/behaviour-semantic\.cjs --dual → HISTORICAL MODE|check-ru-preservation\.cjs --historical/.test(x.historical||''))e.push(x.id+': no historical check');
  if(!/behaviour-semantic\.cjs --dual → CURRENT MODE|check-ru-preservation\.cjs \[root\]/.test(x.current||''))e.push(x.id+': no current check');}
 if(L.summary&&(L.summary.REPLACE||L.summary.RETIRE))e.push('ledger has REPLACE/RETIRE');
 return e;
}
function histFiles(){const h={};for(const f of ['game.js','tutorial.js','locales/en.js'])h[f]=M.gitShow(REPO,M.UI_HIST,f);return h;}
async function currentModes(dir,base){
 const out=[];
 const map=d=>M.mapSnapshot(d,'ru');const {ref}=(()=>{const B=require('./behaviour-baseline.cjs');return {ref:JSON.parse(fs.readFileSync(path.join(REPO,'docs/refactor-baseline/behaviour-baseline.json'),'utf8')),B};})();
 try{const td=await SEM.tutorialComponent(dir,'dual',{map}),ud=await SEM.uiComponent(dir,'dual',{map});
  const e=[...td.mapErr,...ud.mapErr];
  out.push(['B0 dual current',!e.length&&td.v1m===ref.components.tutorial.sha256&&ud.v1m===ref.components.ui.sha256,e[0]||(ud.v1m===ref.components.ui.sha256&&td.v1m===ref.components.tutorial.sha256?'= approved after mapping':'B0 v1 after mapping ≠ approved')]);}
 catch(x){out.push(['B0 dual current',false,'run failed: '+x.message]);}
 try{const r=await RU.check(dir,base,'current');const l2=r.fails.filter(f=>f.startsWith('layer 2'));
  out.push(['RU layer 2 current',!l2.length,l2[0]||`${r.info.rawDiff} raw steps explained`]);
  const l1=r.fails.filter(f=>f.startsWith('layer 1')&&!/Посмотреть игровой стол|Вернуться к выбору/.test(f));
  out.push(['RU layer 1 (except the two #95 labels)',!l1.length,l1[0]||'ok']);}
 catch(x){out.push(['RU layer 2 current',false,'run failed: '+x.message]);}
 return out;
}
const MUT=[
 // [name, from, to, reasons (substring of a failing line, any of)]
 ['own mark shows the opponent glyph',"${blocked?'⛔▾':foeBlocked?'⛔▴':'⏸'}","${blocked?'⛔▴':foeBlocked?'⛔▴':'⏸'}",['glyph']],
 ['button side class swapped (own → foe)',"<button type=\"button\" class=\"ln loc-status ${blocked?'st-own'","<button type=\"button\" class=\"ln loc-status ${blocked?'st-foe'",['side mark']],
 ['accessible name without the location name','aria-label="${locName(L)}. ${status}"','aria-label="${status}"',['accessible name']],
 ['accessible name of a wrong location','aria-label="${locName(L)}. ${status}"','aria-label="${locName(loc((l+1)%3))}. ${status}"',['accessible name','differs']],
 ['status of the other side (own ↔ foe texts)',"return blocked?tx('lane.blocked.p','⛔ Ты не можешь играть здесь в этом ходу.'):foeBlocked?tx('lane.blocked.e','⛔ Соперник не может играть здесь в этом ходу.')","return blocked?tx('lane.blocked.e','⛔ Соперник не может играть здесь в этом ходу.'):foeBlocked?tx('lane.blocked.p','⛔ Ты не можешь играть здесь в этом ходу.')",['accessible name']],
 ['duration changed («на следующем ходу»)',"tx('lane.blocked.p','⛔ Ты не можешь играть здесь в этом ходу.')","tx('lane.blocked.p','⛔ Ты не можешь играть здесь на следующем ходу.')",['accessible name','layer 1']],
 ['message key shown instead of the text',"tx('lane.suppressed','⏸ Правило отключено на этот ход.')","'lane.suppressed'",['accessible name','layer 1']],
 ['status dropped (old name, no status line)',"${status?`<span class=\"st-mark","${false&&status?`<span class=\"st-mark",['differs','status line']],
 ['status on a wrong lane (data-l + 1)','data-l="${l}" aria-hidden="true"','data-l="${(l+1)%3}" aria-hidden="true"',['data-l']],
 ['foreign DOM change (attribute on the rule)','<div class="lt">${L?locText(L)','<div class="lt" title="">${L?locText(L)',['differs']],
 ['foreign state change in render','const status=laneStatusText(l);','const status=laneStatusText(l);if(status)G.flagged=true;',['differs','unknown field','B0 v1 after mapping']],
 ['inspection plays the card (status handler removed)',"const st=e.target.closest('.loc-status');if(st){G.info=locInspect(+st.dataset.l);render();return;}",'',['inspection']],
 ['inspection clears the selection',"if(st){G.info=locInspect(+st.dataset.l);render();return;}","if(st){G.sel=null;G.info=locInspect(+st.dataset.l);render();return;}",['changes nothing else']],
 ['inspection without the status text',"return `<b>${L.icon} ${locName(L)}</b><br>${locText(L)}${st?'<br>'+st:''}`;","return `<b>${L.icon} ${locName(L)}</b><br>${locText(L)}`;",['inspection shows']],
 ['handler messages swapped (cannot play ↔ no energy)',"G.info=tx('info.cantPlay','Сюда сейчас нельзя сыграть карту.');render();return;}\n   if(effCost('p',sel)>G.turn-G.spent.p){G.info=tx('info.noEnergy','Не хватает энергии ⚡')","G.info=tx('info.noEnergy','Не хватает энергии ⚡');render();return;}\n   if(effCost('p',sel)>G.turn-G.spent.p){G.info=tx('info.cantPlay','Сюда сейчас нельзя сыграть карту.')",['differs']],
];
const copyTree=(src,dst)=>{for(const f of ['game.js','tutorial.js','index.html','manifest.json','locales/en.js','styles.css']){if(!fs.existsSync(path.join(src,f)))continue;fs.mkdirSync(path.dirname(path.join(dst,f)),{recursive:true});fs.copyFileSync(path.join(src,f),path.join(dst,f));}};
// --integrity: missing or substituted historical sources, references and failed runs end non-zero (never a PASS).
function integrity(fixture){
 const {spawnSync}=require('child_process');const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'status-integrity-'));const rows=[];
 const run=(script,a,env={})=>{const r=spawnSync(process.execPath,[path.join(__dirname,script),...a],{encoding:'utf8',maxBuffer:1<<28,timeout:600000,env:{...process.env,...env}});return {status:r.status,out:((r.stdout||'')+(r.stderr||'')).trim().split('\n').filter(Boolean).pop()||''};};
 const t=(name,r,want)=>rows.push([name,(want==='nonzero'?r.status!==0:r.status===want)?'OK':'WRONG',`exit ${r.status}: ${r.out.slice(0,200)}`]);
 try{
  const emptyGit=path.join(tmp,'empty.git');require('child_process').execFileSync('git',['init','-q','--bare',emptyGit]);
  const hist=path.join(tmp,'hist');for(const f of ['game.js','tutorial.js','index.html','manifest.json','locales/en.js','styles.css']){fs.mkdirSync(path.dirname(path.join(hist,f)),{recursive:true});fs.writeFileSync(path.join(hist,f),M.gitShow(REPO,M.UI_HIST,f));}
  t('B0 dual: --hist-root = exact UI_HIST copy',run('behaviour-semantic.cjs',['--dual',`--hist-root=${hist}`]),0);
  const tam=path.join(tmp,'tam');copyTree(hist,tam);fs.appendFileSync(path.join(tam,'game.js'),'\n');
  t('B0 dual: --hist-root with a changed game.js (substituted historical reference)',run('behaviour-semantic.cjs',['--dual',`--hist-root=${tam}`]),2);
  const mis=path.join(tmp,'mis');copyTree(hist,mis);fs.rmSync(path.join(mis,'tutorial.js'));
  t('B0 dual: --hist-root with a missing file',run('behaviour-semantic.cjs',['--dual',`--hist-root=${mis}`]),2);
  t('B0 dual: UI_HIST absent from git objects',run('behaviour-semantic.cjs',['--dual'],{GIT_DIR:emptyGit}),2);
  const brk=path.join(tmp,'brk');copyTree(fixture,brk);fs.writeFileSync(path.join(brk,'game.js'),fs.readFileSync(path.join(brk,'game.js'),'utf8').replace('function render(){','function render(){if(G&&G.turn>=3)throw Error("broken");'));
  t('B0 dual: current code whose run fails (incomplete test)',run('behaviour-semantic.cjs',['--dual',`--root=${brk}`]),'nonzero');
  const gly=path.join(tmp,'gly');copyTree(fixture,gly);fs.writeFileSync(path.join(gly,'game.js'),fs.readFileSync(path.join(gly,'game.js'),'utf8').split("${blocked?'⛔▾':").join("${blocked?'⛔▴':"));
  t('B0 dual: current code with a wrong status glyph',run('behaviour-semantic.cjs',['--dual',`--root=${gly}`]),1);
  t('RU historical: UI_HIST from git objects',run('check-ru-preservation.cjs',['--historical',...(baseDir?[`--base-dir=${baseDir}`]:[])]),0);
  t('RU historical: a root that is not UI_HIST',run('check-ru-preservation.cjs',[tam,'--historical',...(baseDir?[`--base-dir=${baseDir}`]:[])]),2);
  t('RU historical: UI_HIST absent from git objects',run('check-ru-preservation.cjs',['--historical',...(baseDir?[`--base-dir=${baseDir}`]:[])],{GIT_DIR:emptyGit}),'nonzero');
  const b=path.join(tmp,'base');fs.mkdirSync(b);for(const f of RU.FILES)fs.writeFileSync(path.join(b,f),RU.readBase(REPO,baseDir)[f]);
  fs.writeFileSync(path.join(b,'game.js'),fs.readFileSync(path.join(b,'game.js'),'utf8').replace('⛔ Ты не можешь играть здесь в этом ходу.','⛔ Ты не можешь играть здесь на следующем ходу.'));
  t('RU current: substituted base (expected texts would follow it)',run('check-ru-preservation.cjs',[fixture,`--base-dir=${b}`]),'nonzero');
  t('RU current: current code whose run fails',run('check-ru-preservation.cjs',[brk,...(baseDir?[`--base-dir=${baseDir}`]:[])]),1);
  t('RU current: wrong status glyph',run('check-ru-preservation.cjs',[gly,...(baseDir?[`--base-dir=${baseDir}`]:[])]),1);
  t('status contract: UI_HIST absent from git objects',run('check-status-contract.cjs',[fixture,...(baseDir?[`--base-dir=${baseDir}`]:[])],{GIT_DIR:emptyGit}),2);
  {const src=RU.readBase(REPO,baseDir)['game.js'];const e=M.verifyTexts({ruBaseGame:src.replace("'⏸ Правило отключено на этот ход.'","'⏸ Правило выключено.'"),enHist:M.gitShow(REPO,M.UI_HIST,'locales/en.js').replace('The rule is disabled this turn.','Rule off.')});
   rows.push(['expected texts: a source without them is refused (not taken from the code under test)',e.length===2?'OK':'WRONG',e.join('; ').slice(0,200)]);}
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
 console.log('| Integrity case | Result | Detail |\n|---|---|---|');for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${r[2].replace(/\|/g,'\\|')} |`);
 const bad=rows.filter(r=>r[1]!=='OK');if(bad.length){console.error(`FAIL: ${bad.length} integrity case(s) wrong`);process.exit(1);}
 console.log(`PASS: ${rows.length}/${rows.length} integrity cases`);
}
(async()=>{
 let hist,base;
 try{hist=histFiles();}catch(e){console.error('INTEGRITY FAIL: UI_HIST not available in git objects: '+e.message.split('\n')[0]);process.exit(2);}
 try{base=RU.readBase(REPO,baseDir);}catch(e){console.error('INTEGRITY FAIL: '+e.message);process.exit(2);}
 {const ve=M.verifyTexts({ruBaseGame:base['game.js'],enHist:hist['locales/en.js']}),bad=M.selfTest().filter(r=>!r[2]);
  if(ve.length||bad.length){console.error('INTEGRITY FAIL: '+[...ve,...bad.map(r=>'self-test '+r[0])].join('; '));process.exit(2);}}
 if(args.includes('--integrity'))return integrity(root);
 if(!args.includes('--controls')){
  const r=contract(root,hist);console.log(`Status contract on ${root}`);for(const [s,m] of r)console.log(`  ${s} ${m}`);
  const cm=await currentModes(root,base);for(const [n,okk,d] of cm)console.log(`  ${okk?'PASS':'FAIL'} ${n}: ${d}`);
  const vm_=validateMap();cm.push(['assertion map',!vm_.length,vm_[0]||'17 entries match the ledger, each with a historical and a current check']);console.log(`  ${vm_.length?'FAIL':'PASS'} assertion map: ${vm_[0]||'entries match the ledger (no REPLACE/RETIRE), each with a historical and a current check'}`);
  const bad=r.filter(x=>x[0]==='FAIL').length+cm.filter(x=>!x[1]).length;
  if(bad){console.error(`FAIL: ${bad} check(s)`);process.exit(1);}console.log('PASS: status contract (diagnostic — not UI-A acceptance)');return;}
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'status-contract-'));const rows=[];
 try{
  const pos=path.join(tmp,'pos');copyTree(root,pos);
  const pr=contract(pos,hist),pc=await currentModes(pos,base);const pf=[...pr.filter(x=>x[0]==='FAIL').map(x=>x[1]),...pc.filter(x=>!x[1]).map(x=>x[0]+': '+x[2])];
  const markup=pr.some(x=>/fragments: 0:own/.test(x[1]));
  rows.push(['positive: unmodified fixture',!pf.length&&markup?'PASS':'FAIL',pf[0]||(markup?'contract and both current modes pass':'the fixture has no authorised status markup')]);
  for(const [name,from,to,reasons] of MUT){
   const d=path.join(tmp,'m'+rows.length);copyTree(root,d);const g=read(d,'game.js'),n=g.split(from).length-1;
   if(n<1){rows.push([name,'FAIL',`anchor not found in game.js`]);continue;}
   fs.writeFileSync(path.join(d,'game.js'),g.split(from).join(to));
   const r=contract(d,hist),cm=await currentModes(d,base);
   const fails=[...r.filter(x=>x[0]==='FAIL').map(x=>x[1]),...cm.filter(x=>!x[1]).map(x=>x[0]+': '+x[2])];
   const hit=fails.length&&reasons.some(s=>fails.some(f=>f.includes(s)));
   rows.push([name,hit?'DETECTED':'FAIL',fails.length?(hit?'':'missing reason ['+reasons.join(' | ')+'] — got: ')+fails.slice(0,2).join(' || '):'mutation passed']);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
 console.log('| Control | Result | Reason |\n|---|---|---|');for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${r[2].replace(/\|/g,'\\|').replace(/\n/g,' ').slice(0,260)} |`);
 const bad=rows.filter((r,i)=>i===0?r[1]!=='PASS':r[1]!=='DETECTED');
 if(bad.length){console.error(`FAIL: ${bad.length} control(s) not as expected`);process.exit(1);}
 console.log(`PASS: positive fixture and ${rows.length-1}/${MUT.length} mutations refused for the stated reasons`);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
