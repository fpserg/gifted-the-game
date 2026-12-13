const [dist,hand,deck]=process.argv.slice(2);
console.log(`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.turn=6;G.locs=['treasury','arena','observatory'].map(id=>LOCS.find(l=>l.id===id));G.locRev=[true,true,true];
 const d=[${dist.split('').join(',')}];const all={p:[...G.hand.p,...G.deck.p],e:[...G.hand.e,...G.deck.e]};const pool=[...all.p];G.hand.p=[];G.hand.e=[];G.deck.p=[];G.deck.e=[];let u=90000;
 for(let l=0;l<3;l++){for(let k=0;k<d[l];k++){const c=all.p.shift();G.board[l].push(c);c.owner='p';c.lane=l;c.pending=false;c.revealed=true;}for(let k=0;k<4;k++){const c=all.e.shift();if(!c)break;G.board[l].push(c);c.owner='e';c.lane=l;c.pending=false;c.revealed=false;}}
 G.hand.p=[];for(let i=0;i<${hand};i++)G.hand.p.push({...pool[i%pool.length],uid:u++,owner:'p'});G.deck.p=[];for(let i=0;i<${deck};i++)G.deck.p.push({...pool[i%pool.length],uid:u++,owner:'p'});
 G.spent.p=0;G.info=null;G.sel=null;render();await W(80);
 const c=document.querySelector('.lane[data-l="2"] .slots:last-of-type .mc:nth-child(2)')||[...document.querySelectorAll('.lane[data-l="2"] .mc')].pop();
 const B=document.getElementById('board');const res=[];for(const st of [0,'max']){B.scrollTop=st==='max'?B.scrollHeight:0;await W(20);
  const own=[...document.querySelectorAll('.lane[data-l="2"] .mc')].filter(e=>G.board[2].find(x=>String(x.uid)===e.dataset.uid&&x.owner==='p'));
  for(const e of own){const r=e.getBoundingClientRect();let miss=0,deckHits=0;for(let y=Math.ceil(r.top);y<r.bottom;y++)for(let x=Math.ceil(r.left);x<r.right;x++){const t=document.elementFromPoint(x,y);if(!(t&&(t===e||e.contains(t)))){miss++;if(t&&t.closest('#playerDeck'))deckHits++;}}if(deckHits)res.push({st:B.scrollTop,uid:e.dataset.uid,deckHits});}}
 const q=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(v=>+v.toFixed(1));};
 return {dist:'${dist}',hand:G.hand.p.length,deck:G.deck.p.length,deckRect:q('#playerDeck .table-deck'),handRect:q('#hand'),bOver:B.scrollHeight-B.clientHeight,deckOverOwn:res};})()`);
