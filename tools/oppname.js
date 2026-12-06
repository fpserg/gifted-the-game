(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const out=[];
 const vis=e=>{if(!e)return false;const r=e.getBoundingClientRect();let x=e;while(x&&x.nodeType===1){const c=getComputedStyle(x);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.05)return false;x=x.parentElement;}return r.width>1&&r.height>1&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;};
 const inter=(a,b)=>!(a.right<=b.left+0.5||b.right<=a.left+0.5||a.bottom<=b.top+0.5||b.bottom<=a.top+0.5);
 const textCover=(b,forced)=>{let st;if(forced){st=document.createElement('style');st.textContent='*,*::before,*::after{pointer-events:auto!important}';document.head.appendChild(st);}
  const rg=document.createRange();rg.selectNodeContents(b);let tot=0,bad=0;const by={};for(const r of rg.getClientRects())for(let y=r.top+2;y<r.bottom-1;y+=2)for(let x=r.left+1;x<r.right-1;x+=2){tot++;const e=document.elementFromPoint(x,y);if(!e||!(b.contains(e)||e.contains(b))){bad++;const k=e?(e.id||e.className):'none';by[k]=(by[k]||0)+1;}}
  if(st)st.remove();return {pct:tot?+(100*bad/tot).toFixed(1):100,by};};
 for(const F of ['eng','ast','kee'])for(const S of ['empty','normal','dense'])for(const M of ['none','choice','view']){
  try{closeOv()}catch{};pickedHero=F==='eng'?'ast':'eng';heroPick();startMatch(false);G.turn=6;G.fac.e=F;
  const K=S==='empty'?0:S==='normal'?2:4;for(let l=0;l<3;l++)for(let k=0;k<K;k++)for(const s of ['p','e']){const c=G.hand[s].shift()||G.deck[s].shift();if(c){G.hand[s].push(c);try{place(s,c,l)}catch(e){}}}
  if(S==='dense'){while(G.hand.e.length<7&&G.deck.e.length)G.hand.e.push(G.deck.e.pop());}
  G.spent.p=0;G.info=null;render();await W(80);
  if(M!=='none'){UI_VIEW.chooseCard('list-card','x',[...G.deck.p.slice(0,3)],true);await W(80);if(M==='view'){const vb=document.getElementById('viewBoardBtn');vb&&vb.click();await W(80);}}
  const who=document.getElementById('eWho'),b=who&&who.querySelector('b');const wr=who.getBoundingClientRect(),br=b?b.getBoundingClientRect():null;
  const others=['#board .lane','#board .mc','#board .loc','.opponent-fan','#opponentReserve .table-deck','#menuBtn','#libBtn','#helpBtn','#turn','#info','#hand','#end','#viewBoardBtn','#backToChoiceBtn'];
  const ov=[];for(const sel of others)for(const e of document.querySelectorAll(sel)){if(e===who||who.contains(e)||e.contains(who)||!vis(e))continue;if(inter(wr,e.getBoundingClientRect()))ov.push(sel);}
  const fan=document.querySelector('.opponent-fan'),deck=document.querySelector('#opponentReserve .table-deck span');
  out.push({F,S,M,text:b?b.textContent:null,shown:vis(b),font:b?parseFloat(getComputedStyle(b).fontSize):0,clip:b?(b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+2):true,
   inViewport:br?(br.left>=0&&br.top>=0&&br.right<=innerWidth&&br.bottom<=innerHeight):false,inPlate:br?(br.left>=wr.left-0.5&&br.right<=wr.right+0.5&&br.top>=wr.top-0.5&&br.bottom<=wr.bottom+0.5):false,
   hitCov:b?textCover(b,false).pct:100,visCov:b?textCover(b,true):{pct:100},overlaps:[...new Set(ov)],fanVis:vis(fan),deckVis:vis(deck),handN:G.hand.e.length,docScroll:document.scrollingElement.scrollHeight-innerHeight,
   color:b?getComputedStyle(b).color:null,plateBg:getComputedStyle(who).backgroundColor});
  if(M!=='none')finishAstroChoice(null);await W(40);}
 return {vw:innerWidth,vh:innerHeight,out};})()
