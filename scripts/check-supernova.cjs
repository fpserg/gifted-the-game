// #111: a12 Blast wave — the card Supernova moves gets +4; no move, no bonus.
const A=require('./attest-lib.cjs'),assert=require('assert');
const c=A.makeContext(A.buildSource()),run=s=>c.run(s);
run(`FAST=true;var T=(locs=['forge','waste','library'],turn=6)=>{newGame('ast');setAiStrategy('p','strategist');setAiStrategy('e','strategist');G.turn=turn;G.board=[[],[],[]];G.locs=locs.map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];G.locDisabledUntil=[0,0,0];G.blockedUntil={p:[0,0,0],e:[0,0,0]};};
 var put=(o,id,l)=>{const x=inst(CARDS.find(d=>d.id===id),o);x.revealed=true;x.lane=l;G.board[l].push(x);return x;};
 var blast=(self,lane)=>{const it=astroSteps(self);let r=it.next();const seen=[];while(!r.done){const q=r.value;seen.push(q);r=it.next(q.kind==='card'?q.options[0]:lane);}return seen;};`);
run(`T();var me=put('p','a12',0),x=put('p','a11',2)`);run(`blast(me,1)`);
assert.equal(run('x.lane'),1);assert.equal(run('x.buff'),4);assert.equal(run('me.buff'),0);
// declining the card or the location gives nothing
run(`T();me=put('p','a12',0);x=put('p','a11',2);{const it=astroSteps(me);it.next();it.next(null);}`);assert.equal(run('x.lane===2&&x.buff===0'),true);
run(`T();me=put('p','a12',0);x=put('p','a11',2)`);run(`blast(me,null)`);assert.equal(run('x.lane===2&&x.buff===0'),true);
// an active Crooked Arena may be left or entered
run(`T(['forge','arena','well']);me=put('p','a12',0);x=put('p','a11',2)`);assert.equal(run('JSON.stringify(blast(me,1)[1].options)'),'[0,1]');assert.equal(run('x.buff'),4);
// full Tower and closed Fog Market are not destinations
run(`T(['tower','forge','fog']);me=put('p','a12',1);x=put('p','a11',1);put('p','a1',0);put('p','a1',0)`);assert.equal(run("(()=>{const q=blast(me,1);return q[0].options.includes(x)+':'+JSON.stringify(q[1].options)})()"),'false:[1]');
// the AI helper restores the board and the bonus
run(`T();me=put('p','a12',0);x=put('p','a11',2);pullGain(x,1,'p',4)`);assert.equal(run('x.lane===2&&x.buff===0&&G.board[2].includes(x)'),true);
console.log('PASS: Supernova blast wave');
