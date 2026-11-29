// Run: node scripts/check-strategist.cjs  (extended check, about a minute; no browser/dependencies)
// GIFTED-004C (#46) checks for strategist-1 on the real engine:
//  1. positions from real matches where the Strategist's choice differs from the Tactician's because of
//     saving a card, giving up a location, and its forecast of the opponent's answer;
//  2. full matches vs Novice and vs Tactician on both seats: a plan in phase 'plan' every turn, no refused
//     action, nothing changed but its own plays (state, uid counter, log, Math.random), no real RNG use;
//  3. plans unchanged when only hidden state changes (opponent hand and face-down cards, deck orders and
//     content, unrevealed locations, real RNG), with the Strategist's own memory built over earlier turns;
//  4. search budget, legal Tactician fallback, both initiative branches in a tie, delegated target choice,
//     memory reset for a new match, same position -> same plan;
//  5. PR #47 inspection: face-down opponent cards in sampled worlds are legal for its start-of-turn energy
//     (discount/surcharge), unknown cards when no legal set exists;
//  6. PR #47 inspection: destroyed revealed cards stay in the public history and never return to the unknown cards;
//  7. PR #47 inspection (0ad641c): Spy copies — public hand/deck sizes kept, copies as separate instances,
//     originals with a copied id not excluded (Keeper mirror), destroyed copies accounted for.
// STRATEGIST_CHECK_SECTIONS=1,2,3,4,5,6,7 (default all) lets check-strategist-mutations.cjs show which section
// detects a defect on its own.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const SECTIONS=new Set((process.env.STRATEGIST_CHECK_SECTIONS||'1,2,3,4,5,6,7,8').split(','));
const SRC=fs.readFileSync('tutorial.js','utf8')+'\n'+fs.readFileSync('game.js','utf8');
const lcg=seed=>{let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);};
function boot(seed=1){
 const trace=[],math=Object.create(Math);let src=lcg(seed);math.random=()=>{const v=src();trace.push(v);return v;};
 const ctx=vm.createContext({Math:math,console,performance,setTimeout,__rngCalls:()=>trace.length});vm.runInContext(SRC,ctx);
 return {run:s=>vm.runInContext(s,ctx),setRandom:f=>{src=f;}};
}
const J=(t,s)=>JSON.parse(t.run(`JSON.stringify(${s})`));
const placed=(t,o)=>J(t,`G.board.flatMap(l=>l.filter(c=>c.owner==='${o}'&&c.pending).map(c=>[c.def.id,c.lane])).sort()`);
// Tactician's best plan in the current position, as [card id, lane] (computed, not played).
const tacticianChoice=(t,o)=>J(t,`(()=>{const obs=observe('${o}'),base=tacticianState(obs);let best=[],bv=-1e9;
 for(const p of tacticianPlans(obs,base)){const v=tacticianEvaluate(obs,base,p);if(v>bv+1e-9){bv=v;best=p;}}
 return best.map(([u,l])=>[G.hand['${o}'].find(c=>c.uid===u).def.id,l]).sort();})()`);
