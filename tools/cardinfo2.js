(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const out=[];
 for(const f of ['eng','ast','kee']){try{closeOv()}catch{};pickedHero=f;heroPick();startMatch(false);render();await W(200);
  const info=document.getElementById('info');
  for(const c of [...G.hand.p,...G.deck.p]){G.info=cardInfo(c);render();out.push({f,n:c.def.id||c.def.name,hidden:info.scrollHeight-info.clientHeight,clientH:info.clientHeight,doc:document.scrollingElement.scrollHeight-innerHeight,lanes:[...document.querySelectorAll('#board .lane')].filter(x=>{const r=x.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}).length,hand:[...document.querySelectorAll('#hand .hc')].filter(x=>{const r=x.getBoundingClientRect();return r.bottom<=innerHeight+1;}).length});}}
 const over=out.filter(o=>o.hidden>2);
 return {maxDoc:Math.max(...out.map(o=>o.doc)),minLanesOnScreen:Math.min(...out.map(o=>o.lanes)),minHandOnScreen:Math.min(...out.map(o=>o.hand)),vw:innerWidth,vh:innerHeight,cards:out.length,clientH:out[0].clientH,over:over.length,maxHidden:Math.max(...out.map(o=>o.hidden)),examples:[...new Set(over.map(o=>o.f+':'+o.n+':'+o.hidden))].slice(0,8)};})()
