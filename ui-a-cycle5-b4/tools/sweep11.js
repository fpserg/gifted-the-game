(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);
 const sa=(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);right:env(safe-area-inset-right);visibility:hidden';document.body.appendChild(d);const r=d.getBoundingClientRect();d.remove();return {top:r.top,bottom:innerHeight-r.bottom,left:r.left,right:innerWidth-r.right};})();
 const ids=LOCS.map(L=>L.id);const triples=[];for(const a of ids)for(const b of ids)for(const c of ids)if(a!==b&&b!==c&&a!==c)triples.push([a,b,c]);
 const deckP=[...G.deck.p,...G.hand.p],deckE=[...G.deck.e,...G.hand.e];
 const vis=e=>{for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.display==='none'||s.visibility==='hidden')return false;}const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
 const textRects=e=>{const out=[];const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())if(q.width>0.5)out.push(q);}return out;};
 const clipOf=e=>{let c={top:-1e9,bottom:1e9,left:-1e9,right:1e9};for(let a=e.parentElement;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.overflowX!=='visible'||s.overflowY!=='visible'){const r=a.getBoundingClientRect();c={top:Math.max(c.top,r.top),bottom:Math.min(c.bottom,r.bottom),left:Math.max(c.left,r.left),right:Math.min(c.right,r.right)};}}return c;};
 const check=()=>{const bad=[];const vb={top:sa.top-0.5,bottom:innerHeight-sa.bottom+0.5,left:sa.left-0.5,right:innerWidth-sa.right+0.5};
  const doc=document.scrollingElement.scrollHeight-innerHeight;if(doc>0)bad.push('doc '+doc);
  let over=Math.max(0,doc);
  for(const e of document.querySelectorAll('.bar button,#turn,#eWho,#opponentReserve>*,#board,#info,#bottom>*,#hand,#playerDeck,#log')){if(!vis(e))continue;const r=e.getBoundingClientRect();const o=Math.max(r.bottom-vb.bottom,vb.top-r.top);if(o>0){over=Math.max(over,o);bad.push((e.id||e.className.split(' ')[0])+' outside safe area '+o.toFixed(1));}}
  // required texts: every text line inside its clipping ancestors (the info panel: reachable by its own scroll)
  for(const e of document.querySelectorAll('.loc .ln,.loc .lt,.loc .sc,#hand .hc .nm,#hand>div,#log,#eWho b,.bar button,#turn,#energy,#end,.mc .pw,.mc .cost,#opponentReserve')){if(!vis(e)||e.matches('#hand>div.hc'))continue;let c=clipOf(e);if(e.closest('#hand')){const h=e.closest('.hc')||e;const hr=h.getBoundingClientRect(),cr=e.closest('.hc')?h.getBoundingClientRect():c;c={top:Math.max(c.top,hr.top),bottom:Math.min(c.bottom,hr.bottom),left:hr.left,right:hr.right};}
   for(const q of textRects(e)){if(e.id==='log'||e.closest('#log'))continue;if(q.top<c.top-1||q.bottom>c.bottom+1||q.left<c.left-1||q.right>c.right+1){bad.push('clipped text in '+(e.id||e.className.split(' ')[0]));break;}if(q.bottom>vb.bottom||q.top<vb.top){bad.push('text outside safe area in '+(e.id||e.className.split(' ')[0]));break;}}}
  
  for(const h of document.querySelectorAll('#hand .hc')){const n=h.querySelector('.nm');if(!n)continue;const hr=h.getBoundingClientRect();const bs=[...h.querySelectorAll('.cost,.pw')].map(b=>b.getBoundingClientRect());
   for(const q of textRects(n)){if(q.top<hr.top-0.5||q.bottom>hr.bottom+0.5){bad.push('hand name outside its card');break;}if(bs.some(b=>q.left<b.right&&q.right>b.left&&q.top<b.bottom&&q.bottom>b.top)){bad.push('hand name under a badge');break;}}}
  for(let l=0;l<3;l++){const want=laneStatusText(l);const ln=document.querySelector('.lane[data-l="'+l+'"] .ln.loc-status'),mk=document.querySelector('.lane[data-l="'+l+'"] .st-mark');
   if(want){if(!ln||!vis(ln)||!mk||!vis(mk))bad.push('lane '+l+' status not shown');else{const g=G.blockedUntil.p[l]===G.turn?'⛔▾':G.blockedUntil.e[l]===G.turn?'⛔▴':'⏸';if(mk.textContent.trim()!==g)bad.push('lane '+l+' status mark «'+mk.textContent+'» instead of «'+g+'»');if(!(ln.getAttribute('aria-label')||'').includes(want))bad.push('lane '+l+' status control without the full text');}}
   else if(ln||mk)bad.push('lane '+l+' status shown without a status');}
  {const g=document.getElementById('log');if(vis(g)&&g.scrollHeight>g.clientHeight+1&&!/auto|scroll/.test(getComputedStyle(g).overflowY))bad.push('journal cannot be scrolled');
   const i=document.getElementById('info');if(vis(i)&&i.scrollHeight>i.clientHeight+1&&!/auto|scroll/.test(getComputedStyle(i).overflowY))bad.push('description cannot be scrolled');}
  for(const b of document.querySelectorAll('.loc .ln.loc-status')){const r=b.getBoundingClientRect();if(r.width<43.5||r.height<43.5)bad.push('status control '+Math.round(r.width)+'×'+Math.round(r.height));}
  const lgE=document.getElementById('log');if(vis(lgE)&&lgE.lastElementChild){const lr=lgE.getBoundingClientRect(),rr=document.createRange();rr.selectNodeContents(lgE.lastElementChild);const q=[...rr.getClientRects()].find(x=>x.width>0.5);if(!q||q.top<lr.top-1||q.bottom>lr.bottom+1)bad.push('latest journal entry not in view');}
  const inf=document.getElementById('info');let scrolls=false;if(vis(inf)&&inf.scrollHeight>inf.clientHeight+1){scrolls=true;if(!inf.classList.contains('gg-info-scroll'))bad.push('info scrolls without the track');
   const ics=getComputedStyle(inf);const lines=Math.floor((inf.clientHeight-parseFloat(ics.paddingTop)-parseFloat(ics.paddingBottom)+0.5)/parseFloat(ics.lineHeight));if(lines<2)bad.push('info shows '+lines+' lines');
   inf.scrollTop=inf.scrollHeight;const r=inf.getBoundingClientRect(),tr=textRects(inf),last=tr[tr.length-1];if(!last||last.bottom>r.bottom+1||last.top<r.top-1)bad.push('last line of the description not reachable');inf.scrollTop=0;}
  return {bad,over,scrolls};};
 const longestCard=[...CARDS].sort((a,b)=>cardText(b).length-cardText(a).length)[0];
 const res={};let worst=null,n=0,fails=0,scrollN=0;const ex=[];
 for(const t of triples.filter(t=>(ids.indexOf(t[1])-ids.indexOf(t[0])+9)%9===1))for(const st of ['none','blocked','own','suppressed'])for(const dens of ['44','33L','00'])for(const hand of [0,7])for(const info of ['hint','longest'])for(const lg of ['none','long']){
  G.turn=4;G.phase='plan';G.locs=t.map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];G.blockedUntil={p:st==='own'?[4,4,4]:[0,0,0],e:st==='blocked'?[4,4,4]:[0,0,0]};G.locDisabledUntil=st==='suppressed'?[4,4,4]:[0,0,0];
  let u=20000;for(let l=0;l<3;l++)G.board[l]=[];const per=dens==='44'?[4,4,4]:dens==='33L'?[3,0,0]:dens==='00'?[0,0,0]:[2,2,2];
  for(let l=0;l<3;l++)for(let i=0;i<per[l];i++){G.board[l].push({uid:u++,def:deckE[(l*4+i)%deckE.length].def,owner:'e',revealed:true,lane:l,pending:false,buff:0,paid:0});G.board[l].push({uid:u++,def:deckP[(l*4+i)%deckP.length].def,owner:'p',revealed:true,lane:l,pending:false,buff:0,paid:0});}
  G.hand.p=deckP.slice(0,hand).map((c,i)=>({...c,uid:30000+i}));G.hand.e=deckE.slice(0,7).map((c,i)=>({...c,uid:31000+i}));G.sel=null;
  G.info=info==='longest'?cardInfo({def:longestCard,revealed:true}):null;logLines.length=0;if(lg==='long'){say('⏸ Правило локации «Сокровищница» отключено на следующем ходу');say('Ты: «Хрустальный купол» · Враг: «Звездопад»');}
  render();n++;const m=check();if(m.scrolls)scrollN++;const k=st+'/'+dens+'/h'+hand+'/'+info+'/'+lg;
  if(m.bad.length){fails++;if(ex.length<12)ex.push(k+' '+t.join(',')+': '+m.bad.slice(0,3).join('; '));}
  if(!res[k]||m.over>res[k].over)res[k]={over:+m.over.toFixed(1),t:t.join(',')};}
 return {sa,n,fails,scrollN,ex,res};})()
