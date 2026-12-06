(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const out=[];
 const set=['treasury','arena','observatory'].map(id=>LOCS.find(l=>l.id===id));
 for(const lanesDense of [[0],[1],[2],[0,1,2]])for(const K of [3,4])for(const hp of [3,7])for(const sides of [['p','e'],['p'],['e']]){
  try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.turn=6;G.locs=[...set];G.locRev=[true,true,true];
  for(const l of lanesDense)for(let k=0;k<K;k++)for(const s of sides){const c=G.hand[s].shift()||G.deck[s].shift();if(c){G.hand[s].push(c);try{place(s,c,l)}catch(e){}}}
  while(G.hand.p.length>hp)G.deck.p.push(G.hand.p.pop());while(G.hand.p.length<hp&&G.deck.p.length)G.hand.p.push(G.deck.p.pop());
  G.spent.p=0;G.info=null;render();await W(60);
  const ds=document.scrollingElement.scrollHeight-innerHeight;const hr=document.getElementById('hand').getBoundingClientRect();
  out.push({lanes:lanesDense.join(''),K,hp,sides:sides.join(''),docScroll:ds,handBottomOver:+(hr.bottom-innerHeight).toFixed(1)});}
 return {vw:innerWidth,vh:innerHeight,out:out.filter(o=>o.docScroll>0||o.handBottomOver>0.5),n:out.length};})()
