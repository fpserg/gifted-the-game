(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.fac.e='ast';render();await W(200);
 const b=document.querySelector('#eWho b');const rg=document.createRange();rg.selectNodeContents(b);const r=rg.getBoundingClientRect();return {rect:[r.left,r.top,r.width,r.height],color:getComputedStyle(b).color,dpr:devicePixelRatio};})()
