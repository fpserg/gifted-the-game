// For each placed card: best effective square over all #board scroll positions (2-px steps). Realistic own-card counts.
(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const out=[];
 const effSq=(el,st)=>{const r=el.getBoundingClientRect();const nx=Math.floor(r.width/st),ny=Math.floor(r.height/st);const g=new Uint16Array((nx+1)*(ny+1));let best=0;
  for(let j=1;j<=ny;j++)for(let i=1;i<=nx;i++){const t=document.elementFromPoint(r.left+(i-0.5)*st,r.top+(j-0.5)*st);const ok=t&&(t===el||el.contains(t));const v=ok?1+Math.min(g[(j-1)*(nx+1)+i],g[j*(nx+1)+i-1],g[(j-1)*(nx+1)+i-1]):0;g[j*(nx+1)+i]=v;if(v>best)best=v;}
  return best*st;};
 const SETS={long:['treasury','arena','observatory'],twf:['tower','well','fog']};
 const DIST=[[4,4,4],[3,4,4],[0,4,4],[0,0,4],[2,2,4],[4,0,4]];
 for(const [setName,ids] of Object.entries(SETS))for(const d of DIST)for(const opp of ['full'])for(const rev of [0,1]){
  try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.turn=6;G.locs=ids.map(id=>LOCS.find(l=>l.id===id));G.locRev=[true,true,true];
  const all={p:[...G.hand.p,...G.deck.p],e:[...G.hand.e,...G.deck.e]};G.hand.p=[];G.hand.e=[];G.deck.p=[];G.deck.e=[];
  for(let l=0;l<3;l++){for(let k=0;k<d[l];k++){const c=all.p.shift();G.board[l].push(c);c.owner='p';c.lane=l;c.pending=k===d[l]-1;c.revealed=true;}
   const ne=opp==='full'?4:d[l];for(let k=0;k<ne;k++){const c=all.e.shift();if(!c)break;G.board[l].push(c);c.owner='e';c.lane=l;c.pending=false;c.revealed=!!rev;}}
  G.hand.p=all.p.splice(0,3);while(G.hand.p.length<(window.__H||1))G.hand.p.push({...G.board[0].find(c=>c.owner==='p')||G.board[2].find(c=>c.owner==='p'),uid:70000+G.hand.p.length,lane:-1});G.hand.p=G.hand.p.slice(0,Math.max(window.__H||1,0));G.deck.p=all.p;G.hand.e=all.e.splice(0,3);G.deck.e=all.e;G.spent.p=0;G.info=null;G.sel=null;render();await W(60);
  const B=document.getElementById('board');const max=Math.max(0,B.scrollHeight-B.clientHeight);const best=new Map();
  const cards=[...B.querySelectorAll('.mc')];const br=B.getBoundingClientRect();
  for(const c of cards){B.scrollTop=0;await W(2);const r=c.getBoundingClientRect();const top=r.top-br.top,bot=r.bottom-br.top;// content coordinates at scrollTop 0
   const cand=new Set([0,max,Math.min(max,Math.max(0,Math.ceil(bot-B.clientHeight))),Math.min(max,Math.max(0,Math.floor(top)))]);let b={s:-1,st:0};
   for(const st of cand){B.scrollTop=st;await W(2);let sq=effSq(c,2);if(sq>=42&&sq<=48)sq=effSq(c,1);if(sq>b.s)b={s:sq,st:B.scrollTop};}best.set(c.dataset.uid,b);}
  B.scrollTop=0;let worst=null;for(const c of cards){const b=best.get(c.dataset.uid);if(!worst||b.s<worst.s)worst={s:b.s,st:b.st,uid:c.dataset.uid,lane:c.closest('.lane').dataset.l,own:G.board.flat().find(x=>String(x.uid)===c.dataset.uid)?.owner};}
  out.push({set:setName,d:d.join(''),opp,rev,max,worst,docH:document.scrollingElement.scrollHeight-innerHeight});}
 return {vw:innerWidth,vh:innerHeight,lang:LANG,bad:out.filter(o=>o.worst&&o.worst.s<44),n:out.length,maxes:[...new Set(out.map(o=>o.max))].sort((a,b)=>a-b)};})()
