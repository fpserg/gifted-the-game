(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);logLines.length=0;say("⏸ Правило локации «Сокровищница» отключено на следующем ходу");say("Ты: «Хрустальный купол» · Враг: «Звездопад»");
 const t=(window.__T||'forge,waste,treasury').split(',');const deckP=[...G.deck.p,...G.hand.p],deckE=[...G.deck.e,...G.hand.e];
 G.turn=4;G.phase='plan';G.locs=t.map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];
 let u=20000;for(let l=0;l<3;l++)G.board[l]=[];for(let l=0;l<3;l++)for(let i=0;i<4;i++){G.board[l].push({uid:u++,def:deckE[(l*4+i)%deckE.length].def,owner:'e',revealed:true,lane:l,pending:false,buff:0,paid:0});G.board[l].push({uid:u++,def:deckP[(l*4+i)%deckP.length].def,owner:'p',revealed:true,lane:l,pending:false,buff:0,paid:0});}
 G.hand.p=deckP.slice(0,5).map((c,i)=>({...c,uid:30000+i}));G.hand.e=deckE.slice(0,7).map((c,i)=>({...c,uid:31000+i}));
 const lc=[...CARDS].sort((a,b)=>cardText(b).length-cardText(a).length)[0];G.info=cardInfo({def:lc,revealed:true});render();await W(200);return lc.id;})()
