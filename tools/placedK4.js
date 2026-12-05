(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));
 try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.turn=6;render();await W(300);
 let placed=0;for(let l=0;l<3;l++){for(let k=0;k<4;k++){for(const s of ['p','e']){const c=G.hand[s].shift()||G.deck[s].shift();if(c){G.hand[s].push(c);try{place(s,c,l);placed++;}catch(e){}}}}}
 G.spent.p=0;G.info=null;render();await W(200);return {placed,phase:G.phase,mc:document.querySelectorAll('#board .mc').length};})()
