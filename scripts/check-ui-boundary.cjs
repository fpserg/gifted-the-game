#!/usr/bin/env node
// GIFTED-004E B2 (#48): boundary between the match engine and the UI, and the match lifecycle.
//  1. Structure: the live engine functions contain no rendering, dialog, DOM, timer or UI-state reference
//     (render, openOv, closeOv, $, document, heroPick, splashScreen, renderCoach, setTimeout, astroChoice,
//     HAS_DOM) in executable code (comments and strings blanked). On the code before B2 this fails.
//  2. Ports: without a DOM the engine has the frozen NO_MATCH_VIEW (changed only); with a DOM the UI installs
//     the frozen UI_VIEW (changed, result, chooseCard, chooseLane).
//  3. Contract (spy view): the engine reports every state change, the result with the rules' outcome, asks the
//     view for the human seat's choices (and falls back to aiChoose without them); a blocked end reports too.
//  4. No UI side effects in simulations: with the browser view, nothing of the UI (render, dialogs, result,
//     choices, view calls) runs while an AI sandbox state is active, in Tactician and Strategist matches.
//  5. No hidden information on screen: in plan phase the DOM never shows the opponent's hand or face-down cards.
//  6. Lifecycle: tutorial ↔ normal transitions (start, repeat, leave by menu / dialog / result) leave no match,
//     normal mode and NO_MATCH_HOOKS; a normal match after the lesson has no hooks; resultHome leaves the match.
// Usage: node scripts/check-ui-boundary.cjs
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const {codeOnly}=require('./check-novice-contract.cjs');
const ROOT=path.join(__dirname,'..');
const SRC=fs.readFileSync(path.join(ROOT,'tutorial.js'),'utf8')+'\n'+fs.readFileSync(path.join(ROOT,'game.js'),'utf8');
function dom(){
 const all=new Map();const mk=id=>{const e={id,innerHTML:'',textContent:'',hidden:false,style:{},dataset:{},_c:new Set(),children:[],onclick:null,
  addEventListener(){},querySelector:()=>mk(id+'>q'),querySelectorAll:()=>[],closest:()=>null,append(){},appendChild(x){return x;},remove(){},focus(){},scrollIntoView(){},scrollTo(){},
  setAttribute(){},removeAttribute(){},getAttribute:()=>null,getBoundingClientRect:()=>({left:0,top:0,width:1,height:1}),setPointerCapture(){},releasePointerCapture(){},contains:()=>false};
  e.classList={add:(...x)=>x.forEach(c=>e._c.add(c)),remove:(...x)=>x.forEach(c=>e._c.delete(c)),contains:c=>e._c.has(c),toggle:(c,f)=>{const on=f===undefined?!e._c.has(c):!!f;on?e._c.add(c):e._c.delete(c);return on;}};return e;};
 const get=id=>{if(!all.has(id))all.set(id,mk(id));return all.get(id);};
 return {document:{getElementById:get,querySelectorAll:()=>[],querySelector:()=>null,body:mk('body'),createElement:t=>mk('<'+t+'>'),addEventListener(){},elementFromPoint:()=>null},
  // visible content only: a closed dialog keeps its old HTML in this stub but is hidden by the 'hide' class
  // eWho / pWho show the public hero of each side (faction avatar, known to both players)
  html:()=>[...all.values()].filter(e=>!e.hidden&&!e._c.has('hide')&&!['#eWho','#pWho'].includes('#'+e.id)).map(e=>e.id+':'+e.innerHTML+'|'+e.textContent).join('\n'),get};
}
function boot({withDom=false,seed=7}={}){
 let x=seed>>>0;const math=Object.create(Math);math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
 const timers=[],d=withDom?dom():null;
 const ctx=vm.createContext({console,Math:math,performance,setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},requestAnimationFrame:fn=>timers.push(fn),
  localStorage:{getItem:()=>null,setItem(){},removeItem(){}},...(d?{document:d.document,window:{addEventListener(){},matchMedia:()=>({matches:false})},navigator:{}}:{})});
 vm.runInContext(SRC,ctx);const run=s=>vm.runInContext(s,ctx);
 const flush=()=>{for(let i=0;i<50&&timers.length;i++)timers.splice(0).forEach(f=>f());};
 const settle=async(expr,answer)=>{let done=false,err=null;Promise.resolve(run(expr)).then(()=>done=true,e=>{err=e;done=true;});
  for(let i=0;i<5000&&!done;i++){await new Promise(r=>setImmediate(r));flush();if(answer&&!done)answer();}if(err)throw err;assert(done,'promise did not settle: '+expr);};
 return {run,flush,settle,dom:d};
}
const ENGINE=['newGame','place','unplace','startTurn','endTurn','finish','matchOutcome','chooseAstroCard','chooseAstroLane','revealCard','resolveAstroCard','endOfTurnEffects',
 'sandboxReveal','runAiSandbox','leaveMatch','aiPlan','aiContext','observe','aiChoose'];
