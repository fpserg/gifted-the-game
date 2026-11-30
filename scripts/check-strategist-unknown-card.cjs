#!/usr/bin/env node
// GIFTED #63: a Strategist world may give the modelled opponent an unknown card ('?', AI_UNKNOWN_CARD) in its own hand.
// Before the fix tacticianState computed its buff with CARDS.find('?').power and threw; strategistPlan caught it and fell
// back to the best Tactician plan (7 cases in the 004D tournaments). This check:
//  1. Unit: tacticianState accepts '?' in the own hand and among the own face-down cards (buff 0, def AI_UNKNOWN_CARD),
//     every other card is built exactly as without the placeholder; a modelled Tactician answer with '?' in hand runs in
//     a world, never plays it, and the world is restored.
//  2. The seven historical games of the 004D attestation (seeds recovered from the checkpoints): no Strategist fallback,
//     no rule violation or refused legal action, the game ends; the Strategist on both seats; in the real match its
//     observation never holds '?', each of its plans makes no match draw, and the world state is restored afterwards.
// On the code before the fix section 1 fails (TypeError) and section 2 finds the fallbacks.
// Usage: node scripts/check-strategist-unknown-card.cjs [--root=<dir with game.js and tutorial.js>] [--only=unit|historical]
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const A=Object.fromEntries(process.argv.slice(2).map(a=>{const [k,...v]=a.replace(/^--/,'').split('=');return [k,v.length?v.join('='):true];}));
const ROOT=path.resolve(A.root||path.join(__dirname,'..'));
const L=require('./attest-lib.cjs');
const lcg=seed=>{let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);};
// The seven 004D cases (run, config, game) → game seed = run seed + config*1000003 + game*7919.
const HISTORICAL=[
 {run:'S/T pve',seed:2047396970,p:'tactician',e:'strategist',pf:'kee',ef:'kee',mode:'pve'},
 {run:'S/T pve',seed:2048505630,p:'tactician',e:'strategist',pf:'kee',ef:'kee',mode:'pve'},
 {run:'S/T symmetric',seed:2052850952,p:'strategist',e:'tactician',pf:'kee',ef:'kee',mode:'symmetric'},
 {run:'S/T symmetric',seed:2047396970,p:'tactician',e:'strategist',pf:'kee',ef:'kee',mode:'symmetric'},
 {run:'S/T symmetric',seed:2048505630,p:'tactician',e:'strategist',pf:'kee',ef:'kee',mode:'symmetric'},
 {run:'S/S symmetric',seed:2047133444,p:'strategist',e:'strategist',pf:'kee',ef:'kee',mode:'symmetric'},
 {run:'S/S symmetric',seed:2045266769,p:'strategist',e:'strategist',pf:'kee',ef:'kee',mode:'symmetric'},
];

function unit(){
 const src=fs.readFileSync(path.join(ROOT,'tutorial.js'),'utf8')+'\n'+fs.readFileSync(path.join(ROOT,'game.js'),'utf8');
 const math=Object.create(Math);math.random=lcg(63);
 const ctx=vm.createContext({console,Math:math,performance,setTimeout});vm.runInContext(src,ctx);const run=s=>vm.runInContext(s,ctx);
 run("setAiStrategy('p','novice');setAiStrategy('e','novice');FAST=true;newGame('kee');");
 // An observation of e with one placeholder added to the own hand and one to the own face-down cards of lane 0.
 const r=JSON.parse(run(`(()=>{const obs=observe('e'),plain=JSON.parse(JSON.stringify(obs));
  obs.me.hand.push({uid:-900,id:'?',cost:99,power:0});obs.lanes[0].myPending.push({uid:-901,id:'?',power:0});
  let st,err=null;try{st=tacticianState(obs);}catch(e){err=e.message;}
  if(err)return JSON.stringify({err});
  const base=tacticianState(plain),key=c=>[c.uid,c.def.id,c.owner,c.lane,c.buff,c.pending,c.revealed].join(':');
  const ph=st.hand.e.find(c=>c.uid===-900),pd=st.board[0].find(c=>c.uid===-901);
  return JSON.stringify({err,ph:ph&&{unknown:ph.def===AI_UNKNOWN_CARD,buff:ph.buff},pd:pd&&{unknown:pd.def===AI_UNKNOWN_CARD,buff:pd.buff,pending:pd.pending},
   handSame:JSON.stringify(st.hand.e.filter(c=>c.uid!==-900).map(key))===JSON.stringify(base.hand.e.map(key)),
   boardSame:JSON.stringify(st.board.map(l=>l.filter(c=>c.uid!==-901).map(key)))===JSON.stringify(base.board.map(l=>l.map(key)))});})()`));
 assert.equal(r.err,null,'unit: tacticianState fails on an unknown own card: '+r.err);
 assert.deepStrictEqual(r.ph,{unknown:true,buff:0},'unit: the unknown hand card is not AI_UNKNOWN_CARD with buff 0');
 assert.deepStrictEqual(r.pd,{unknown:true,buff:0,pending:true},'unit: the unknown face-down card is not AI_UNKNOWN_CARD with buff 0');
 assert(r.handSame&&r.boardSame,'unit: other cards are built differently when a placeholder is present');
 // A modelled Tactician answer (as the Strategist runs it) in a world where e holds an unknown card.
 const w=JSON.parse(run(`(()=>{const g=G,depth=aiWorldDepth,stream=rng;let out;
  try{out=runAiSandbox(tacticianClone(tacticianState(observe('p'))),7,()=>{const u={uid:-902,def:AI_UNKNOWN_CARD,owner:'e',lane:-1,buff:0,revealed:false,pending:false,paid:0,usedDisc:false,usedSurcharge:false,flash:null};
   G.hand.e.push(u);G.spent.e=0;TACTICIAN_API.answer(aiContext('e'));return {played:G.board.flat().some(c=>c.uid===-902),inHand:G.hand.e.includes(u)};});}
  catch(e){out={err:e.message};}
  return JSON.stringify({...out,restored:G===g&&aiWorldDepth===depth&&rng===stream});})()`));
 assert(!w.err,'unit: the modelled answer with an unknown card in hand failed: '+w.err);
 assert(!w.played&&w.inHand,'unit: the modelled answer played the unknown card');
 assert(w.restored,'unit: the world was not restored after the modelled answer');
}

