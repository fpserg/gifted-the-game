(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);
 const sa=(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);left:0;width:1px;visibility:hidden';document.body.appendChild(d);const r=d.getBoundingClientRect();d.remove();return {top:r.top,bottom:innerHeight-r.bottom};})();
 const ids=LOCS.map(L=>L.id);const triples=[];for(const a of ids)for(const b of ids)for(const c of ids)if(a!==b&&b!==c&&a!==c)triples.push([a,b,c]);
 const deckP=[...G.deck.p,...G.hand.p],deckE=[...G.deck.e,...G.hand.e];
 const req=()=>{let top=1e9,bot=-1e9;for(const e of document.querySelectorAll('.bar button,#turn,#eWho,#opponentReserve>*,#board,#info,#log,#bottom>*,#hand .hc,#hand>div,#playerDeck')){const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden')continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;top=Math.min(top,r.top);bot=Math.max(bot,r.bottom);}return {over:Math.max(document.scrollingElement.scrollHeight-innerHeight,bot-(innerHeight-sa.bottom),sa.top-top),doc:document.scrollingElement.scrollHeight-innerHeight};};
 const longestCard=[...CARDS].sort((a,b)=>cardText(b).length-cardText(a).length)[0];
 const res={};let worst=null;let n=0;
 const status=window.__STATUS||'none';
 for(const t of (window.__TRIPLES?triples.slice(0,window.__TRIPLES):triples))for(const dens of (window.__DENS||['44','33L','00','11','22']))for(const hand of [0,1,7])for(const info of ['hint','longest'])for(const lg of (window.__LOG||['none','long'])){
  G.turn=4;G.phase='plan';G.locs=t.map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];G.blockedUntil={p:[0,0,0],e:[0,0,0]};G.locDisabledUntil=[0,0,0];
  if(status==='blocked'){G.blockedUntil.e=[4,4,4];} if(status==='suppressed'){G.locDisabledUntil=[5,5,5];}
  let u=20000;for(let l=0;l<3;l++)G.board[l]=[];
  const per=dens==='44'?[4,4,4]:dens==='33L'?[3,0,0]:dens==='00'?[0,0,0]:dens==='11'?[1,1,1]:[2,2,2];
  for(let l=0;l<3;l++)for(let i=0;i<per[l];i++){G.board[l].push({uid:u++,def:deckE[(l*4+i)%deckE.length].def,owner:'e',revealed:true,lane:l,pending:false,buff:0,paid:0});G.board[l].push({uid:u++,def:deckP[(l*4+i)%deckP.length].def,owner:'p',revealed:true,lane:l,pending:false,buff:0,paid:0});}
  G.hand.p=deckP.slice(0,hand).map((c,i)=>({...c,uid:30000+i}));G.hand.e=deckE.slice(0,7).map((c,i)=>({...c,uid:31000+i}));G.sel=null;
  G.info=info==='longest'?cardInfo({def:longestCard,revealed:true}):null;logLines.length=0;if(lg==='long'){say('⏸ Правило локации «Сокровищница» отключено на следующем ходу');say('Ты: «Хрустальный купол» · Враг: «Звездопад»');}render();n++;
  const m=req();const k=dens+'/h'+hand+'/'+info+'/'+lg;if(!res[k]||m.over>res[k].over)res[k]={over:+m.over.toFixed(1),doc:m.doc,t:t.join(',')};if(!worst||m.over>worst.over)worst={...m,k,t:t.join(',')};}
 return {sa,n,status,worst,res};})()
