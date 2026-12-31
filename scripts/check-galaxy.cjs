// #107: a7 Galaxy, variant B — the chosen location rule is off for the rest of the battle, any turn.
const A=require('./attest-lib.cjs'),assert=require('assert');
const c=A.makeContext(A.buildSource());
const run=s=>c.run(s);
run(`FAST=true;var T=(loc,turn=2)=>{newGame('ast');G.turn=turn;G.board=[[],[],[]];G.locs=[LOCS.find(x=>x.id===loc),...LOCS.filter(x=>x.id!==loc).slice(0,2)];G.locRev=[true,false,false];G.locDisabledUntil=[0,0,0];};
 var galaxy=(o,lane)=>{const g=astroSteps({def:{id:'a7'},owner:o,lane});let r=g.next(),req=r.value;if(!r.done)g.next(req.options[0]);return req?req.options:null;};
 var put=(o,id,l)=>{const x=inst(CARDS.find(d=>d.id===id),o);x.revealed=true;x.lane=l;G.board[l].push(x);return x;};`);
// every location: off from the choice to the end of the battle, including turn 6
for(const id of run('LOCS.map(l=>l.id)'))for(const turn of [1,6]){
 run(`T('${id}',${turn});galaxy('p',0)`);
 for(let t=turn;t<=6;t++)assert.equal(run(`locationRuleDisabled(0,${t})`),true,`${id}: turn ${t}`);
 assert.equal(run('locationRuleDisabled(1,6)'),false);
}
// an already disabled or hidden location is not offered again
run(`T('arena');galaxy('p',0)`);assert.equal(run(`JSON.stringify((()=>{const g=astroSteps({def:{id:'a7'},owner:'e',lane:0});const r=g.next();return r.done?[]:r.value.options;})())`),'[]');
// continuous rules stop at once: arena (lower power wins), waste (-1), tower (2 slots), fog (turns 1-4)
run(`T('arena',6);put('p','a7',0);put('e','e1',0)`);const before=run('laneWinner(0)');run(`galaxy('p',0)`);assert.equal(before,'e');assert.equal(run('laneWinner(0)'),'p');
run(`T('waste');var w=put('p','a7',0)`);const low=run('power(w)');run(`galaxy('p',0)`);assert.equal(run('power(w)'),low+1);
run(`T('tower')`);const cap=run("capOf(0)");run(`galaxy('p',0)`);assert.equal(cap,2);assert.equal(run("capOf(0)"),4);
run(`T('fog',5);G.energy=9;var h=inst(CARDS.find(d=>d.id==='a1'),'p');G.hand.p=[h];G.phase='plan'`);assert.equal(run("canPlay('p',0,6)"),false);run(`galaxy('e',0)`);assert.equal(run("canPlay('p',0,6)"),true);
// a bonus already granted stays
run(`T('forge');var f=put('p','a7',0);f.buff=1`);const boosted=run('power(f)');run(`galaxy('p',0)`);assert.equal(run('power(f)'),boosted);
// the AI world rebuild keeps the rule off until the end of the battle
run(`T('arena');galaxy('p',0)`);assert.equal(run(`observe('e').lanes[0].ruleDisabled`),true);
console.log('PASS: Galaxy variant B');
