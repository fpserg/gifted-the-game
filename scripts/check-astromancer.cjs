// #109: a10 moves one revealed opposing card out of its location; no hidden luck guarantee.
const A=require('./attest-lib.cjs'),assert=require('assert');
const c=A.makeContext(A.buildSource()),run=s=>c.run(s);
run(`FAST=true;var T=(locs=['forge','waste','library'],turn=5)=>{newGame('ast');G.turn=turn;G.board=[[],[],[]];G.locs=locs.map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];G.locDisabledUntil=[0,0,0];G.blockedUntil={p:[0,0,0],e:[0,0,0]};};
 var put=(o,id,l)=>{const x=inst(CARDS.find(d=>d.id===id),o);x.revealed=true;x.lane=l;G.board[l].push(x);return x;};
 var pull=(o,self,lane)=>{const it=astroSteps(self);let r=it.next();const seen=[];while(!r.done){const q=r.value;seen.push(q);r=it.next(q.kind==='card'?q.options[0]:lane===undefined?q.options[0]:lane);}return seen;};`);
// moves only an opposing card from its own location, keeps bonuses, can be declined
run(`T();var me=put('p','a10',0),foe=put('e','a11',0),own=put('p','a1',0),far=put('e','a11',1);foe.buff=3`);
assert.deepEqual(JSON.parse(run(`JSON.stringify((()=>{const it=astroSteps(me),q=it.next().value;return {ids:q.options.map(x=>x.uid===foe.uid),optional:q.optional};})())`)),{ids:[true],optional:true});
run(`pull('p',me,2)`);assert.equal(run('foe.lane'),2);assert.equal(run('foe.buff'),3);assert.equal(run('own.lane===0&&far.lane===1'),true);
run(`T();me=put('p','a10',0);foe=put('e','a11',0);{const it=astroSteps(me);it.next();it.next(null);}`);assert.equal(run('foe.lane'),0);
// destinations follow the opponent's current placement rules
run(`T(['forge','tower','fog'],5);me=put('p','a10',0);foe=put('e','a11',0);put('e','a1',1);put('e','a1',1)`);
assert.equal(run('pull("p",me).length'),0,'full Tower and closed Fog leave no destination');
run(`T();me=put('p','a10',0);foe=put('e','a11',0);G.blockedUntil.e[1]=G.turn`);assert.equal(run('JSON.stringify(pull("p",me)[1].options)'),'[2]');
run(`T();me=put('p','a10',0)`);assert.equal(run('pull("p",me).length'),0,'no target');
// the AI does not move a card when that only hurts it (legacy opponent) and takes a winning move
run(`T(['forge','library','well'],6);me=put('e','a10',0);var x=put('p','a1',0);put('e','a11',1)`);
run(`T(['forge','library','well'],6);me=put('e','a10',0);x=put('p','a11',0);put('p','a1',1);put('e','a1',1)`);
assert.equal(run('pullGain(x,2,"e")>0'),true);assert.equal(run('x.lane'),0,'pullGain restores the board');
// Well of Luck is a plain 50% even with a10 on the board
run(`T();put('p','a10',0)`);const n=run('let k=0;for(let i=0;i<200;i++)k+=luck("p");k');assert(n>60&&n<140,'luck '+n);
// an active Crooked Arena is never a destination; once Galaxy switches its rule off it is one
run(`T(['forge','arena','well'],5);me=put('p','a10',0);foe=put('e','a11',0)`);assert.equal(run('JSON.stringify(pull("p",me)[1].options)'),'[2]');
run(`T(['forge','arena','well'],5);me=put('p','a10',0);foe=put('e','a11',0);G.locDisabledUntil[1]=RULE_OFF`);assert.equal(run('JSON.stringify(pull("p",me)[1].options)'),'[1,2]');
console.log('PASS: Astromancer pull');
