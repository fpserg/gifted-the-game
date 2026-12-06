(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const out=[];
 const ids=LOCS.map(l=>l.id);
 for(const K3 of [3,4])for(const lane of [0,1,2,-1])for(let t=0;t<3;t++){const pf='eng';
  try{closeOv()}catch{};pickedHero=pf;heroPick();startMatch(false);G.turn=6;
  // three locations: rotate through all 9 so every rule appears in every lane position
  G.locs=[LOCS[(t*3)%LOCS.length],LOCS[(t*3+1)%LOCS.length],LOCS[(t*3+2)%LOCS.length]];G.locRev=[true,true,true];
  for(let l=0;l<3;l++)if(lane<0||l===lane)for(let k=0;k<K3;k++)for(const s of ['p','e']){const c=G.hand[s].shift()||G.deck[s].shift();if(c){G.hand[s].push(c);try{place(s,c,l)}catch(e){}}}
  while(G.hand.e.length<7&&G.deck.e.length)G.hand.e.push(G.deck.e.pop());while(G.hand.p.length<7&&G.deck.p.length)G.hand.p.push(G.deck.p.pop());
  for(const l of G.board)for(const c of l)if(c.owner==='e'){c.pending=false;c.revealed=true;}
  G.spent.p=0;G.info=null;render();await W(80);
  const ds=document.scrollingElement.scrollHeight-innerHeight;let worst=null;
  if(ds>0){let m=0;for(const e of document.querySelectorAll('#app *')){const r=e.getBoundingClientRect();if(r.bottom-innerHeight>m&&getComputedStyle(e).position!=='fixed'){m=r.bottom-innerHeight;worst=(e.id||e.className)+' +'+m.toFixed(1);}}}
  const locH=[...document.querySelectorAll('#board .loc')].map(e=>Math.round(e.getBoundingClientRect().height));
  out.push({K3,lane,pf,locs:G.locs.map(l=>l.id).join(','),docScroll:ds,worst,locH,minCard:Math.min(...[...document.querySelectorAll('#board .mc')].map(m=>{const r=m.getBoundingClientRect();return Math.min(r.width,r.height)})).toFixed(1)});}
 return {vw:innerWidth,vh:innerHeight,out};})()