async function historical(){
 const sides=new Set(),out=[];
 for(const cfg of HISTORICAL){
  const c=L.makeContext(L.buildSource(path.join(ROOT,'game.js'),path.join(ROOT,'tutorial.js')));
  c.run(`globalThis.__h={unknownInReal:0,draws:0,unrestored:0,plans:0};
   {const __ob=observe;observe=function(o){const r=__ob(o);if(aiWorldDepth===0&&r.me.hand.some(h=>h.id==='?'))__h.unknownInReal++;return r;};
    const __ap=aiPlan;aiPlan=function(o){if(aiStrategy(o).id!=='strategist')return __ap(o);const g=G,s=rng,r0=__rng();__h.plans++;const x=__ap(o);
     if(__rng()!==r0)__h.draws++;if(G!==g||rng!==s||aiWorldDepth!==0)__h.unrestored++;return x;};}`);
  c.ctx.__rng=()=>c.rngState();
  for(const s of ['p','e'])if(cfg[s]==='strategist')sides.add(s);
  const rec=await L.playGame(c,cfg);
  const st=JSON.parse(c.run('JSON.stringify({f:strategistStats.fallbacks,causes:strategistStats.fallbackCauses,noPlan:strategistStats.fallbacksWithoutPlan,h:__h})'));
  const row={...cfg,result:rec.result,fallbacks:st.f,causes:st.causes,violations:rec.violations.length,legalRefused:rec.legalRefused,...st.h};out.push(row);
  console.log('  '+JSON.stringify(row));
  assert.equal(st.f,0,`historical ${cfg.seed}: Strategist fallback ${JSON.stringify(st.causes)}`);
  assert.equal(rec.violations.length+rec.legalRefused,0,`historical ${cfg.seed}: rule violations or refused legal actions`);
  assert(rec.result!==null,`historical ${cfg.seed}: the game did not end`);
  assert.equal(st.h.unknownInReal,0,`historical ${cfg.seed}: an unknown card appeared in a real-match observation`);
  assert(st.h.plans>0&&st.h.draws===0,`historical ${cfg.seed}: a Strategist plan drew from the match stream (${st.h.draws}/${st.h.plans})`);
  assert.equal(st.h.unrestored,0,`historical ${cfg.seed}: state not restored after a Strategist plan`);
 }
 assert.deepStrictEqual([...sides].sort(),['e','p'],'historical: the Strategist is not covered on both seats');
 return out;
}

(async()=>{
 try{if(A.only!=='historical'){unit();console.log('  unit: tacticianState accepts unknown own cards; modelled answer with an unknown card runs and is restored');}
  if(A.only==='unit'){console.log('PASS: #63 unit section');return;}
  const h=await historical();
  console.log(`PASS: #63 unknown card in the Strategist forecast (unit; ${h.length} historical 004D games without fallback, Strategist on both seats, legal, no match draw, restored)`);}
 catch(e){console.error('FAIL: '+e.message);process.exit(1);}
})();
