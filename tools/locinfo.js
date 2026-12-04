(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));
 try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);render();await W(300);
 const info=document.getElementById('info'),lt=document.querySelector('.loc .lt');const out=[];
 for(const L of LOCS){G.info=`<b>${L.icon} ${locName(L)}</b><br>${locText(L)}`;render();await W(30);
  out.push({id:L.id,clientH:info.clientHeight,scrollH:info.scrollHeight,hiddenPx:info.scrollHeight-info.clientHeight,chars:locText(L).length});}
 const ltcs=lt?getComputedStyle(lt):null;
 return {vw:innerWidth,vh:innerHeight,boardRuleDisplay:ltcs&&ltcs.display,infoFont:getComputedStyle(info).fontSize,maxHiddenPx:Math.max(...out.map(o=>o.hiddenPx)),needScroll:out.filter(o=>o.hiddenPx>1).map(o=>o.id+':'+o.hiddenPx),n:out.length};})()
