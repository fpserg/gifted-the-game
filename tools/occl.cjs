// make a page script: given set and distribution, report occluders over every placed card at scrollTop 0 and max
const [set,dist,rev]=process.argv.slice(2);const ids={long:"['treasury','arena','observatory']",twf:"['tower','well','fog']"}[set];
console.log(`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.turn=6;G.locs=${ids}.map(id=>LOCS.find(l=>l.id===id));G.locRev=[true,true,true];
 const d=[${dist.split('').join(',')}];const all={p:[...G.hand.p,...G.deck.p],e:[...G.hand.e,...G.deck.e]};G.hand.p=[];G.hand.e=[];G.deck.p=[];G.deck.e=[];
 for(let l=0;l<3;l++){for(let k=0;k<d[l];k++){const c=all.p.shift();G.board[l].push(c);c.owner='p';c.lane=l;c.pending=k===d[l]-1;c.revealed=true;}for(let k=0;k<4;k++){const c=all.e.shift();if(!c)break;G.board[l].push(c);c.owner='e';c.lane=l;c.pending=false;c.revealed=${rev?'true':'false'};}}
 G.hand.p=all.p.splice(0,3);G.deck.p=all.p;G.hand.e=all.e.splice(0,3);G.deck.e=all.e;G.spent.p=0;G.info=null;G.sel=null;render();await W(80);
 const B=document.getElementById('board');const nm=e=>e?(e.id?'#'+e.id:e.tagName.toLowerCase())+(typeof e.className==='string'&&e.className?'.'+e.className.split(' ').filter(Boolean).join('.'):''):'null';const res=[];
 for(const st of [0,'max']){B.scrollTop=st==='max'?B.scrollHeight:0;await W(30);for(const c of B.querySelectorAll('.mc')){const r=c.getBoundingClientRect();const occ={};let miss=0;
  for(let y=Math.ceil(r.top);y<r.bottom;y++)for(let x=Math.ceil(r.left);x<r.right;x++){const t=document.elementFromPoint(x,y);if(!(t&&(t===c||c.contains(t)))){miss++;const k=nm(t);occ[k]=(occ[k]||0)+1;}}
  if(miss>8)res.push({st:B.scrollTop,uid:c.dataset.uid,lane:c.closest('.lane').dataset.l,owner:G.board.flat().find(x=>String(x.uid)===c.dataset.uid).owner,rect:[r.left,r.top,r.right,r.bottom].map(v=>+v.toFixed(1)),occ});}}
 const q=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(v=>+v.toFixed(1));};
 return {vw:innerWidth,vh:innerHeight,board:q('#board'),hand:q('#hand'),deck:q('#playerDeck .table-deck'),deckN:G.deck.p.length,res};})()`);
