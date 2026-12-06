(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));
 try{closeOv()}catch{};pickedHero='ast';heroPick();startMatch(false);G.turn=3;render();await W(300);
 const R=Math.random;window.__rng=0;Math.random=function(){window.__rng++;return R.apply(this,arguments)};
 window.__res='pending';const cards=[...G.deck.p.slice(0,5)];window.__want=cards.map(c=>c.uid);
 UI_VIEW.chooseCard('list-card',tx('choice.title.default','Выбор карты'),cards,true).then(v=>window.__res=v?v.uid:null);await W(200);window.__ac=astroChoice;
 return {opts:document.querySelectorAll('.astro-inline-option').length,view:!!document.querySelector('#viewBoardBtn')};})()
