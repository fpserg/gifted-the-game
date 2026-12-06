// Inspector PR #95 cycle 3: effective own hit square of every placed card + real taps (centre and corners).
module.exports=async({ev,tap,shot,sleep})=>{
 await ev(`window.__sq=(el)=>{const r=el.getBoundingClientRect(),st=2,cols=Math.max(1,Math.ceil(r.width/st)),rows=Math.max(1,Math.ceil(r.height/st));let best=0,bi=0,bj=0,prev=new Array(cols).fill(0);
  for(let j=0;j<rows;j++){const cur=new Array(cols).fill(0);for(let i=0;i<cols;i++){const x=r.left+i*st+1,y=r.top+j*st+1;let own=false;
   if(x>=0&&y>=0&&x<innerWidth&&y<innerHeight){const e=document.elementFromPoint(x,y);own=!!(e&&e.closest('.mc')===el);}
   cur[i]=own?(i&&j?Math.min(prev[i],cur[i-1],prev[i-1]):0)+1:0;if(cur[i]>best){best=cur[i];bi=i;bj=j;}}prev=cur;}
  const side=best*st,x1=r.left+bi*st+1,y1=r.top+bj*st+1;return {side,x0:x1-side+st,y0:y1-side+st,x1,y1,w:+r.width.toFixed(1),h:+r.height.toFixed(1)};};1`);
 await ev(`window.__cov=(m)=>{const r=m.getBoundingClientRect();let tot=0,cov=0;const by={};for(let y=r.top+1;y<r.bottom;y+=2)for(let x=r.left+1;x<r.right;x+=2){tot++;if(y>=innerHeight||x>=innerWidth||x<0||y<0){cov++;by.offscreen=(by.offscreen||0)+1;continue;}const e=document.elementFromPoint(x,y);if(!e||m.contains(e)||e.contains(m))continue;cov++;const k=e.id?'#'+e.id:(e.closest('[id]')?'#'+e.closest('[id]').id+'>'+e.className:e.className);by[k]=(by[k]||0)+1;}return {covPct:+(100*cov/tot).toFixed(1),by};};1`);
 const cards=await ev(`[...document.querySelectorAll('#board .mc')].map(m=>{const c=findCard(+m.dataset.uid);return {uid:+m.dataset.uid,owner:c.owner,pending:!!c.pending,lane:c.lane,...__sq(m),...__cov(m)};})`);
 const vis=await ev(`(()=>{const st=document.createElement('style');st.id='__pe';st.textContent='*,*::before,*::after{pointer-events:auto!important}';document.head.appendChild(st);
  const r=[...document.querySelectorAll('#board .mc')].map(m=>({uid:+m.dataset.uid,...__cov(m)}));st.remove();return r;})()`);
 const visBad=vis.filter(v=>v.covPct>0).map(v=>'uid'+v.uid+' '+v.covPct+'% '+JSON.stringify(v.by));
 const snap=`JSON.stringify({b:G.board.map(l=>l.map(c=>c.uid)),h:G.hand.p.map(c=>c.uid)})`;
 const out={n:cards.length,minSide:Math.min(...cards.map(c=>c.side)),small:cards.filter(c=>c.side<44).map(c=>c.owner+c.uid+':'+c.side+' ('+c.w+'x'+c.h+')'),visualCovered:visBad,covered:cards.filter(c=>c.covPct>0).map(c=>c.owner+c.uid+' L'+c.lane+' '+c.covPct+'% '+JSON.stringify(c.by)),minBox:Math.min(...cards.map(c=>Math.min(c.w,c.h))),taps:{ok:0,bad:[]}};
 const order=await ev(`JSON.stringify(G.board.map(l=>l.map(c=>c.uid)))`);
 const restore=async(c)=>{await ev(`(()=>{const c=findCard(${c.uid});if(c&&c.lane<0){place('p',c,${c.lane});}const o=JSON.parse('${order}');for(let l=0;l<3;l++){G.board[l].sort((a,b)=>o[l].indexOf(a.uid)-o[l].indexOf(b.uid));}G.spent.p=0;G.info=null;G.sel=null;render();return 1})()`);await sleep(80);};
 const sqOf=async uid=>await ev(`__sq(document.querySelector('#board .mc[data-uid="${uid}"]'))`);
 const own=cards.filter(c=>c.owner==='p'&&c.pending),firstPerLane=[...new Set(own.map(c=>c.lane))].map(l=>own.find(c=>c.lane===l));
 for(const c0 of own){const c={...c0,...(await sqOf(c0.uid))};const pts=[[(c.x0+c.x1)/2,(c.y0+c.y1)/2,'centre']];if(firstPerLane.includes(c))pts.push([c.x0+3,c.y0+3,'tl'],[c.x1-3,c.y0+3,'tr'],[c.x0+3,c.y1-3,'bl'],[c.x1-3,c.y1-3,'br']);
  for(const [x,y,where] of pts){const before=JSON.parse(await ev(snap));await tap(x,y);const after=JSON.parse(await ev(snap));
   const back=after.h.includes(c.uid)&&!after.b.flat().includes(c.uid);const others=before.b.flat().filter(u=>u!==c.uid).every(u=>after.b.flat().includes(u));
   if(back&&others)out.taps.ok++;else out.taps.bad.push(c.uid+'@'+where+(back?'':' notReturned')+(others?'':' neighbourAffected'));await restore(c);}}
 for(const c of cards.filter(c=>c.owner==='e').slice(0,3)){const before=await ev(snap);await tap((c.x0+c.x1)/2,(c.y0+c.y1)/2);const info=await ev(`document.getElementById('info').textContent`);const after=await ev(snap);
  const exp=c.pending?await ev(`tx('info.enemyHidden','')`):await ev(`findCard(${c.uid}).def.name?(typeof cardName==='function'?cardName(findCard(${c.uid})):findCard(${c.uid}).def.name):''`);
  if(before===after&&(c.pending?info.includes(exp):info.length>0&&info!==(await ev(`tx('info.enemyHidden','')`))))out.taps.ok++;else out.taps.bad.push('e'+c.uid+' info:'+info.slice(0,40));}
 await shot('board');return out;};
