(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const res=[];
 try{closeOv()}catch{};pickedHero='ast';heroPick();startMatch(false);render();await W(300);
 const rnd0=JSON.stringify(G.hand.p.map(c=>c.uid))+G.deck.p.length;
 for(const opt of [true,false])for(let N=1;N<=7;N++){
  const cards=[...G.deck.p.slice(0,N)];UI_VIEW.chooseCard('list-card',tx('choice.title.default','Выбор карты'),cards,opt);await W(120);
  const info=document.getElementById('info');const list=info.querySelector('.astro-inline-options')||info.querySelector('.astro-inline')||info;
  const lr=list.getBoundingClientRect();const opts=[...info.querySelectorAll('.astro-inline-option')];
  const texts=[...info.querySelectorAll('.astro-inline *')].filter(e=>e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize));
  const o=opts.map(x=>{const r=x.getBoundingClientRect();return {w:r.width,h:r.height,top:r.top-lr.top+list.scrollTop,bottom:r.bottom-lr.top+list.scrollTop,clip:x.scrollHeight-x.clientHeight};});
  const sk=info.querySelector('.astro-skip');const skr=sk&&sk.getBoundingClientRect();const skVis=sk&&getComputedStyle(sk).display!=='none'&&skr.width>0&&skr.top>=0&&skr.bottom<=innerHeight;
  const lanes=[...document.querySelectorAll('#board .lane')].map(x=>x.getBoundingClientRect()).filter(r=>r.bottom>0&&r.top<innerHeight&&r.height>20).length;
  const lcs=getComputedStyle(list);
  res.push({opt,N,options:opts.length,listClientH:list.clientHeight,listScrollH:list.scrollHeight,needScroll:list.scrollHeight>list.clientHeight+1,overflowY:lcs.overflowY,
   bgAttach:lcs.backgroundAttachment,lastBottomReachable:o.length?Math.round(o[o.length-1].bottom)<=list.scrollHeight+1:true,minOptW:Math.min(...o.map(x=>x.w)),minOptH:Math.min(...o.map(x=>x.h)),
   optClipped:o.filter(x=>x.clip>1).length,minFont:Math.min(...texts),skip:sk?{vis:skVis,w:Math.round(skr.width),h:Math.round(skr.height),inList:list.contains(sk)}:null,
   lanesVisible:lanes,handVisible:(()=>{const h=document.getElementById('hand');const r=h.getBoundingClientRect();return getComputedStyle(h).display!=='none'&&r.height>10&&r.top<innerHeight;})(),
   docScroll:document.scrollingElement.scrollHeight-innerHeight});
  finishAstroChoice(null);await W(60);}
 const same=(JSON.stringify(G.hand.p.map(c=>c.uid))+G.deck.p.length)===rnd0;
 return {vw:innerWidth,vh:innerHeight,stateUnchanged:same,res};})()
