(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);G.turn=4;G.phase='plan';
 const bad=[];const tr=e=>{const out=[];const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())if(q.width>0.5)out.push(q);}return out;};
 for(let g=0;g<CARDS.length;g+=6){G.hand.p=CARDS.slice(g,g+6).map((d,i)=>({uid:40000+g+i,def:d,owner:'p',revealed:false,lane:-1,pending:false,buff:0,paid:0}));render();
  const hand=document.getElementById('hand');
  for(const pos of ['start','end'])for(const h of hand.querySelectorAll('.hc')){hand.scrollLeft=pos==='start'?Math.max(0,h.offsetLeft-hand.offsetLeft-4):Math.max(0,h.offsetLeft-hand.offsetLeft-hand.clientWidth+h.offsetWidth+4);const n=h.querySelector('.nm'),hr=h.getBoundingClientRect(),bs=[...h.querySelectorAll('.cost,.pw')].map(b=>b.getBoundingClientRect());
   const nm=n.textContent;for(const q of tr(n)){if(q.top<hr.top-0.5||q.bottom>hr.bottom+0.5||q.left<hr.left-0.5||q.right>hr.right+0.5){bad.push(nm+': outside the card');break;}if(bs.some(b=>q.left<b.right&&q.right>b.left&&q.top<b.bottom&&q.bottom>b.top)){bad.push(nm+': under a badge');break;}}
   const hb=hand.getBoundingClientRect();if(hr.left>=hb.left-0.5&&hr.right<=hb.right+0.5)for(const q of tr(n))for(const x of [q.left+2,(q.left+q.right)/2,q.right-2]){const t=document.elementFromPoint(x,(q.top+q.bottom)/2);if(t&&!h.contains(t)){bad.push(nm+': name under '+(t.id||t.className));break;}}
   if(hr.width<43.5||hr.height<43.5)bad.push(nm+': card '+Math.round(hr.width)+'×'+Math.round(hr.height));
   if(parseFloat(getComputedStyle(n).fontSize)<12.95)bad.push(nm+': '+getComputedStyle(n).fontSize);}}
 return {n:CARDS.length,bad};})()
