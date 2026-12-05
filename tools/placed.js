(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));
 try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);render();await W(300);
 // give enough energy/turn for setup only (measurement state, not a rules test)
 G.turn=6;for(const L of G.locs||[]){}
 let placed=0;for(let l=0;l<3;l++){for(let k=0;k<2;k++){const c=G.hand.p.shift()||G.deck.p.shift();if(c){c.owner='p';try{place('p',c,l);placed++;}catch(e){}}}}
 render();await W(200);
 const ms=[...document.querySelectorAll('#board .mc')].map(m=>{const r=m.getBoundingClientRect();return {w:+r.width.toFixed(1),h:+r.height.toFixed(1),pending:m.classList.contains('pending')||null};});
 const lanes=[...document.querySelectorAll('#board .lane')].map(x=>{const r=x.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]});
 const minH=Math.min(...ms.map(x=>x.h)),minW=Math.min(...ms.map(x=>x.w));
 return {vw:innerWidth,vh:innerHeight,placed,n:ms.length,minW,minH,cards:ms.slice(0,6),lanes,docScroll:document.scrollingElement.scrollHeight-innerHeight};})()
