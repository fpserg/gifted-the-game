// jsetup.js + strict/loose visibility sets and a state fingerprint (independent SI probe)
(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);
 G.turn=4;G.phase='plan';G.locs=['forge','waste','library'].map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];
 const all={p:[...G.hand.p,...G.deck.p],e:[...G.hand.e,...G.deck.e]};G.hand.p=[];G.deck.p=[];
 for(let l=0;l<3;l++)for(let k=0;k<4;k++)for(const s of ['e','p']){const c=all[s].shift();if(!c)continue;G.board[l].push(c);c.owner=s;c.lane=l;c.pending=false;c.revealed=true;}
 G.hand.p=all.p.length?all.p:G.board[0].filter(c=>c.owner==='p').map(c=>({...c,uid:c.uid+50000}));while(G.hand.p.length<7)G.hand.p.push({...G.hand.p[0],uid:60000+G.hand.p.length});G.sel=null;G.info=null;
 const L=[...LOCS].sort((a,b)=>locName(b).length-locName(a).length)[0];logLines.length=0;
 say(tx('log.blocked','⛔ Соперник не сможет играть в '+L.name+' на следующем ходу',{loc:locName(L)}));
 say(tx('log.suppressed','⏸ Правило локации «'+L.name+'» отключено на следующем ходу',{loc:locName(L)}));render();await W(200);
 window.__reset=()=>{window.__S=new Set();window.__L=new Set();window.__clip={};};__reset();
 window.__vis=()=>{const g=document.getElementById('log');const gb=g.getBoundingClientRect();const n=[...g.childNodes].find(x=>x.nodeType===3);if(!n)return null;const t=n.textContent;const rg=document.createRange();let tot=0;
  for(let i=0;i<t.length;i++){if(!t[i].trim())continue;tot++;rg.setStart(n,i);rg.setEnd(n,i+1);const r=rg.getBoundingClientRect();if(!r.height)continue;
   const inX=r.left>=gb.left-0.5&&r.right<=gb.right+0.5;if(inX&&r.top>=gb.top-0.5&&r.bottom<=gb.bottom+0.5)__S.add(i);const mid=(r.top+r.bottom)/2,hb=r.height*0.3;if(inX&&mid-hb>=gb.top-0.5&&mid+hb<=gb.bottom+0.5)__L.add(i);}
  {const lines={};for(let i=0;i<t.length;i++){if(!t[i].trim())continue;rg.setStart(n,i);rg.setEnd(n,i+1);const r=rg.getBoundingClientRect();if(!r.height)continue;const k=Math.round(r.top+r.height/2-gb.top+g.scrollTop);(lines[k]=lines[k]||[1e9,-1e9]);lines[k][0]=Math.min(lines[k][0],r.top);lines[k][1]=Math.max(lines[k][1],r.bottom);}
   for(const [k,[a,b]] of Object.entries(lines)){const c=Math.max(0,gb.top-a)+Math.max(0,b-gb.bottom);if(!(k in __clip)||c<__clip[k])__clip[k]=+c.toFixed(2);}}
  const B=document.getElementById('board');return {worstBestClip:Math.max(...Object.values(__clip)),nLines:Object.keys(__clip).length,st:g.scrollTop,sh:g.scrollHeight,ch:g.clientHeight,strict:__S.size,loose:__L.size,total:tot,box:[gb.left,gb.top,gb.width,gb.height],doc:document.scrollingElement.scrollTop,docX:document.scrollingElement.scrollLeft,board:B.scrollTop,fp:JSON.stringify([G.sel,G.board.map(l=>l.map(c=>c.uid)),G.hand.p.map(c=>c.uid),G.spent,G.info?1:0])};};
 window.__missing=(set)=>{const g=document.getElementById('log');const t=[...g.childNodes].find(x=>x.nodeType===3).textContent;let s='';for(let i=0;i<t.length;i++)if(t[i].trim()&&!window[set].has(i))s+=t[i];return s;};
 return {vis:__vis()};})()
