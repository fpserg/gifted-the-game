// Boundary checks of the screening variants. Usage: node check.cjs <variant>
'use strict';
const assert=require('assert'),os=require('os'),path=require('path');
const v=process.argv[2];
process.argv=[process.argv[0],'check','0','1',path.join(os.tmpdir(),'chk-'+v+'-'+process.pid+'.ndjson'),v];
const {c}=require('./run.cjs'),run=s=>c.run(s);
run(`FAST=true;var T=(locs=['forge','waste','library'])=>{newGame('eng');G.turn=4;G.board=[[],[],[]];G.lost=undefined;G.locs=locs.map(id=>LOCS.find(x=>x.id===id));G.locRev=[false,false,false];AI_PUBLIC_HISTORY.delete(G);};
 var put=(o,id,l,rev=true)=>{const x=inst(CARDS.find(d=>d.id===id),o);x.revealed=rev;x.pending=!rev;x.lane=l;G.board[l].push(x);return x;};
 var play=(o,id,l)=>{const x=put(o,id,l,false);revealCard(x);return x;};`);
const has=k=>({e2:['e2','e2e6','e2R3','e2e4R3'],e4:['e4','e2e4R3'],e6:['e6','e2e6']})[k]?.includes(v)||v.includes('pack');
// e2: 2 power artifact without effect (variant) / 1 power with the random buff (base)
run(`T();var o=put('p','e11',0),m=play('p','e2',0)`);
assert.deepEqual(run('JSON.stringify([m.def.power,!!m.def.art,o.buff])'),JSON.stringify(has('e2')?[2,true,0]:[1,false,1]));
// e4: 0,1,2 other cards
for(const n of [0,1,2]){run(`T();var ts=[${'put("p","e11",0),'.repeat(n)}],m=play('p','e4',0)`);
 assert.equal(run('m.buff'),has('e4')&&n<2?1:0,'e4 self '+n);assert.equal(run('ts.every(t=>t.buff===1)'),true);}
// e6: local artifact 3; elsewhere 2; none 0; both => 3 once; face-down and enemy artifacts do not count
const e6=(setup,base,variant)=>{run(`T();${setup};var s=play('p','e6',0)`);assert.equal(run('s.buff'),has('e6')?variant:base,'e6 '+setup);};
e6(`put('p','e8',0)`,3,3);e6(`put('p','e8',1)`,0,2);e6(`0`,0,0);e6(`put('p','e8',0);put('p','e8',1)`,3,3);e6(`put('p','e8',1,false)`,0,0);e6(`put('e','e8',1)`,0,0);
// e12
const e12=(setup,live,dead)=>{run(`T();${setup};var s=play('p','e12',0)`);
 const want=v.includes('R3')?Math.min(9,3*(live+dead)):v==='packR23'?Math.min(9,2*live+3*dead):2*live;assert.equal(run('s.buff'),want,`e12 L=${live} D=${dead}`);};
e12(`0`,0,0);e12(`put('p','e11',0);put('p','e11',0)`,2,0);e12(`destroy(put('p','e11',0))`,0,1);
e12(`destroy(put('p','e11',1));destroy(put('e','e11',0));destroy(put('p','e11',0,false))`,0,0);
e12(`put('p','e11',0);put('p','e11',0);destroy(put('p','e11',0))`,2,1);
e12(`for(var i=0;i<4;i++)destroy(put('p','e11',0))`,0,4);
e12(`put('p','e11',0);put('p','e11',0);put('p','e11',0)`,3,0);
// the counter reaches the AI world through the public observation
if(v.includes('R3')){
 run(`T();destroy(put('p','e11',0));destroy(put('e','e11',2));G.phase='plan'`);
 for(const s of ['p','e'])assert.equal(run(`JSON.stringify(tacticianState(observe('${s}')).lost)`),JSON.stringify({p:[1,0,0],e:[0,0,1]}));
 assert.equal(run(`JSON.stringify(tacticianClone(tacticianState(observe('p'))).lost.p)`),'[1,0,0]');
 assert.equal(run(`(()=>{const st=tacticianState(observe('p'));return runAiSandbox(st,1,()=>{const x=inst(CARDS.find(d=>d.id==='e12'),'p');x.lane=0;G.board[0].push(x);revealCard(x);return x.buff;});})()`),3);
 // nested world (Strategist models the opponent's answer from inside a world): the counter must survive
 assert.equal(run(`runAiSandbox(tacticianState(observe('e')),1,()=>JSON.stringify(tacticianState(observe('p')).lost))`),JSON.stringify({p:[1,0,0],e:[0,0,1]}));
}
// H1: winner of the Arena lane
const h1=v.startsWith('H1'),arena=(setup,base,alt)=>assert.equal(run(`T(['arena','forge','library']);G.locRev=[true,false,false];${setup};String(laneWinner(0))`),h1?alt:base,'arena '+setup);
arena(`0`,'null','null');arena(`put('p','e11',0)`,'e','p');arena(`put('e','e11',0)`,'p','e');
arena(`put('p','e11',0);put('e','e8',0)`,'e','e');arena(`put('p','e8',0);put('e','e8',0)`,'null','null');
arena(`put('p','e11',0);put('e','e8',0,false)`,'e','p');arena(`put('p','e11',0);destroy(put('e','e8',0))`,'e','p');
arena(`var z=put('p','e1',0);z.buff=-3`,'null','p');arena(`var z=put('p','e1',0);z.buff=-9;put('e','e1',0)`,'p','p');
arena(`G.locDisabledUntil[0]=99;put('p','e11',0)`,'p','p');
// the AI value agrees with the real rule in a final position
for(const s of ['put("p","e11",0)','put("e","e11",0)','put("p","e11",0);put("e","e8",0)','0']){
 const w=run(`T(['arena','forge','library']);G.locRev=[true,true,true];G.turn=6;${s};String(laneWinner(0))`);
 const ai=run(`runAiSandbox(G,1,()=>{const x=tacticianLane({turn:6,side:'p',foe:{handCount:0},lanes:[0,1,2].map(l=>({lane:l,foePendingCount:0,foeCanPlay:false}))},0,'p');return x.tie?'null':x.win?'p':'e';})`);
 assert.equal(ai,w,'AI lane value '+s);}
// k8: steals 3 unless switched off
run(`T();var o=put('e','e11',0),th=play('p','k8',0)`);assert.equal(run('o.buff+":"+th.buff'),v.startsWith('k8off')?'0:0':'-3:3');
console.log('PASS',v);process.exit(0);
