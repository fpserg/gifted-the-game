(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.turn=6;G.locs=['treasury','arena','observatory'].map(id=>LOCS.find(l=>l.id===id));G.locRev=[true,true,true];
 const d=[2,2,4];const all={p:[...G.hand.p,...G.deck.p],e:[...G.hand.e,...G.deck.e]};G.hand.p=[];G.hand.e=[];G.deck.p=[];G.deck.e=[];
 for(let l=0;l<3;l++){for(let k=0;k<d[l];k++){const c=all.p.shift();G.board[l].push(c);c.owner='p';c.lane=l;c.pending=false;c.revealed=true;}for(let k=0;k<4;k++){const c=all.e.shift();G.board[l].push(c);c.owner='e';c.lane=l;c.pending=false;c.revealed=false;}}
 G.hand.p=all.p.splice(0,1);G.deck.p=all.p;G.spent.p=0;render();await W(100);
 const s=[...document.querySelectorAll('#board .mc')].map(c=>{const r=c.getBoundingClientRect();return [+r.width.toFixed(2),+r.height.toFixed(2)];});
 const hs=[...document.querySelectorAll('#hand .hc')].map(c=>{const r=c.getBoundingClientRect();return [+r.width.toFixed(2),+r.height.toFixed(2)];});
 return {vw:innerWidth,minW:Math.min(...s.map(x=>x[0])),minH:Math.min(...s.map(x=>x[1])),sizes:[...new Set(s.map(x=>x.join('x')))],hand:hs,cw:document.getElementById('app').getBoundingClientRect().width};})()
