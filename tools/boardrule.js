(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));
 try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);render();await W(300);
 const lt=document.querySelector('.loc .lt');if(!lt)return {noLt:true};const cs=getComputedStyle(lt);const out=[];
 for(const L of LOCS){lt.textContent=locText(L);await W(20);out.push({id:L.id,hidden:lt.scrollHeight-lt.clientHeight,font:cs.fontSize});}
 return {vw:innerWidth,vh:innerHeight,display:cs.display,overflowY:cs.overflowY,clientH:lt.clientHeight,needScroll:out.filter(o=>o.hidden>2).map(o=>o.id+':'+o.hidden)};})()