// Replays a Strategist-vs-Tactician match up to the planning point of the Strategist on `turn`.
async function replayTo(seed,faction,seat,turn){
 const t=boot(seed),opp=seat==='p'?'e':'p';
 t.run(`registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});setAiStrategy('e','hold');FAST=true;newGame('${faction}')`);
 const act=o=>t.run(o===seat?`AI_STRATEGIES.strategist.plan(aiContext('${o}'))`:`AI_STRATEGIES.tactician.plan(aiContext('${o}'))`);
 for(let i=1;i<turn;i++){act('e');act('p');await t.run('endTurn()');}
 if(seat==='p')act('e');
 return {t,act:()=>act(seat)};
}
(async()=>{
 const done=[];
 // 1. Choices that differ from the Tactician (found in Strategist-vs-Tactician matches, seeds 300-305).
 if(SECTIONS.has('1')){
 {const {t,act}=await replayTo(300,'eng','p',1);const tac=tacticianChoice(t,'p');act();
  assert(tac.length>0&&placed(t,'p').length===0,'saving a card: the Tactician plays turn 1, the Strategist keeps its cards');done.push('save card');}
 {const {t,act}=await replayTo(302,'kee','p',4);const tac=tacticianChoice(t,'p');act();const mine=placed(t,'p');
  assert(tac.some(([,l])=>l===1)&&!mine.some(([,l])=>l===1),'giving up a location: the Tactician fights the lost Observatory, the Strategist does not');
  assert(mine.length>0,'the card goes elsewhere');done.push('give up a location');}
 {const a=await replayTo(305,'kee','e',4),b=await replayTo(305,'kee','e',4);
  const tac=tacticianChoice(a.t,'e');a.act();const withAnswer=placed(a.t,'e');
  b.t.run('STRATEGIST.modelAnswer=false');b.act();const noAnswer=placed(b.t,'e');
  assert.notDeepEqual(withAnswer,tac,'forecast: the Strategist differs from the Tactician');
  assert.notDeepEqual(withAnswer,noAnswer,'forecast: modelling the opponent answer changes the choice');done.push('opponent answer forecast');}
 }

 // 2. Full matches on both seats against both opponents.
 let matches=0,plans=0;
 if(SECTIONS.has('2'))for(const opp of ['novice','tactician'])for(const seat of ['p','e'])for(const f of ['eng','ast','kee'])for(const seed of [11,12]){
  const t=boot(seed),other=seat==='p'?'e':'p';
  t.run(`var __calls=[];const __s=AI_STRATEGIES.strategist;AI_STRATEGIES.strategist=Object.freeze({...__s,plan(ctx){
    const o=ctx.side,f=o==='p'?'e':'p';
    const snap=()=>JSON.stringify([G.board.map(l=>l.filter(c=>!(c.owner===o&&c.pending)).map(c=>[c.uid,c.def.id,c.buff,c.lane,c.revealed])),
     G.hand[f].map(c=>c.uid),G.deck.p.map(c=>c.uid),G.deck.e.map(c=>c.uid),UID,logLines,G.discount[f],G.surcharge[f],G.spent[f],G.blockedUntil,G.trap,G.locRev,G.locs.map(l=>l.id),G.locDisabledUntil,G.turn,G.phase,G.discard]);
    const before=snap(),n0=__rngCalls(),r0=Math.random,q0=rng;let refused=0;const play=ctx.play;ctx.play=(u,l)=>{const r=play(u,l);if(!r)refused++;return r;};
    __s.plan(ctx);__calls.push({turn:G.turn,phase:ctx.observation.phase,refused,same:snap()===before&&Math.random===r0&&rng===q0,rng:__rngCalls()-n0});}});
   setAiStrategy('${seat}','strategist');setAiStrategy('${other}','${opp}');FAST=true;newGame('${f}')`);
  for(let i=0;i<6;i++)await t.run("(async()=>{aiPlan('p');await endTurn()})()");
  assert.equal(t.run('G.phase'),'over');const log=J(t,'__calls'),tag=`${opp} ${seat} ${f}#${seed}`;
  assert.deepEqual(log.map(x=>x.turn),[1,2,3,4,5,6],tag+': one plan per turn');
  for(const x of log){assert.equal(x.phase,'plan',`${tag} turn ${x.turn}: phase`);assert.equal(x.refused,0,`${tag} turn ${x.turn}: illegal play attempted`);
   assert(x.same,`${tag} turn ${x.turn}: planning changed the match beyond its own plays`);assert.equal(x.rng,0,`${tag} turn ${x.turn}: planning used the real Math.random`);}
  assert.equal(t.run('strategistStats.fallbacks'),0,tag+': no fallback in normal play');
  matches++;plans+=log.length;
 }
 if(SECTIONS.has('2'))done.push(`${matches} full matches`);

 // 3. Hidden-state perturbation at every turn, both sides, with memory built on earlier turns.
 const hide=`(o)=>{const f=o==='p'?'e':'p',pool=CARDS.filter(c=>!G.board.flat().some(b=>b.def===c));
  G.hand[f]=G.hand[f].map((c,i)=>{const x=inst(pool[(i*7+3)%pool.length],f);x.uid=c.uid;return x;});
  G.deck.p.reverse();G.deck.e.reverse();if(G.deck[f].length)G.deck[f][0]=inst(pool[1],f);
  for(const c of G.board.flat())if(c.owner===f&&c.pending){c.def=pool[(c.uid*5)%pool.length];c.buff=4;c.uid+=10000;}
  for(let l=0;l<3;l++)if(!G.locRev[l])G.locs[l]=LOCS.find(x=>!G.locs.includes(x)&&x.id!==G.locs[l].id)||G.locs[l];}`;
 let points=0;
 if(SECTIONS.has('3'))for(const f of ['eng','ast','kee'])for(const seed of [21,22])for(const o of ['p','e'])for(let turn=1;turn<=6;turn++){
  const replay=async()=>{const t=boot(seed);
   t.run(`registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});setAiStrategy('e','hold');FAST=true;newGame('${f}')`);
   for(let i=1;i<turn;i++){for(const x of ['e','p'])t.run(x===o?`AI_STRATEGIES.strategist.plan(aiContext('${o}'))`:`noviceAiPlan('${x}')`);await t.run('endTurn()');}
   if(o==='p')t.run("noviceAiPlan('e')");return t;};
  const a=await replay(),b=await replay();if(a.run('G.phase')!=='plan')continue;
  b.run(`(${hide})('${o}')`);b.setRandom(lcg(999));b.run('Math.random();Math.random()');
  const go=t=>{t.run(`AI_STRATEGIES.strategist.plan(aiContext('${o}'))`);return t.run(`JSON.stringify(G.board.map(l=>l.filter(c=>c.owner==='${o}'&&c.pending).map(c=>c.def.id+'@'+c.uid)))`);};
  assert.equal(go(b),go(a),`plan changed with hidden state: ${f}#${seed} ${o} turn ${turn}`);points++;
 }
 if(SECTIONS.has('3'))done.push(`${points} hidden-state points`);

 // 4a. Budget: playouts per decision never exceed worlds x candidates + finalWorlds x finalists.
 if(SECTIONS.has('4')){
 {const t=boot(5);t.run(`var __pl=0,__max=0;const __p=strategistPlayout;strategistPlayout=(...a)=>{__pl++;return __p(...a);};
   const __sp=AI_STRATEGIES.strategist;AI_STRATEGIES.strategist=Object.freeze({...__sp,plan(c){__pl=0;__sp.plan(c);__max=Math.max(__max,__pl);}});
   setAiStrategy('e','strategist');FAST=true;newGame('ast')`);
  for(let i=0;i<6;i++)await t.run("(async()=>{aiPlan('p');await endTurn()})()");
  const S=J(t,'STRATEGIST'),bound=S.worlds*(S.candidates+1)+S.finalWorlds*S.finalists;
  assert(t.run('__max')>0&&t.run('__max')<=bound,`playouts per decision ${t.run('__max')} exceed the budget ${bound}`);done.push('budget');}
 // 4b. Fallback: a failure inside the search plays the Tactician's best plan, legally.
 {const t=boot(6);t.run("registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});setAiStrategy('e','hold');FAST=true;newGame('eng')");
  await t.run('endTurn()');await t.run('endTurn()');t.run("setAiStrategy('e','strategist')");
  const tac=tacticianChoice(t,'e');assert(tac.length>0,'fallback position must have a non-empty Tactician plan');t.run("strategistWorld=()=>{throw Error('simulated failure');}");
  t.run(`var __ref=0;{const ctx=aiContext('e'),play=ctx.play;ctx.play=(u,l)=>{const r=play(u,l);if(!r)__ref++;return r;};AI_STRATEGIES.strategist.plan(ctx);}`);
  assert.equal(t.run('strategistStats.fallbacks'),1,'fallback must be used');assert.equal(t.run('__ref'),0);
  assert.deepEqual(placed(t,'e'),tac,'fallback plays the Tactician plan');done.push('fallback');}
 // 4c. Initiative tie (empty board, turn 1): sampled worlds explore both reveal orders.
 {const t=boot(7);t.run(`var __first=new Set();const __in=initiative;initiative=()=>{const r=__in();if(G.turn===1)__first.add(r);return r;};
   FAST=true;newGame('kee');G.board.forEach(l=>l.length=0);G.spent={p:0,e:0};`);
  t.run("AI_STRATEGIES.strategist.plan(aiContext('e'))");assert.deepEqual(J(t,'[...__first].sort()'),['e','p'],'both initiative branches');done.push('initiative branches');}
 // 4d. Target choice is the Tactician policy through the shared interface.
 {const t=boot(8);t.run("FAST=true;newGame('ast');setAiStrategy('e','strategist')");
  assert.equal(t.run("AI_STRATEGIES.strategist.choose(aiContext('e'),{kind:'lane',effect:'a5',title:'t',optional:false,options:[{lane:0},{lane:1},{lane:2}]})"),
   t.run("tacticianPick('e',{kind:'lane',effect:'a5',title:'t',optional:false,options:[{lane:0},{lane:1},{lane:2}]},false)"));done.push('target choice');}
 // 4e. Memory: reset for a new match; same position -> same plan.
 {const t=boot(9);t.run("FAST=true;newGame('eng');strategistMemory.e.byTurn[5]={turn:5,foeDiscount:1,foe:new Set([1]),me:new Set()};strategistMemory.e.turn=6;newGame('eng');AI_STRATEGIES.strategist.plan(aiContext('e'))");
  assert.equal(t.run("5 in strategistMemory.e.byTurn"),false,'memory must reset for a new match');
  assert.equal(t.run("observe('e').foe.destroyed.length+observe('e').me.destroyed.length"),0,'a new match starts with an empty destroyed history');
  const u=boot(10);u.run("FAST=true;newGame('kee')");await u.run('endTurn()');
  const p1=u.run("(()=>{const s=JSON.stringify(G.board);AI_STRATEGIES.strategist.plan(aiContext('p'));const r=JSON.stringify(G.board.flat().filter(c=>c.owner==='p'&&c.pending).map(c=>c.uid+'@'+c.lane));G.board.flat().filter(c=>c.owner==='p'&&c.pending).forEach(unplace);return r;})()");
  assert.equal(u.run("(()=>{AI_STRATEGIES.strategist.plan(aiContext('p'));return JSON.stringify(G.board.flat().filter(c=>c.owner==='p'&&c.pending).map(c=>c.uid+'@'+c.lane));})()"),p1,'same position, same plan');
  done.push('memory/determinism');}
 }
 // 5./6. Inspection findings of PR #47 (HEAD 24b99a9); both sections also run on that HEAD's API.
 if(SECTIONS.has('5')){
  // 5a. Face-down opponent cards in sampled worlds are always legal for the opponent's start-of-turn energy.
  // The oracle is the real engine state recorded by the harness at the start of each turn (test-only);
  // the model never sees it.
  let worlds=0,checked=0;
  for(const f of ['eng','ast','kee'])for(const seed of [31,32,33,34])for(const foeAi of ['novice','tactician']){
   const t=boot(seed);
   t.run(`var __bud=null;registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});setAiStrategy('e','hold');FAST=true;newGame('${f}');
    var __viol=[];const __w=strategistWorld;strategistWorld=(obs,st,info,sets)=>{const r=__w(obs,st,info,sets);
     const h=r.board.flat().filter(c=>c.owner!==obs.side&&c.pending);
     if(h.length){const cost=h.reduce((s,c)=>s+c.def.cost,0);__worlds++;if(h.some(c=>c.def.id==='?'))__unknown++;else if(cost>__bud)__viol.push([G.turn,cost,__bud,h.map(c=>c.def.id)]);}
     return r;};var __worlds=0,__unknown=0;`);
   for(let turn=1;turn<=6;turn++){
    // e (opponent) acts first: record its real start-of-turn budget, then let it play.
    t.run(`__bud=G.turn+(G.discount.e?1:0)-surchargeOf('e');AI_STRATEGIES['${foeAi}'].legacy?noviceAiPlan('e'):AI_STRATEGIES['${foeAi}'].plan(aiContext('e'));AI_STRATEGIES.strategist.plan(aiContext('p'));`);
    await t.run('endTurn()');if(t.run('G.phase')==='over')break;
   }
   const v=J(t,'__viol');assert.deepEqual(v,[],`${f}#${seed} vs ${foeAi}: impossible face-down cards in sampled worlds ${JSON.stringify(v.slice(0,3))}`);
   worlds+=t.run('__worlds');checked++;
  }
  assert(worlds>500,'enough sampled worlds with face-down cards');
  // 5b. The natural first-turn case from the inspection: one face-down card after turn 1 costs at most 1.
  for(let seed=1;seed<=40;seed++){const t=boot(seed);
   t.run("registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});setAiStrategy('e','hold');FAST=true;newGame('eng');G.board.forEach(l=>{for(let i=l.length-1;i>=0;i--)if(l[i].owner==='e')l.splice(i,1);});");
   t.run("const c=G.hand.e.find(x=>x.def.cost===1)||inst(CARDS.find(x=>x.id==='a1'),'e');if(!G.hand.e.includes(c))G.hand.e.push(c);G.spent.e=0;place('e',c,0);");
   const costs=J(t,"(()=>{const obs=observe('p'),info=strategistRemember(obs),u=strategistUnknown(obs,'foe',obs.foe.handCount+obs.foe.deckCount+1,obs.foe.deckCount),sets=strategistHiddenSets(u.originals,1,info.budget.budget);return sets.map(s=>s[0].cost);})()");
   assert(costs.length&&costs.every(c=>c<=1),`turn 1: only cost-1 cards are legal (seed ${seed}): ${costs}`);}
  // 5c. No legal set of unseen cards: unknown effect-free cards, never an impossible real card.
  {const t=boot(3);t.run("FAST=true;newGame('kee');");
   const r=J(t,`(()=>{const obs=observe('p');obs.foe.faction='eng';obs.lanes[0].foePendingCount=1;obs.lanes[1].foePendingCount=1;obs.turn=1;
    obs.foe.discard=CARDS.filter(d=>d.f==='eng'&&d.cost<=1).map(d=>d.id);obs.foe.deckCount=Math.max(0,12-obs.foe.discard.length-2-obs.foe.handCount);
    const info={budget:{budget:1},held:[]};
    return runAiSandbox(tacticianClone(tacticianState(obs)),1,()=>strategistWorld(obs,tacticianClone(tacticianState(obs)),info,[])).board.flat().filter(c=>c.owner==='e'&&c.pending).map(c=>c.def.id);})()`);
   assert.deepEqual(r,['?','?'],'no legal set: only unknown cards');}
  done.push(`legal face-down worlds (${worlds} sampled)`);
 }
 if(SECTIONS.has('6')){
  // 6. A revealed card destroyed later (and one revealed and destroyed in the same reveal) stays
  // accounted for: it is in the public history and never returns to the sampled hand, deck or face-down cards.
  for(const sameReveal of [false,true]){const t=boot(4);
   t.run(`registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});setAiStrategy('e','hold');FAST=true;newGame('eng');`);
   t.run(`G.fac.e='kee';G.board=[[],[],[]];G.hand.e=[];G.hand.p=G.hand.p.filter(c=>c.def.id!=='e1');G.deck.p=G.deck.p.filter(c=>c.def.id!=='e1');
    const v=inst(CARDS.find(x=>x.id==='e1'),'p');v.lane=0;v.buff=-2;G.board[0].push(v);v.revealed=${!sameReveal};v.pending=${sameReveal};
    const x=inst(CARDS.find(x=>x.id==='k7'),'e');x.lane=0;x.pending=true;G.board[0].push(x);
    G.deck.e=G.deck.e.filter(c=>c.def.id!=='k7');`);
   // Executioner reveals after the victim (player has initiative or reveals first in the same reveal).
   t.run("initiative=()=>'p'");await t.run('endTurn()');
   assert.equal(t.run("G.board.flat().some(c=>c.def.id==='e1')"),false,'the victim was destroyed');
   // Works with the previous HEAD's API too (strategistWorld(obs,st,seen)), so the regression is shown on it.
   const ff0=J(t,'strategistStats.foeFallbacks||0');
   const leak=J(t,`(()=>{const obs=observe('e'),info=strategistRemember(obs),out=[];for(let w=0;w<60;w++){const st=runAiSandbox(tacticianClone(tacticianState(obs)),Math.imul(w+1,0x9e3779b1)>>>0,()=>strategistWorld(obs,tacticianClone(tacticianState(obs)),info,[]));
     out.push(...st.hand.p.map(c=>c.def.id),...st.deck.p.map(c=>c.def.id),...st.board.flat().filter(c=>c.owner==='p'&&c.pending).map(c=>c.def.id));}return out.filter(id=>id==='e1').length;})()`);
   assert.equal(leak,0,`destroyed e1 must not return to the unknown cards (${sameReveal?'same reveal':'earlier reveal'})`);
   assert.equal(J(t,'strategistStats.foeFallbacks||0'),ff0,`destroyed e1 must not return to the unknown cards: accounted for without the count-only fallback (${sameReveal?'same reveal':'earlier reveal'})`);
   const d=J(t,"observe('e').foe.destroyed?.map(x=>x.id)||[]");assert(d.includes('e1'),'destroyed card in the public history');
  }
  done.push('destroyed-card history');
 }
 // 7. Spy copies (PR #47 inspection, HEAD 0ad641c): public hand/deck sizes are kept, copies are separate
 // instances, originals with the same id are not excluded, destroyed copies stay accounted for.
 if(SECTIONS.has('7')){
  const FAC=J(boot(1),'Object.fromEntries(CARDS.map(d=>[d.id,d.f]))'),fac=id=>FAC[id]||'?';
  const worlds=(t,o,n=40)=>J(t,`(()=>{const obs=observe('${o}'),info=strategistRemember(obs),out=[];for(let w=0;w<${n};w++){
    const st=runAiSandbox(tacticianClone(tacticianState(obs)),Math.imul(w+1,0x9e3779b1)>>>0,()=>strategistWorld(obs,tacticianClone(tacticianState(obs)),info,[]));
    const f='${o}'==='p'?'e':'p';out.push({hand:st.hand[f].map(c=>c.def.id),deck:st.deck[f].map(c=>c.def.id),myDeck:st.deck['${o}'].map(c=>c.def.id),
     hidden:st.board.flat().filter(c=>c.owner===f&&c.pending).map(c=>c.def.id)});}
    return {obs:{hand:obs.foe.handCount,deck:obs.foe.deckCount,myDeck:obs.me.deckCount,hidden:obs.lanes.reduce((n,l)=>n+l.foePendingCount,0)},out};})()`);
  const counts=(r,tag)=>{for(const w of r.out){assert.equal(w.hand.length,r.obs.hand,tag+': opponent hand size');assert.equal(w.deck.length,r.obs.deck,tag+': opponent deck size');
   assert.equal(w.myDeck.length,r.obs.myDeck,tag+': own deck size');assert.equal(w.hidden.length,r.obs.hidden,tag+': face-down count');}};
  // 7a. The inspection case: Keeper (e) skips turn 1 and plays Spy on turn 2, copying an Engineer card.
  {const t=boot(5);t.run(`registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});setAiStrategy('e','hold');__opp=null;FAST=true;newGame('eng');`);
   t.run(`G.fac.e='kee';G.deck.e=shuffle(CARDS.filter(c=>c.f==='kee').map(d=>inst(d,'e')));G.hand.e=[];for(let i=0;i<4;i++)draw('e');
    const spy=G.deck.e.find(c=>c.def.id==='k3')||G.hand.e.find(c=>c.def.id==='k3');G.deck.e=G.deck.e.filter(c=>c!==spy);G.hand.e=G.hand.e.filter(c=>c!==spy);G.hand.e.push(spy);`);
   await t.run('endTurn()'); // turn 1: e skips, p plays nothing
   t.run("place('e',G.hand.e.find(c=>c.def.id==='k3'),0)");await t.run('endTurn()'); // turn 2: Spy reveals and copies
   const copied=t.run("G.hand.e.filter(c=>c.def.f==='eng').length");assert.equal(copied,1,'setup: the Spy copied an Engineer card');
   const r=worlds(t,'p');assert.equal(r.obs.hand+r.obs.deck,12,'setup: 11 originals unseen + 1 copy = 12 unknown cards');counts(r,'7a');
   assert(r.out.every(w=>w.hand.filter(id=>fac(id)==='eng').length===1),'7a: exactly one copy, a card we held');
   assert(r.out.every(w=>w.deck.every(id=>fac(id)==='kee')),'7a: decks contain no copies');}
  // 7b. Keeper mirror: the opponent reveals a card whose id we also own; its original must stay possible.
  {const t=boot(6);t.run(`registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});setAiStrategy('e','hold');FAST=true;newGame('kee');`);
   t.run(`G.fac.e='kee';G.deck.e=shuffle(CARDS.filter(c=>c.f==='kee').map(d=>inst(d,'e')));G.hand.e=[];for(let i=0;i<3;i++)draw('e');
    G.board=[[],[],[]];const spy=inst(CARDS.find(d=>d.id==='k3'),'e');spy.lane=1;spy.revealed=true;G.board[1].push(spy);G.deck.e=G.deck.e.filter(c=>c.def.id!=='k3');G.hand.e=G.hand.e.filter(c=>c.def.id!=='k3');
    const cp=inst(CARDS.find(d=>d.id==='k12'),'e');cp.lane=0;cp.revealed=true;G.board[0].push(cp);`); // a revealed copy of our k12; the opponent's own k12 is unseen
   const r=worlds(t,'p',80);counts(r,'7b');
   assert(r.out.some(w=>w.deck.includes('k12')),'7b: the original with the copied id must stay possible (decks hold originals only)');
   assert(r.out.some(w=>!w.deck.includes('k12')&&!w.hidden.includes('k12')&&!w.hand.includes('k12')),'7b: the revealed card may also be the original');
   assert(r.out.every(w=>w.deck.filter(id=>id==='k12').length<=1),'7b: at most one original per id');}
  // 7c. A destroyed copy of another faction's card stays accounted for and does not change the originals.
  {const t=boot(7);t.run(`registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});setAiStrategy('e','hold');FAST=true;newGame('ast');`);
   t.run(`G.fac.e='kee';G.deck.e=shuffle(CARDS.filter(c=>c.f==='kee').map(d=>inst(d,'e')));G.hand.e=[];for(let i=0;i<3;i++)draw('e');G.board=[[],[],[]];
    const spy=inst(CARDS.find(d=>d.id==='k3'),'e');spy.lane=2;spy.revealed=true;G.board[2].push(spy);G.deck.e=G.deck.e.filter(c=>c.def.id!=='k3');G.hand.e=G.hand.e.filter(c=>c.def.id!=='k3');
    const cp=inst(CARDS.find(d=>d.id==='a4'),'e');cp.lane=0;cp.revealed=true;G.board[0].push(cp);destroy(cp);`);
   const r=worlds(t,'p');counts(r,'7c');
   assert.deepEqual(J(t,"observe('p').foe.destroyed.map(x=>x.id)"),['a4'],'7c: the destroyed copy is in the public history');
   assert(r.out.every(w=>[...w.hand,...w.deck,...w.hidden].every(id=>fac(id)==='kee')),'7c: no unknown copy remains after the copy was destroyed');}
  // 7e. Copy identities come only from our own hand history: changing the real (hidden) copied card, the
  // opponent's hand and deck order does not change any world sampled during the full plan.
  {const mk=async()=>{const t=boot(5);t.run(`registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});setAiStrategy('e','hold');FAST=true;newGame('eng');`);
    t.run(`G.fac.e='kee';G.deck.e=shuffle(CARDS.filter(c=>c.f==='kee').map(d=>inst(d,'e')));G.hand.e=[];for(let i=0;i<4;i++)draw('e');
     const spy=G.deck.e.find(c=>c.def.id==='k3')||G.hand.e.find(c=>c.def.id==='k3');G.deck.e=G.deck.e.filter(c=>c!==spy);G.hand.e=G.hand.e.filter(c=>c!==spy);G.hand.e.push(spy);`);
    await t.run('endTurn()');t.run("place('e',G.hand.e.find(c=>c.def.id==='k3'),0)");await t.run('endTurn()');
    t.run("noviceAiPlan('e');var __ws=[];const __w=strategistWorld;strategistWorld=(...a)=>{const r=__w(...a);__ws.push(JSON.stringify([r.hand.e.map(c=>c.def.id),r.deck.e.map(c=>c.def.id),r.deck.p.map(c=>c.def.id)]));return r;};");return t;};
   const a=await mk(),b=await mk();
   b.run("const cp=G.hand.e.find(c=>c.def.f!=='kee');if(cp)cp.def=CARDS.find(d=>d.id==='e12');G.deck.e.reverse();G.deck.p.reverse();");
   a.run("AI_STRATEGIES.strategist.plan(aiContext('p'))");b.run("AI_STRATEGIES.strategist.plan(aiContext('p'))");
   assert(J(a,'__ws').length>0);assert.deepEqual(J(b,'__ws'),J(a,'__ws'),'7e: worlds changed with the hidden copy identity');}
  // 7d. Real matches with Keepers (mirrors and others), both sides: every sampled world keeps public sizes.
  let n=0;
  for(const [pf,ef] of [['kee','kee'],['eng','kee'],['kee','ast'],['ast','kee']])for(const seed of [41,42,43])for(const sSide of ['p','e']){
   const t=boot(seed);t.run(`var __bad=[],__n=0;const __w=strategistWorld;strategistWorld=(obs,st,info,sets)=>{const r=__w(obs,st,info,sets),f=obs.side==='p'?'e':'p';__n++;
     const hid=obs.lanes.reduce((a,l)=>a+l.foePendingCount,0);
     if(r.hand[f].length!==obs.foe.handCount||r.deck[f].length!==obs.foe.deckCount||r.deck[obs.side].length!==obs.me.deckCount||r.board.flat().filter(c=>c.owner===f&&c.pending).length!==hid)
      __bad.push([obs.turn,obs.side,r.hand[f].length,obs.foe.handCount,r.deck[f].length,obs.foe.deckCount]);return r;};
    setAiStrategy('${sSide}','strategist');setAiStrategy('${sSide==='p'?'e':'p'}','tactician');FAST=true;newGame('${pf}');
    if(G.fac.e!=='${ef}'){ // rebuild the opponent for the wanted faction (mirror included), then let it plan turn 1
     G.fac.e='${ef}';G.board.forEach(l=>{for(let i=l.length-1;i>=0;i--)if(l[i].owner==='e')l.splice(i,1);});
     G.deck.e=shuffle(CARDS.filter(c=>c.f==='${ef}').map(d=>inst(d,'e')));G.hand.e=[];for(let i=0;i<4;i++)draw('e');G.spent.e=0;G.discount.e=0;aiPlan('e');}`);
   for(let i=0;i<6;i++)await t.run("(async()=>{aiPlan('p');await endTurn()})()");
   assert.deepEqual(J(t,'__bad'),[],`7d ${pf}/${ef} ${sSide}#${seed}: sampled world breaks public counts`);n+=t.run('__n');
  }
  done.push(`Spy copies (inspection case, Keeper mirror, destroyed copy, ${n} worlds in Keeper matches)`);
 }

 // 8. Lifecycle of unknown cards and Spy copies (PR #47 inspection at 117370a): face-down copies are
 // possible, copy identities follow what our hand held at each opponent Spy reveal, our own copies keep our
 // deck exact, every count is kept, and the real hidden state is always among the modelled states.
 if(SECTIONS.has('8')){
  // In-context helpers: scripted setup with chosen opening hands, the observer's memory (as the Strategist
  // keeps it), and world samples marked with the copy flag. Sampling runs in the sandbox (no real RNG use).
  const HELP=`registerAiStrategy({id:'hold',version:'test-1',legacy:true,plan(){}});
   var __orig=new Set();
   function __setup(pf,ef,ph,eh){FAST=true;newGame(pf);G.locs=['forge','waste','observatory'].map(id=>LOCS.find(l=>l.id===id));G.fac.p=pf;G.fac.e=ef;G.board=[[],[],[]];G.discard={p:[],e:[]};
    for(const [o,f,ids] of [['p',pf,ph],['e',ef,eh]]){const all=shuffle(CARDS.filter(c=>c.f===f).map(d=>inst(d,o)));
     G.hand[o]=ids.map(id=>all.find(c=>c.def.id===id));G.deck[o]=all.filter(c=>!ids.includes(c.def.id));}
    G.spent={p:0,e:0};G.discount={p:0,e:0};__orig=new Set([...G.deck.p,...G.deck.e,...G.hand.p,...G.hand.e].map(c=>c.uid));}
   const __card=(o,id)=>G.hand[o].find(c=>c.def.id===id);
   function __worlds(o,n,k0=1){const obs=observe(o),info=strategistRemember(obs),f=o==='p'?'e':'p',out=[];
    const f0=strategistStats.foeFallbacks||0,o0=strategistStats.ownFallbacks||0;
    for(let w=0;w<n;w++){const st=runAiSandbox(tacticianClone(tacticianState(obs)),Math.imul(w+k0,0x9e3779b1)>>>0,()=>strategistWorld(obs,tacticianClone(tacticianState(obs)),info));
     const m=c=>({id:c.def.id,copy:!!c.copy,cost:c.def.cost});
     out.push({hidden:st.board.flat().filter(c=>c.owner===f&&c.pending).map(m),hand:st.hand[f].map(m),deck:st.deck[f].map(c=>c.def.id),myDeck:st.deck[o].map(c=>c.def.id).sort()});}
    return {out,foeFallbacks:(strategistStats.foeFallbacks||0)-f0,ownFallbacks:(strategistStats.ownFallbacks||0)-o0,groups:info.hist?info.hist.groups.length:0,
     pub:{hand:obs.foe.handCount,deck:obs.foe.deckCount,myDeck:obs.me.deckCount,hidden:obs.lanes.reduce((a,l)=>a+l.foePendingCount,0)},
     real:{myDeck:G.deck[o].map(c=>c.def.id).sort(),hidden:G.board.flat().filter(c=>c.owner===f&&c.pending).map(c=>({id:c.def.id,copy:!__orig.has(c.uid)})),
      hand:G.hand[f].map(c=>({id:c.def.id,copy:!__orig.has(c.uid)}))}};}`;
  const FAC=J(boot(1),'Object.fromEntries(CARDS.map(d=>[d.id,d.f]))');
  const W=(t,o,n,k0)=>J(t,`__worlds('${o}',${n},${k0||1})`);
  const base=(r,tag)=>{assert.equal(r.foeFallbacks,0,tag+': opponent model found no legal sample (fallback)');assert.equal(r.ownFallbacks,0,tag+': own deck model fell back');
   for(const w of r.out){assert.equal(w.hand.length,r.pub.hand,tag+': opponent hand size');assert.equal(w.deck.length,r.pub.deck,tag+': opponent deck size');
    assert.equal(w.hidden.length,r.pub.hidden,tag+': face-down count');assert.equal(w.myDeck.length,r.pub.myDeck,tag+': own deck size');
    assert(w.deck.every(id=>id!=='?'),tag+': unknown placeholder in the opponent deck');assert.equal(new Set(w.deck).size,w.deck.length,tag+': duplicate original in the deck');}};
  const ownExact=(r,tag)=>{if(r.groups)assert(r.out.some(w=>w.myDeck.join()===r.real.myDeck.join()),tag+': real own deck not among modelled decks');
   else assert(r.out.every(w=>w.myDeck.join()===r.real.myDeck.join()),tag+': own deck must equal the known remaining originals');};
  const copiesOf=w=>[...w.hand,...w.hidden].filter(x=>x.copy).map(x=>x.id);
  // 8a. Inspection case: Engineer p vs Keeper e. e skips turn 1, its Spy reveals on turn 2 and copies e1, the
  // only card in our hand then; on turn 3 it places the copy face down. Also: cards we placed before the
  // reveal (turn 1 and turn 2) and the start draw of turn 3 can never be the copied card.
  {const t=boot(21);t.run(HELP);t.run(`__setup('eng','kee',['e1','e2','e3','e4'],['k3','k5','k9','k12']);setAiStrategy('e','hold');setAiStrategy('p','hold');`);
   t.run("strategistRemember(observe('p'));for(const [id,l] of [['e2',0],['e3',1],['e4',2]])place('p',__card('p',id),l);");await t.run('endTurn()');
   const d2=t.run("G.hand.p.find(c=>c.def.id!=='e1').def.id");
   t.run(`strategistRemember(observe('p'));place('p',__card('p','${d2}'),0);place('e',__card('e','k3'),1);`);await t.run('endTurn()');
   assert.deepEqual(J(t,"G.hand.e.filter(c=>c.def.f==='eng').map(c=>c.def.id)"),['e1'],'8a setup: the Spy copied e1');
   const d3=t.run("G.hand.p.filter(c=>c.def.id!=='e1').pop().def.id");
   t.run("place('e',G.hand.e.find(c=>c.def.id==='e1'),2);");
   const r=W(t,'p',300);base(r,'8a');ownExact(r,'8a');
   assert(r.out.some(w=>w.hidden.some(x=>x.id==='e1'&&x.copy)),'8a: the face-down copy e1 must be a possible face-down card');
   assert(r.out.every(w=>copiesOf(w).length===1),'8a: exactly one unknown copy in hand or face down');
   assert(r.out.every(w=>copiesOf(w).every(id=>id==='e1')),`8a: impossible copied card (placed before the Spy reveal, or the start draw ${d3})`);
   assert(r.out.every(w=>w.deck.every(id=>FAC[id]==='kee')),'8a: decks hold originals only');
   assert(r.out.every(w=>w.hidden.every(x=>x.copy||FAC[x.id]==='kee')),'8a: face-down originals are Keeper cards');
   assert(r.out.some(w=>w.hand.some(x=>x.copy)),'8a: the copy may also still be in hand');}
  // 8b. Keeper mirror: our k1 is copied and placed face down; the opponent also owns an unseen original k1.
  {const t=boot(22);t.run(HELP);t.run(`__setup('kee','kee',['k1','k5','k9','k10'],['k3','k6','k8','k12']);setAiStrategy('e','hold');setAiStrategy('p','hold');`);
   t.run("strategistRemember(observe('p'));for(const [id,l] of [['k5',0],['k9',1],['k10',2]])place('p',__card('p',id),l);");await t.run('endTurn()');
   const d2=t.run("G.hand.p.find(c=>c.def.id!=='k1').def.id");
   t.run(`strategistRemember(observe('p'));place('p',__card('p','${d2}'),0);place('e',__card('e','k3'),1);`);await t.run('endTurn()');
   t.run("const c=G.hand.e.find(c=>c.def.id==='k1'&&!__orig.has(c.uid));place('e',c,2);");
   const r=W(t,'p',300);base(r,'8b');ownExact(r,'8b');
   assert(r.out.some(w=>w.hidden.some(x=>x.id==='k1'&&x.copy)),'8b: the face-down copy k1 must be possible');
   assert(r.out.some(w=>w.hidden.some(x=>x.id==='k1'&&!x.copy)),'8b: the opponent original k1 face down must stay possible');
   assert(r.out.every(w=>[...w.hand,...w.hidden].filter(x=>x.id==='k1'&&!x.copy).length+w.deck.filter(id=>id==='k1').length<=1),'8b: at most one original k1');
   assert(r.out.every(w=>copiesOf(w).length===1&&copiesOf(w)[0]==='k1'),'8b: exactly one unknown copy, k1');}
  // 8c. Copy of a Spy (Keeper mirror): the opponent's Spy copies our k3 on turn 2 (our hand: k3, k12); the
  // copy is played and revealed on turn 3 while we hold k3 and one drawn card. The revealed k3 copy can only
  // come from the turn-2 Spy (never from itself or a later Spy), so the remaining unknown copy comes from the
  // turn-3 reveal: never k12, which we no longer held then.
  {let t,d3;for(let seed=23;;seed++){assert(seed<80,'8c setup: no seed copies k3');
    t=boot(seed);t.run(HELP);t.run(`__setup('kee','kee',['k3','k12','k5','k9'],['k3','k6','k8','k1']);setAiStrategy('e','hold');setAiStrategy('p','hold');`);
    t.run("strategistRemember(observe('p'));for(const [id,l] of [['k5',0],['k9',1]])place('p',__card('p',id),l);");await t.run('endTurn()');
    const d2=t.run("G.hand.p.find(c=>c.def.id!=='k3'&&c.def.id!=='k12').def.id");
    t.run(`strategistRemember(observe('p'));place('p',__card('p','${d2}'),0);place('e',__card('e','k3'),1);`);await t.run('endTurn()');
    if(J(t,"G.hand.e.filter(c=>!__orig.has(c.uid)).map(c=>c.def.id)").join()==='k3')break;}
   d3=t.run("G.hand.p.find(c=>c.def.id!=='k3'&&c.def.id!=='k12').def.id");
   t.run(`strategistRemember(observe('p'));place('p',__card('p','k12'),0);place('e',G.hand.e.find(c=>!__orig.has(c.uid)),2);`);await t.run('endTurn()');
   const cp=J(t,"G.hand.e.filter(c=>!__orig.has(c.uid)).map(c=>c.def.id)");assert.equal(cp.length,1,'8c setup: the copied Spy copied a card');
   assert(['k3',d3].includes(cp[0]),'8c setup: copied from our turn-3 hand');
   const r=W(t,'p',300);base(r,'8c');ownExact(r,'8c');
   assert(r.out.every(w=>copiesOf(w).length===1),'8c: exactly one unknown copy');
   assert(r.out.every(w=>['k3',d3].includes(copiesOf(w)[0])),`8c: the only unknown copy comes from the turn-3 Spy (k3 or ${d3}), never k12`);
   assert(r.out.some(w=>copiesOf(w)[0]===cp[0]),'8c: the real copy must be possible');}
  // 8d. Our own Spy copies (Keeper mirror and another faction), placed and taken back before planning: our
  // deck stays exact; an own-faction copy arriving with a draw is ambiguous only within that pair.
  for(const [ef,eh] of [['kee',['k5','k6','k8','k12']],['eng',['e5','e6','e8','e9']]]){
   const t=boot(24);t.run(HELP);t.run(`__setup('kee','${ef}',['k3','k1','k2','k4'],${JSON.stringify(eh)});setAiStrategy('e','hold');setAiStrategy('p','hold');`);
   t.run("strategistRemember(observe('p'));place('p',__card('p','k3'),0);");await t.run('endTurn()');
   const mine=J(t,"G.hand.p.filter(c=>!__orig.has(c.uid)).map(c=>c.def.id)");assert.equal(mine.length,1,'8d setup: our Spy copied a card');
   t.run("const c=G.hand.p.find(c=>!__orig.has(c.uid));place('p',c,1);unplace(c);");
   const r=W(t,'p',200);base(r,'8d '+ef);ownExact(r,'8d '+ef);
   if(ef!=='kee')assert.equal(r.groups,0,'8d: an other-faction copy is never ambiguous');}
  // 8d'. Our Spy copies an opponent card whose id we already hold as an original (Keeper mirror): the arrival
  // is certainly the copy, the start draw an original, so our deck stays exact (no ambiguity).
  {let t;for(let seed=30;;seed++){assert(seed<90,"8d' setup: no seed copies an id we hold");
    t=boot(seed);t.run(HELP);t.run(`__setup('kee','kee',['k3','k1','k2','k4'],['k1','k2','k4','k12']);setAiStrategy('e','hold');setAiStrategy('p','hold');`);
    t.run("strategistRemember(observe('p'));place('p',__card('p','k3'),0);");await t.run('endTurn()');
    const cp=J(t,"G.hand.p.filter(c=>!__orig.has(c.uid)).map(c=>c.def.id)");if(cp.length===1&&['k1','k2','k4'].includes(cp[0]))break;}
   const r=W(t,'p',200);base(r,"8d'");assert.equal(r.groups,0,"8d': an arrival with the id of a known original is a copy (no ambiguous group)");ownExact(r,"8d'");}
  // 8e. The opponent's copy is discarded (Astromancer hero effect) or destroyed after its reveal: no unknown
  // copy remains, nothing falls back.
  for(const how of ['discard','destroy']){
   const t=boot(25);t.run(HELP);t.run(`__setup('ast','kee',['a1','a2','a4','a6'],['k3','k6','k8','k12']);setAiStrategy('e','hold');setAiStrategy('p','hold');`);
   t.run("strategistRemember(observe('p'));for(const [id,l] of [['a2',0],['a4',1],['a6',0]])place('p',__card('p',id),l);");await t.run('endTurn()');
   const d2=t.run("G.hand.p.find(c=>c.def.id!=='a1').def.id");
   t.run(`strategistRemember(observe('p'));place('p',__card('p','${d2}'),0);place('e',__card('e','k3'),1);`);await t.run('endTurn()');
   if(how==='discard')t.run("const c=G.hand.e.find(c=>!__orig.has(c.uid));G.hand.e.splice(G.hand.e.indexOf(c),1);G.discard.e.push(c);draw('e');");
   else{t.run("strategistRemember(observe('p'));place('e',G.hand.e.find(c=>!__orig.has(c.uid)),2);");await t.run('endTurn()');t.run("destroy(G.board[2].find(c=>c.owner==='e'&&!__orig.has(c.uid)));");}
   const r=W(t,'p',100);base(r,'8e '+how);ownExact(r,'8e '+how);
   assert(r.out.every(w=>copiesOf(w).length===0&&[...w.hand,...w.hidden].every(x=>FAC[x.id]==='kee')),`8e ${how}: no unknown copy remains`);}
  // 8f. Real matches with a Keeper on either side (mirror included), the observer on p and on e, against the
  // Tactician and the Novice. At every planning point: counts, no fallback, exact own deck, copied cards only
  // from what we really held, and the real opponent hidden cards and copies are among the modelled states.
  const cov={points:0,spyTurns:new Set(),hiddenCopy:0,handCopy:0,ownCopy:0,hidden1:0,sides:new Set(),combos:new Set()};
  for(const [pf,ef] of [['kee','kee'],['kee','eng'],['eng','kee'],['kee','ast'],['ast','kee']])for(const obsSide of ['p','e'])for(const opp of ['tactician','novice'])for(const seed of [61,62,63,64,65,66,67,68,69,70,71,72]){
   const t=boot(seed*7+pf.length);t.run(HELP);const tag=`8f ${pf}/${ef} ${obsSide} vs ${opp}#${seed}`;
   t.run(`var __held=new Set(),__checks=[],__spy=[];const __sp=CARDS.find(d=>d.id==='k3'),__or=__sp.onReveal;__sp.onReveal=c=>{if(G===__realG)__spy.push(G.turn);__or(c);};var __realG=null,__bud={};const __bt=beginTurnState;beginTurnState=function(){__bt();if(G===__realG)for(const o of ['p','e'])__bud[o]=G.turn+(G.discount[o]?1:0)-surchargeOf(o);};
    registerAiStrategy({id:'watch',version:'test-1',name:'watch',plan(ctx){for(const c of G.hand['${obsSide}'])__held.add(c.def.id);__checks.push(__worlds('${obsSide}',40));
     const r=__checks[__checks.length-1];if(r.real.hidden.some(x=>x.copy)||r.real.hand.some(x=>x.copy)||r.real.hidden.length===1)r.extra=__worlds('${obsSide}',500,1000);
     r.bud=G.turn===1?1:__bud['${obsSide==='p'?'e':'p'}'];r.held=[...__held];for(const c of G.hand['${obsSide}'])if(!__orig.has(c.uid))r.ownCopy=true;tacticianPlan(ctx);},choose:(ctx,req)=>tacticianPick(ctx.side,req,false)});
    FAST=true;newGame('${pf}');G.fac.e='${ef}';G.board.forEach(l=>{for(let i=l.length-1;i>=0;i--)if(l[i].owner==='e')l.splice(i,1);});
    G.deck.e=shuffle(CARDS.filter(c=>c.f==='${ef}').map(d=>inst(d,'e')));G.hand.e=[];for(let i=0;i<4;i++)draw('e');G.spent.e=0;G.discount.e=0;
    __orig=new Set([...G.deck.p,...G.deck.e,...G.hand.p,...G.hand.e].map(c=>c.uid));
    __realG=G;setAiStrategy('${obsSide}','watch');setAiStrategy('${obsSide==='p'?'e':'p'}','${opp}');if('${obsSide}'==='e')strategistMemory.e={turn:0,byTurn:{}};aiPlan('e');`);
   for(let i=0;i<6;i++)await t.run("(async()=>{aiPlan('p');await endTurn()})()");
   const checks=J(t,'__checks');for(const x of J(t,'__spy'))cov.spyTurns.add(x);cov.sides.add(obsSide);cov.combos.add(pf+'/'+ef);
   for(const [i,r] of checks.entries()){const tg=`${tag} turn ${i+1}`;cov.points++;base(r,tg);ownExact(r,tg);if(r.ownCopy)cov.ownCopy++;
    for(const w of r.out)for(const id of copiesOf(w))assert(r.held.includes(id),`${tg}: copied card ${id} never was in our hand`);
    for(const w of [...r.out,...(r.extra?r.extra.out:[])])if(w.hidden.length&&w.hidden.every(x=>x.id!=='?'))assert(w.hidden.reduce((a,x)=>a+x.cost,0)<=r.bud,`${tg}: face-down cards exceed the real energy ${r.bud}: ${JSON.stringify(w.hidden)}`);
    if(r.extra){base(r.extra,tg+' (extended)');const all=[...r.out,...r.extra.out];
     for(const x of r.real.hidden.filter(x=>x.copy)){cov.hiddenCopy++;assert(all.some(w=>w.hidden.some(y=>y.copy&&y.id===x.id)),`${tg}: real face-down copy ${x.id} never modelled`);}
     for(const x of r.real.hand.filter(x=>x.copy)){cov.handCopy++;assert(all.some(w=>w.hand.some(y=>y.copy&&y.id===x.id)),`${tg}: real copy ${x.id} in hand never modelled`);}
     if(r.real.hidden.length===1){cov.hidden1++;assert(all.some(w=>w.hidden[0].id===r.real.hidden[0].id),`${tg}: real face-down card ${r.real.hidden[0].id} never modelled`);}}
   }
  }
  assert(cov.hiddenCopy>=5&&cov.handCopy>=20&&cov.ownCopy>0&&cov.hidden1>0,'8f coverage: real face-down copies, copies in hand, own copies and single face-down cards occurred');
  assert(cov.spyTurns.size>=4,'8f coverage: Spy reveals on at least four different turns');
  done.push(`unknown-card lifecycle (8a–8e scripted; ${cov.points} real planning points in ${cov.combos.size} faction pairs, both sides; Spy reveals on turns ${[...cov.spyTurns].sort().join(',')}; ${cov.hiddenCopy} face-down and ${cov.handCopy} in-hand real copies, ${cov.hidden1} single face-down cards modelled)`);
 }
 console.log(`PASS: strategist ${done.join(', ')}; ${plans} plans: phase plan, no illegal action, no side effects, no real RNG use`);
})().catch(e=>{console.error(e);process.exitCode=1});
