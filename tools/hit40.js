(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));
 try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);G.turn=4;G.locs=['treasury','arena','observatory'].map(id=>LOCS.find(l=>l.id===id));G.locRev=[true,true,true];
 for(const l of [0,1,2])for(let k=0;k<4;k++)for(const s of ['p','e']){let c=G.hand[s].shift()||G.deck[s].shift();if(!c)continue;G.board[l].push(c);c.owner=s;c.lane=l;c.pending=s==='p';c.revealed=false;}
 while(G.hand.p.length>3)G.deck.p.push(G.hand.p.pop());G.spent.p=0;G.info=null;G.sel=null;render();await W(100);
 const B=document.getElementById('board');const name=e=>e?(e.id?'#'+e.id:e.tagName.toLowerCase())+(typeof e.className==='string'&&e.className?'.'+e.className.split(' ').join('.'):''):'null';
 const res=[];for(const top of [0,'max']){B.scrollTop=top==='max'?B.scrollHeight:0;await W(50);
  for(const c of B.querySelectorAll('.lane[data-l="2"] .mc')){const r=c.getBoundingClientRect();const occ={};let hits=0,n=0;
   for(let y=Math.ceil(r.top);y<r.bottom;y+=1)for(let x=Math.ceil(r.left);x<r.right;x+=1){n++;const t=document.elementFromPoint(x,y);if(t&&(t===c||c.contains(t)))hits++;else{const k=name(t);occ[k]=(occ[k]||0)+1;}}
   res.push({scroll:B.scrollTop,uid:c.dataset.uid,owner:c.closest('.slots')?.className,rect:[r.left,r.top,r.right,r.bottom].map(v=>+v.toFixed(1)),w:+r.width.toFixed(1),h:+r.height.toFixed(1),hitFrac:+(hits/n).toFixed(3),occ});}}
 const br=B.getBoundingClientRect();const hr=document.getElementById('hand').getBoundingClientRect();
 return {vw:innerWidth,vh:innerHeight,board:[br.left,br.top,br.right,br.bottom,B.clientHeight,B.scrollHeight],hand:[hr.left,hr.top,hr.right,hr.bottom],res};})()
