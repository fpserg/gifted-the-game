// SI own reachability simulation (in-memory, seeded, AI vs AI, normal mode). Records plan-phase states (after the hero side planned):
// empty own hand, own cards per lane, own cards on board.
const fs=require('fs');const src=fs.readFileSync(process.argv[2],'utf8');const N=+process.argv[3]||3000;const aiP=process.argv[4]||'novice',aiE=process.argv[5]||'novice';
let st=20261212;const M=Object.create(Math);M.random=()=>((st=(Math.imul(st,1664525)+1013904223)>>>0)/4294967296);
const run=new Function('Math',src+`
return async function(N,aiP,aiE){FAST=true;setAiStrategy('p',aiP);setAiStrategy('e',aiE);const S={plans:0,emptyHand:0,emptyHandLane2Own4:0,lane2Own4:0,anyLaneOwn4:0,maxOwn:0,ownHist:{},emptyHandOwnHist:{},examples:[]};
 const facs=['eng','ast','kee'];
 for(let n=0;n<N;n++){UID=1;logLines=[];newGame(facs[n%3]);
  for(let t=1;t<=6;t++){aiPlan('p');S.plans++;const own=[0,1,2].map(l=>G.board[l].filter(c=>c.owner==='p').length);const tot=own[0]+own[1]+own[2];
   S.ownHist[tot]=(S.ownHist[tot]||0)+1;S.maxOwn=Math.max(S.maxOwn,tot);if(own[2]>=4)S.lane2Own4++;if(own.some(x=>x>=4))S.anyLaneOwn4++;
   if(G.hand.p.length===0){S.emptyHand++;S.emptyHandOwnHist[own.join('')]=(S.emptyHandOwnHist[own.join('')]||0)+1;if(own[2]>=4){S.emptyHandLane2Own4++;if(S.examples.length<5)S.examples.push({n,t,fac:G.fac.p,own:own.join(''),locs:G.locs.map(l=>l.id).join(',')});}}
   await endTurn();}}
 return S;};`)(M);
run(N,aiP,aiE).then(S=>console.log(JSON.stringify(S))).catch(e=>{console.error(e.stack);process.exit(1);});
