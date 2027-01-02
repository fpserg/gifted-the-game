// #67 (PO 02.01.2027): Beetle is a 1-cost 2-power artifact without an effect; Great Machine counts own cards
// here and own cards destroyed here (+3 each, at most +9); difficulty choice; match log starts empty.
const assert=require('assert'),path=require('path'),L=require('./attest-lib.cjs');
process.chdir(path.resolve(__dirname,'..'));
const c=L.makeContext(L.buildSource()),run=s=>c.run(s),json=s=>JSON.parse(run(`JSON.stringify(${s})`));
assert.deepStrictEqual(json("(d=>[d.cost,d.power,!!d.art,typeof d.onReveal])(CARDS.find(d=>d.id==='e2'))"),[1,2,true,'undefined']);
run(`var at=(id,o,l)=>{const x=inst(CARDS.find(d=>d.id===id),o);x.lane=l;x.revealed=true;G.board[l].push(x);return x;};
var machine=(here,dead)=>{newGame('eng');G.board=[[],[],[]];G.lost=undefined;const gone=[];for(let i=0;i<dead;i++)gone.push(at('e1','p',0));gone.forEach(destroy);
 for(let i=0;i<here;i++)at('e3','p',0);const m=at('e12','p',0);m.def.onReveal(m);return m.buff;};`);
for(const [here,dead,buff] of [[0,0,0],[1,0,3],[1,1,6],[0,2,6],[3,0,9],[2,3,9]])assert.strictEqual(run(`machine(${here},${dead})`),buff,`here ${here}, destroyed ${dead}`);
// Destroyed cards count only in their own location, and the counter is part of what both sides observe.
run("machine(0,0);G.board=[[],[],[]];at('e1','p',1);destroy(G.board[1][0]);var m2=at('e12','p',0);m2.def.onReveal(m2);");
assert.strictEqual(run('m2.buff'),0);
assert.deepStrictEqual(json("observe('e').lost.p"),[0,1,0]);
assert.deepStrictEqual(json("tacticianState(observe('e')).lost.p"),[0,1,0]);
for(const id of ['novice','tactician','strategist']){run(`setAiStrategy('e','${id}')`);run("newGame('eng')");assert.strictEqual(run('aiSides.e'),id);}
run("say('old match');newGame('eng')");
assert.ok(!run('logLines').includes('old match'));
assert.ok(!json('matchLog').some(x=>x[1]==='old match'));
console.log('PASS engineer rules');