const UI=['render(','openOv','closeOv','$(','document','heroPick','splashScreen','renderCoach','setTimeout','astroChoice','HAS_DOM','showMatchResult','UI_VIEW'];
const done=[];
(async()=>{
 // 1. structure
 {const t=boot();for(const f of ENGINE){const code=codeOnly(t.run(`${f}.toString()`));for(const u of UI)assert(!code.includes(u),`engine function ${f} references ${u}`);}
  done.push(`${ENGINE.length} engine functions free of UI references`);}
 // 2. ports
 {const h=boot();assert(h.run('matchView===NO_MATCH_VIEW&&Object.isFrozen(NO_MATCH_VIEW)'),'headless: NO_MATCH_VIEW');
  assert.deepEqual(JSON.parse(h.run('JSON.stringify(Object.keys(NO_MATCH_VIEW))')),['changed']);
  const b=boot({withDom:true});assert(b.run('matchView===UI_VIEW&&Object.isFrozen(UI_VIEW)'),'browser: UI_VIEW');
  assert.deepEqual(JSON.parse(b.run('JSON.stringify(Object.keys(UI_VIEW).sort())')),['changed','chooseCard','chooseLane','result']);
  done.push('ports: NO_MATCH_VIEW headless, UI_VIEW in the browser');}
 // 3. contract with a spy view (headless engine)
 {let seen=false;
  for(const seed of [3,11,29,57]){const t=boot({seed});
   t.run(`globalThis.V=[];matchView=Object.freeze({changed:()=>V.push(['changed',G.phase,G.turn]),result:(o,s,v)=>V.push(['result',JSON.stringify(o.w),o.res,s===G,v===resultViewVersion]),
     chooseCard:(k,ti,cards,opt)=>{V.push(['chooseCard',k,cards.length,opt]);return Promise.resolve(opt?null:cards[0]);},chooseLane:(ti,lanes,opt)=>{V.push(['chooseLane',lanes.length,opt]);return Promise.resolve(opt?null:lanes[0]);}});
     FAST=true;setAiStrategy('p','novice');setAiStrategy('e','novice');newGame('ast');`);
   assert.deepEqual(JSON.parse(t.run('JSON.stringify(V)')),[['changed','plan',1]],'startTurn reports the new turn');
   for(let turn=1;turn<=6;turn++){t.run('V.length=0;aiPlan("p")');await t.settle('endTurn()');
    const v=JSON.parse(t.run('JSON.stringify(V)'));assert.deepEqual(v[0],['changed','reveal',turn],'reveal reported first');
    if(v.some(x=>x[0].startsWith('choose')))seen=true;
    if(turn<6)assert.deepEqual(v[v.length-1],['changed','plan',turn+1],'next turn reported');}
   const last=JSON.parse(t.run('JSON.stringify(V.slice(-2))')),out=JSON.parse(t.run('JSON.stringify(matchOutcome())'));
   assert.deepEqual(last[0],['changed','over',6]);assert.deepEqual(last[1],['result',JSON.stringify(out.w),out.res,true,true],'result with the rules outcome, session and version');}
  assert(seen,'the human Astromancer seat asked the view to choose at least once');
  // without choice methods the human seat falls back to aiChoose
  const t=boot({seed:3});t.run(`globalThis.C=0;matchView=Object.freeze({changed(){},result(){}});FAST=true;newGame('ast');
   const lanes=[0,1,2];globalThis.R=null;chooseAstroLane('x',lanes,'p',l=>l).then(v=>R=v);chooseAstroCard('x',G.hand.p.slice(0,2),'p',null).then(v=>globalThis.R2=v);`);
  await new Promise(r=>setImmediate(r));assert.equal(t.run('R'),2,'no chooseLane: aiChoose picks the best lane');assert(t.run('R2!==undefined&&R2!==null'));
  // blocked end of turn reports
  const b=boot({seed:3});b.run(`globalThis.V=[];matchView=Object.freeze({changed:()=>V.push(G.phase)});FAST=true;newGame('eng',{...tutorialScenario,hooks:{endBlocked:()=>true,opponentTurn(){}}});V.length=0;`);
  await b.settle('endTurn()');assert.deepEqual(JSON.parse(b.run('JSON.stringify(V)')),['plan'],'blocked end: one report, no reveal');
  done.push('engine reports changes, result and human choices through the view; aiChoose fallback; blocked end');}
 // 4. no UI side effects in simulations (browser view installed)
 {for(const [p,e,seed] of [['tactician','strategist',5],['strategist','tactician',6],['strategist','novice',7]]){const t=boot({withDom:true,seed});
   t.run(`globalThis.IN=0;globalThis.BAD=[];const __s=runAiSandbox;runAiSandbox=function(...a){IN++;try{return __s.apply(this,a);}finally{IN--;}};
    for(const n of ['render','openOv','closeOv','showMatchResult','renderCoach','heroPick','splashScreen']){const f=globalThis[n]||eval(n);const w=function(...a){if(IN)BAD.push(n);return f.apply(this,a);};eval(n+'=w');}
    const V=matchView;matchView=Object.freeze(Object.fromEntries(Object.entries(V).map(([k,f])=>[k,(...a)=>{if(IN)BAD.push('view.'+k);return f(...a);}])));
    FAST=true;setAiStrategy('p',${JSON.stringify(p)});setAiStrategy('e',${JSON.stringify(e)});pickedHero='kee';startMatch(false);`);
   for(let turn=1;turn<=6;turn++){t.run('aiPlan("p")');await t.settle('endTurn()',()=>{if(t.run('!!astroChoice'))t.run("finishAstroChoice(astroChoice.kind==='lane'?astroChoice.lanes[0]:astroChoice.cards[0])");});}
   t.flush();assert.equal(t.run('G.phase'),'over');assert(t.run('strategistStats.calls+tacticianStats.calls')>0,'AI sandboxes ran');
   assert.deepEqual(JSON.parse(t.run('JSON.stringify(BAD)')),[],`${p} vs ${e}: UI touched inside an AI sandbox`);}
  done.push('no UI call inside AI sandboxes (T/S, S/T, S/N with the browser view)');}
 // 5. hidden information
 {for(const seed of [1,2,3,4]){const t=boot({withDom:true,seed});t.run("FAST=true;setAiStrategy('e','novice');pickedHero='eng';startMatch(false)");
   for(let turn=1;turn<=5;turn++){t.run('render()');
    const secret=JSON.parse(t.run(`JSON.stringify([...G.hand.e,...G.board.flat().filter(c=>c.owner==='e'&&!c.revealed)].map(c=>[c.def.id,c.def.name]))`));
    const html=t.dom.html(),pub=JSON.parse(t.run('JSON.stringify(Object.values(FACTIONS).map(f=>f.name))'));
    for(const [id,name] of secret){if(pub.includes(name))continue;// a hero card is named like its public faction
     assert(!html.includes(`cards/${id}.`),`opponent card ${id} image visible in plan phase`);assert(!html.includes(name),`opponent card name ${name} visible in plan phase`);}
    
    t.run('aiPlan("p")');await t.settle('endTurn()');}}
  done.push('opponent hand and face-down cards never on screen in plan phase');}
 // 6. lifecycle
 {const t=boot({withDom:true});const st=()=>JSON.parse(t.run("JSON.stringify({g:G===null,mode:gameMode,hooks:matchHooks===NO_MATCH_HOOKS?'none':matchHooks===TUTORIAL_HOOKS?'tutorial':'other'})"));
  const el=id=>t.dom.get(id);
  t.run('FAST=true;Tutorial.start()');assert.deepEqual(st(),{g:false,mode:'tutorial',hooks:'tutorial'});
  t.run('Tutorial.exit()');el('lessonStay').onclick();assert.deepEqual(st(),{g:false,mode:'tutorial',hooks:'tutorial'},'stay in the lesson');
  t.run('Tutorial.exit()');el('lessonLeave').onclick();assert.deepEqual(st(),{g:true,mode:'normal',hooks:'none'},'leave the lesson by the dialog: hooks cleared');
  t.run('Tutorial.start();Tutorial.menu()');assert.deepEqual(st(),{g:true,mode:'normal',hooks:'none'},'menu from the lesson: hooks cleared');
  t.run("pickedHero='ast';startMatch(false)");assert.deepEqual(st(),{g:false,mode:'normal',hooks:'none'},'normal match after the lesson');
  t.run('G.phase="plan"');el('menuBtn').onclick();el('confirmGameHome').onclick();assert.deepEqual(st(),{g:true,mode:'normal',hooks:'none'},'leave a normal match by the menu');
  // lesson to the end: repeat, then home from the final dialog
  t.run('Tutorial.start()');for(let turn=1;turn<=6;turn++){t.run("globalThis.__t=G.hand.p.find(c=>c.def.id===Tutorial.round()[0]);place('p',__t,Tutorial.round()[1])");if(turn===1)t.run("unplace(__t);place('p',__t,Tutorial.round()[1])");await t.settle('endTurn()');t.run('Tutorial.next()');}
  t.flush();el('lessonRepeat').onclick();assert.deepEqual(st(),{g:false,mode:'tutorial',hooks:'tutorial'},'repeat the lesson');
  for(let turn=1;turn<=6;turn++){t.run("globalThis.__t=G.hand.p.find(c=>c.def.id===Tutorial.round()[0]);place('p',__t,Tutorial.round()[1])");if(turn===1)t.run("unplace(__t);place('p',__t,Tutorial.round()[1])");await t.settle('endTurn()');t.run('Tutorial.next()');}
  t.flush();el('lessonHome').onclick();assert.deepEqual(st(),{g:true,mode:'normal',hooks:'none'},'home from the end of the lesson');
  // a normal match to its result, then home from the result dialog
  t.run("setAiStrategy('p','novice');pickedHero='kee';startMatch(false)");
  for(let turn=1;turn<=6;turn++){t.run('aiPlan("p")');await t.settle('endTurn()',()=>{if(t.run('!!astroChoice'))t.run("finishAstroChoice(astroChoice.kind==='lane'?astroChoice.lanes[0]:astroChoice.cards[0])");});}
  t.flush();assert.equal(t.run('G.phase'),'over');el('resultHome').onclick();assert.deepEqual(st(),{g:true,mode:'normal',hooks:'none'},'home from the result');
  done.push('lifecycle: lesson start/stay/leave/menu/repeat/home, normal match, menu exit, result home');}
 console.log(`PASS: UI boundary (${done.join('; ')})`);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
