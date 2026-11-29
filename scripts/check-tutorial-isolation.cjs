#!/usr/bin/env node
// GIFTED-004E B1 (#48): isolation of the tutorial from the match engine.
//  1. Structure: the live engine functions (newGame, place, unplace, startTurn, endTurn, finish) contain no
//     reference to the scenario (Tutorial, tutorialState, tutorialScenario, TUTORIAL_HOOKS) and no
//     gameMode==='tutorial' branch, in executable code (comments and strings blanked).
//  2. Interface: a normal match runs with the frozen empty NO_MATCH_HOOKS; the tutorial installs exactly
//     TUTORIAL_HOOKS; leaving the tutorial and starting a normal match returns to no hooks.
//  3. Contract: with a spy scenario, the engine calls each hook at its point with the documented arguments, and
//     honours the answers (refused placement, refused undo, blocked end of turn, revealed lesson, finish).
// Usage: node scripts/check-tutorial-isolation.cjs
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const {codeOnly}=require('./check-novice-contract.cjs');
const ROOT=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(ROOT,'tutorial.js'),'utf8')+'\n'+fs.readFileSync(path.join(ROOT,'game.js'),'utf8');
function boot(){let x=7;const math=Object.create(Math);math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
 const ctx=vm.createContext({console,Math:math,performance,setTimeout,localStorage:{getItem(){return null;},setItem(){}}});vm.runInContext(src,ctx);return s=>vm.runInContext(s,ctx);}
const done=[];
(async()=>{
 // 1. structure
 {const run=boot();
  for(const f of ['newGame','place','unplace','startTurn','endTurn','finish']){
   const code=codeOnly(run(`${f}.toString()`));
   for(const bad of ['Tutorial','tutorialState','tutorialScenario','TUTORIAL_HOOKS',"gameMode==="])assert(!code.includes(bad),`${f} still references ${bad}`);
   }
  done.push('engine functions free of scenario references');}
 // 2. interface
 {const run=boot();
  assert(run('Object.isFrozen(NO_MATCH_HOOKS)&&Object.keys(NO_MATCH_HOOKS).length===0'),'NO_MATCH_HOOKS is a frozen empty object');
  run("FAST=true;newGame('eng')");assert(run('matchHooks===NO_MATCH_HOOKS'),'normal match: no hooks');assert.equal(run('gameMode'),'normal');
  run('Tutorial.start()');assert(run('matchHooks===TUTORIAL_HOOKS'),'tutorial: TUTORIAL_HOOKS');assert.equal(run('gameMode'),'tutorial');assert(run('Object.isFrozen(TUTORIAL_HOOKS)'));
  assert.deepEqual(JSON.parse(run('JSON.stringify(Object.keys(TUTORIAL_HOOKS).sort())')),['afterReveal','beforePlace','canUnplace','endBlocked','finish','opponentTurn','placed','undone']);
  run('Tutorial.menu()');run("newGame('ast')");assert(run('matchHooks===NO_MATCH_HOOKS'),'after the tutorial a normal match has no hooks');assert.equal(run('gameMode'),'normal');
  done.push('normal match without hooks, tutorial installs TUTORIAL_HOOKS, back to none');}
 // 3. contract with a spy scenario
 {const run=boot();
  run(`globalThis.calls=[];globalThis.answers={place:true,unplace:true,end:false};
   globalThis.SPY={beforePlace:(o,c,l)=>{calls.push(['beforePlace',o,c.def.id,l]);return answers.place;},placed:()=>calls.push(['placed']),
    canUnplace:c=>{calls.push(['canUnplace',c.def.id]);return answers.unplace;},undone:()=>calls.push(['undone']),
    opponentTurn:()=>calls.push(['opponentTurn',G.turn]),endBlocked:()=>{calls.push(['endBlocked']);return answers.end;},
    afterReveal:()=>{calls.push(['afterReveal',G.turn]);G.phase='lesson';},finish:(w,l)=>calls.push(['finish',w,l.length])};
   FAST=true;newGame('eng',{...tutorialScenario,hooks:SPY});`);
  assert.deepEqual(JSON.parse(run('JSON.stringify(calls)')),[['opponentTurn',1]],'startTurn asks the scenario for the opponent instead of the AI');
  assert.equal(run("G.board.flat().filter(c=>c.owner==='e').length"),0,'no AI plan in a scenario match');
  run("calls.length=0;answers.place=false;globalThis.c1=G.hand.p.find(c=>c.def.cost<=1);globalThis.r1=place('p',c1,0)");
  assert.equal(run('r1'),false,'beforePlace=false refuses the placement');assert.deepEqual(JSON.parse(run('JSON.stringify(calls)')),[['beforePlace','p',run('c1.def.id'),0]]);
  run("calls.length=0;answers.place=true;place('p',c1,0)");assert.deepEqual(JSON.parse(run('JSON.stringify(calls)')).map(x=>x[0]),['beforePlace','placed'],'placement: beforePlace then placed');
  run("calls.length=0;answers.unplace=false;globalThis.r2=unplace(c1)");assert.equal(run('r2'),false,'canUnplace=false refuses the undo');assert(run('c1.lane===0'));
  run("calls.length=0;answers.unplace=true;unplace(c1)");assert.deepEqual(JSON.parse(run('JSON.stringify(calls)')).map(x=>x[0]),['canUnplace','undone'],'undo: canUnplace then undone');
  run("place('p',c1,0);calls.length=0;answers.end=true");await run('endTurn()');
  assert.deepEqual(JSON.parse(run('JSON.stringify(calls)')).map(x=>x[0]),['endBlocked'],'endBlocked=true stops the end of the turn');assert.equal(run('G.phase'),'plan');
  run("calls.length=0;answers.end=false");await run('endTurn()');
  assert.deepEqual(JSON.parse(run('JSON.stringify(calls)')).map(x=>x[0]),['endBlocked','afterReveal'],'reveal then afterReveal (the lesson decides the next step)');assert.equal(run('G.phase'),'lesson');
  run("calls.length=0;finish()");assert.deepEqual(JSON.parse(run('JSON.stringify(calls)')).map(x=>x[0]),['finish'],'finish delegates to the scenario');
  // the same calls without hooks: a normal match plans the AI, ends turns and finishes itself
  run("FAST=true;newGame('eng')");assert(run("G.board.flat().some(c=>c.owner==='e'&&c.pending)||G.hand.e.every(c=>c.def.cost>1)"),'normal match: the AI plans');
  done.push('hooks called at their points with arguments; answers honoured');}
 console.log(`PASS: tutorial isolation (${done.join('; ')})`);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
