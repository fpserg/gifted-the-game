// SI own journal fixture: 4 per side, 7 in hand, the two longest existing entries (blocked / suppressed, longest location name)
(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);
 G.turn=4;G.phase='plan';G.locs=['forge','waste','library'].map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];
 const all={p:[...G.hand.p,...G.deck.p],e:[...G.hand.e,...G.deck.e]};G.hand.p=[];G.deck.p=[];
 for(let l=0;l<3;l++)for(let k=0;k<4;k++)for(const s of ['e','p']){const c=all[s].shift();if(!c)continue;G.board[l].push(c);c.owner=s;c.lane=l;c.pending=false;c.revealed=true;}
 G.hand.p=all.p.length?all.p:G.board[0].filter(c=>c.owner==='p').map(c=>({...c,uid:c.uid+50000}));while(G.hand.p.length<7)G.hand.p.push({...G.hand.p[0],uid:60000+G.hand.p.length});G.sel=null;G.info=null;
 const L=[...LOCS].sort((a,b)=>locName(b).length-locName(a).length)[0];logLines.length=0;
 say(tx('log.blocked','⛔ Соперник не сможет играть в '+L.name+' на следующем ходу',{loc:locName(L)}));
 say(tx('log.suppressed','⏸ Правило локации «'+L.name+'» отключено на следующем ходу',{loc:locName(L)}));render();await W(200);
 window.__seen=new Set();
 window.__vis=()=>{const g=document.getElementById('log');const gb=g.getBoundingClientRect();const n=[...g.childNodes].find(x=>x.nodeType===3);if(!n)return null;const txt=n.textContent;const rg=document.createRange();let vis=0;
  for(let i=0;i<txt.length;i++){if(/\s/.test(txt[i])){window.__seen.add(i);continue;}rg.setStart(n,i);rg.setEnd(n,i+1);const rs=[...rg.getClientRects()];if(!rs.length)continue;const r=rs[0];const mid0=r.top+r.height*0.2,mid1=r.bottom-r.height*0.2;
   if(mid0>=gb.top+parseFloat(getComputedStyle(g).borderTopWidth)-0.5&&mid1<=gb.bottom+0.5&&r.left>=gb.left-0.5&&r.right<=gb.right+0.5)window.__seen.add(i);}
  return {st:g.scrollTop,sh:g.scrollHeight,ch:g.clientHeight,seen:window.__seen.size,total:txt.length,box:[gb.left,gb.top,gb.width,gb.height],doc:document.scrollingElement.scrollTop};};
 return {log:document.getElementById('log').textContent.length,vis:__vis()};})()
