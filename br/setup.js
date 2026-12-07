(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);render();await W(400);
 {const r0=Math.random;window.__draws=0;Math.random=function(){window.__draws++;return r0.call(Math);};}
 window.__reset=(selCard)=>{G.locs=LOCS.slice(0,3);G.locRev=[true,true,true];G.turn=3;G.spent={p:0,e:0};G.phase='plan';G.blockedUntil.p[0]=G.turn;G.blockedUntil.e[1]=G.turn;G.locDisabledUntil[2]=G.turn;
  G.hand.p=G.hand.p.filter(c=>c.def.id!=='e1');G.hand.p.push(inst(CARDS.find(d=>d.id==='e1'),'p'));G.sel=selCard?G.hand.p[G.hand.p.length-1].uid:null;G.info=null;try{closeOv()}catch{};render();return true;};
 window.__snap=()=>{const ls={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);ls[k]=localStorage.getItem(k);}
  return JSON.stringify({G:JSON.stringify(G,(k,v)=>k==='info'?undefined:v instanceof Set?[...v]:v),UID:typeof UID!=='undefined'?UID:null,log:logLines.slice(),choice:astroChoice?{kind:astroChoice.kind,title:astroChoice.title,n:(astroChoice.cards||astroChoice.lanes||[]).length}:null,
   ls,draws:window.__draws,rngIsMatch:rng===MATCH_RNG,tut:typeof tutorialActive!=='undefined'?tutorialActive:null,mode:typeof gameMode!=='undefined'?gameMode:null});};
 __reset(true);return {lanes:[...document.querySelectorAll('#board button.loc-status')].map(b=>b.getAttribute('aria-label')),marks:[...document.querySelectorAll('#board .st-mark')].map(m=>m.textContent+'|'+m.getAttribute('aria-hidden'))};})()
