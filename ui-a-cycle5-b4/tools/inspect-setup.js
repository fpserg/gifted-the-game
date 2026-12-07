(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);
 G.turn=4;G.phase='plan';G.spent.p=0;G.locs=['treasury','forge','waste'].map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];
 G.blockedUntil={p:[4,0,0],e:[0,4,0]};G.locDisabledUntil=[0,0,5];render();await W(200);return [laneStatusText(0),laneStatusText(1),laneStatusText(2)];})()
