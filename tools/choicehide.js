(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));
 try{closeOv()}catch{};pickedHero='ast';heroPick();startMatch(false);G.turn=3;render();await W(300);
 const vis=sel=>[...document.querySelectorAll(sel)].filter(e=>{const r=e.getBoundingClientRect();return getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden'&&r.height>2&&r.bottom>0&&r.top<innerHeight;}).length;
 const before={rules:vis('.loc .lt'),hand:vis('#hand .hc'),handCount:document.getElementById('hand').children.length};
 for(const k of ['list-card','board-card','lane']){}
 UI_VIEW.chooseCard('list-card','x',[...G.deck.p.slice(0,3)],true);await W(150);
 const during={rules:vis('.loc .lt'),hand:vis('#hand .hc')};finishAstroChoice(null);await W(100);
 const after={rules:vis('.loc .lt'),hand:vis('#hand .hc')};
 return {vw:innerWidth,vh:innerHeight,before,during,after};})()
