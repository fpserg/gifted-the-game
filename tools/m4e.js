(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.turn=4;
 G.locs=['treasury','arena','observatory'].map(id=>LOCS.find(l=>l.id===id));G.locRev=[true,true,true];
 for(let l=0;l<3;l++)for(let k=0;k<4;k++)for(const s of ['p','e']){const c=G.hand[s].shift()||G.deck[s].shift();if(c){G.hand[s].push(c);try{place(s,c,l)}catch(e){}}}
 while(G.hand.p.length<4&&G.deck.p.length)G.hand.p.push(G.deck.p.pop());G.spent.p=0;G.info=null;render();await W(200);const h=document.getElementById('hand').getBoundingClientRect(),e=document.getElementById('end').getBoundingClientRect();
 return {docScroll:document.scrollingElement.scrollHeight-innerHeight,handBottomOver:+(h.bottom-innerHeight).toFixed(1),endBottomOver:+(e.bottom-innerHeight).toFixed(1),vh:innerHeight};})()
