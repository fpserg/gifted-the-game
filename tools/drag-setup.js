(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));
 try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.turn=6;render();await W(300);
 const R=Math.random;window.__rng=0;Math.random=function(){window.__rng++;return R.apply(this,arguments)};
 const c=G.hand.p[G.hand.p.length-1];place('p',c,2);window.__pend=c.uid;G.spent.p=0;G.info=null;render();await W(100);
 return {hand:G.hand.p.length,pend:c.uid,phase:G.phase};})()
