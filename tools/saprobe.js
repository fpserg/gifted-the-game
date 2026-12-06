(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const out=[];
 const d=document.createElement('div');d.style.cssText='position:fixed;top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);right:env(safe-area-inset-right)';document.body.appendChild(d);const c=getComputedStyle(d);const sa={t:parseFloat(c.top),b:parseFloat(c.bottom),l:parseFloat(c.left),r:parseFloat(c.right)};d.remove();
 const set=['treasury','arena','observatory'].map(id=>LOCS.find(l=>l.id===id));
 for(const K of [0,2,4])for(const M of ['none','choice','view']){
  try{closeOv()}catch{};pickedHero='ast';heroPick();startMatch(false);G.turn=6;G.fac.e='ast';G.locs=[...set];G.locRev=[true,true,true];
  for(let l=0;l<3;l++)for(let k=0;k<K;k++)for(const s of ['p','e']){const cc=G.hand[s].shift()||G.deck[s].shift();if(cc){G.hand[s].push(cc);try{place(s,cc,l)}catch(e){}}}
  G.spent.p=0;G.info=null;render();await W(60);
  if(M!=='none'){UI_VIEW.chooseCard('list-card','x',[...G.deck.p.slice(0,3)],true);await W(60);if(M==='view'){document.getElementById('viewBoardBtn').click();await W(60);}}
  const bad=[];const vis=e=>{const r=e.getBoundingClientRect();let x=e;while(x&&x.nodeType===1){const s=getComputedStyle(x);if(s.display==='none'||s.visibility==='hidden')return false;x=x.parentElement;}return r.width>1&&r.height>1;};
  for(const sel of ['#menuBtn','#libBtn','#helpBtn','#turn','#eWho','#end','#hand .hc','#board .lane','#board .mc','#info','#viewBoardBtn','#backToChoiceBtn','.astro-inline-option','.astro-skip','.opponent-fan','#opponentReserve .table-deck','#pWho'])
   for(const e of document.querySelectorAll(sel)){if(!vis(e))continue;const r=e.getBoundingClientRect();
    if(sel==='.astro-inline-option'){continue;}
    if(r.top<sa.t-0.5||r.bottom>innerHeight-sa.b+0.5||r.left<sa.l-0.5||r.right>innerWidth-sa.r+0.5)bad.push(sel+' ['+[r.left,r.top,r.right,r.bottom].map(v=>Math.round(v))+']');
    if(['#menuBtn','#libBtn','#helpBtn','#end','#viewBoardBtn','#backToChoiceBtn','.astro-skip'].includes(sel)&&(r.width<44||r.height<44))bad.push(sel+' size '+Math.round(r.width)+'x'+Math.round(r.height));}
  const b=document.querySelector('#eWho b');
  out.push({K,M,docScroll:document.scrollingElement.scrollHeight-innerHeight,name:b&&vis(b)?parseFloat(getComputedStyle(b).fontSize):0,nameClip:b?b.scrollWidth>b.clientWidth+1:true,
   minCard:document.querySelector('#board .mc')?Math.min(...[...document.querySelectorAll('#board .mc')].map(m=>{const r=m.getBoundingClientRect();return Math.min(r.width,r.height)})):null,bad:[...new Set(bad)].slice(0,6)});
  if(M!=='none')finishAstroChoice(null);await W(30);}
 return {vw:innerWidth,vh:innerHeight,sa,out};})()
