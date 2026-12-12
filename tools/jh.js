(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(200);
 const L=[...LOCS].sort((a,b)=>locName(b).length-locName(a).length)[0];logLines.length=0;
 say(tx('log.blocked','⛔ Соперник не сможет играть в '+L.name+' на следующем ходу',{loc:locName(L)}));say(tx('log.suppressed','⏸ Правило локации «'+L.name+'» отключено на следующем ходу',{loc:locName(L)}));render();await W(100);
 const g=document.getElementById('log');const cs=getComputedStyle(g);return {ch:g.clientHeight,sh:g.scrollHeight,lh:cs.lineHeight,lines:+(g.clientHeight/parseFloat(cs.lineHeight)).toFixed(2)};})()
