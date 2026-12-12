// SI own dense-board probe for PR95 (HEAD 47d8b92). Real layout in Chrome; no PR test code used.
(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const out=[];
 const SETS={long:['treasury','arena','observatory'],twf:['tower','well','fog']};
 const sa=(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';document.body.appendChild(d);const c=getComputedStyle(d);const r=[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(parseFloat);d.remove();return r;})();
 const effSq=(el)=>{const r=el.getBoundingClientRect();const x0=Math.floor(r.left),y0=Math.floor(r.top),w=Math.ceil(r.width),h=Math.ceil(r.height),st=2;const nx=Math.ceil(w/st),ny=Math.ceil(h/st);
  const g=new Uint16Array((nx+1)*(ny+1));let best=0;for(let j=1;j<=ny;j++)for(let i=1;i<=nx;i++){const x=x0+(i-1)*st+1,y=y0+(j-1)*st+1;const t=document.elementFromPoint(x,y);const ok=t&&(t===el||el.contains(t));
   const v=ok?1+Math.min(g[(j-1)*(nx+1)+i],g[j*(nx+1)+i-1],g[(j-1)*(nx+1)+i-1]):0;g[j*(nx+1)+i]=v;if(v>best)best=v;}return best*st;};
 const vis=(r)=>({top:+r.top.toFixed(1),bottom:+r.bottom.toFixed(1),left:+r.left.toFixed(1),right:+r.right.toFixed(1)});
 const inVp=(r)=>r.top>=sa[0]-0.5&&r.left>=sa[3]-0.5&&r.bottom<=innerHeight-sa[2]+0.5&&r.right<=innerWidth-sa[1]+0.5;
 for(const [setName,ids] of Object.entries(SETS))for(const lanesDense of [[0],[2],[0,1,2]])for(const K of [3,4])for(const hp of [3,7])for(const [sides,rev] of [[['p','e'],0],[['p','e'],1],[['p'],0]]){
  try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.turn=4;G.locs=ids.map(id=>LOCS.find(l=>l.id===id));G.locRev=[true,true,true];
  for(const l of lanesDense)for(let k=0;k<K;k++)for(const s of sides){let c=G.hand[s].shift()||G.deck[s].shift();if(!c)continue;G.hand[s].push(c);try{G.board[l].push(c);G.hand[s]=G.hand[s].filter(x=>x!==c);c.owner=s;c.lane=l;c.pending=s==='p';c.revealed=s==='p'?false:!!rev;}catch(e){}}
  while(G.hand.p.length>hp)G.deck.p.push(G.hand.p.pop());while(G.hand.p.length<hp&&G.deck.p.length)G.hand.p.push(G.deck.p.pop());
  logLines.length=0;for(let i=0;i<12;i++)logLines.push((LANG==='en'?'Turn ':'Ход ')+(i+1)+(LANG==='en'?': the opponent played a card on the Crooked Arena':': соперник сыграл карту на Кривую арену'));
  G.spent.p=0;G.info=null;G.sel=null;render();await W(80);
  const se=document.scrollingElement;const docH=se.scrollHeight-innerHeight,docW=se.scrollWidth-innerWidth;window.scrollTo(0,99999);await W(20);const sy=scrollY;window.scrollTo(0,0);
  const B=document.getElementById('board');const br=B.getBoundingClientRect();const bOver=B.scrollHeight-B.clientHeight;const bOy=getComputedStyle(B).overflowY;
  const fixed={};for(const id of ['eWho','pWho','energy','end','hand','libBtn']){const e=document.getElementById(id);if(!e||e.hidden||!e.offsetParent){fixed[id]='n/a';continue;}fixed[id]=inVp(e.getBoundingClientRect())?'ok':vis(e.getBoundingClientRect());}
  const handCards=[...document.querySelectorAll('#hand .hc')];const handBad=handCards.filter(c=>!inVp(c.getBoundingClientRect())).length;
  // clipping inside elements
  const clip=[];for(const e of B.querySelectorAll('.lt,.ln,.sc'))if(e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1)clip.push(e.className+':'+e.closest('[data-l]').dataset.l);
  for(const e of document.querySelectorAll('#hand .hc .nm'))if(e.scrollHeight>e.clientHeight+1)clip.push('hc.nm');
  // reachability + effective hit of every placed card (board scrolled to it)
  const cards=[...B.querySelectorAll('.mc')];let minSq=999,minWho='',unreach=0,docMoved=0;
  for(const c of cards){const cr0=c.getBoundingClientRect();const ct=cr0.top-br.top+B.scrollTop,cb=cr0.bottom-br.top+B.scrollTop;if(ct<-0.5||cb>B.scrollHeight+0.5)unreach++;
   c.scrollIntoView({block:'nearest',inline:'nearest'});await W(5);if(scrollY!==0||scrollX!==0){docMoved++;window.scrollTo(0,0);}
   const sq=effSq(c);if(sq<minSq){minSq=sq;minWho=(c.closest('.slots')&&c.closest('.lane')?c.closest('.lane').dataset.l:'?')+(c.dataset.uid?'#'+c.dataset.uid:'')+(cr0.top<br.top+br.height/2?'/top':'/bot');}}
  B.scrollTop=0;
  const locs=[...B.querySelectorAll('.loc')];let minLoc=999;for(const L of locs){L.scrollIntoView({block:'nearest'});await W(5);const s=effSq(L);if(s<minLoc)minLoc=s;}B.scrollTop=0;window.scrollTo(0,0);
  const fs=sel=>Math.min(...[...document.querySelectorAll(sel)].filter(e=>e.offsetParent&&e.textContent.trim()).map(e=>parseFloat(getComputedStyle(e).fontSize)),99);
  out.push({set:setName,lanes:lanesDense.join(''),K,hp,sides:sides.join('')+(rev?'R':''),docH,docW,sy,bOver,bOy,boardH:+br.height.toFixed(1),fixed:Object.entries(fixed).filter(([k,v])=>v!=='ok'&&v!=='n/a'),handBad,clip:[...new Set(clip)],unreach,docMoved,minSq,minWho,minLoc,
   font:{lt:fs('#board .lt'),ln:fs('#board .ln'),sc:fs('#board .sc'),nm:fs('#hand .hc .nm'),log:fs('#log'),info:fs('#info')}});}
 return {vw:innerWidth,vh:innerHeight,sa,lang:LANG,n:out.length,out};})()
