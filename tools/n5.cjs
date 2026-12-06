module.exports=async({send,s,ev,sleep})=>{
 const st=`JSON.stringify({b:G.board.map(l=>l.map(c=>c.uid)),h:G.hand.p.map(c=>c.uid)})`;
 const touch=async(type,x,y)=>send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:9,radiusX:3,radiusY:3}]},s);
 const out={};
 for(const variant of ['choice','nochoice']){
  const s0=await ev(st);const hc=await ev(`(()=>{const r=document.querySelector('#hand .hc').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  await touch('touchStart',hc.x,hc.y);for(let i=1;i<=8;i++){await sleep(16);await touch('touchMove',hc.x,hc.y-i*10);}await sleep(50);
  const ghostBefore=await ev(`document.querySelectorAll('.drag-ghost,[class*="ghost"]').length`);
  if(variant==='choice'){await ev(`UI_VIEW.chooseCard('list-card','x',[...G.deck.p.slice(0,3)],true);1`);await sleep(150);}
  // find a point in a lane that hit-tests to the lane now
  const tgt=await ev(`(()=>{for(const e of document.querySelectorAll('#board .lane')){const r=e.getBoundingClientRect();for(let f=0.95;f>0.05;f-=0.05){const x=r.left+r.width/2,y=r.top+r.height*f;const h=document.elementFromPoint(x,y);if(h&&h.closest('.lane')===e)return {x,y};}}return null})()`);
  if(tgt){const cx=hc.x,cy=hc.y-80;for(let i=1;i<=12;i++){await sleep(16);await touch('touchMove',cx+(tgt.x-cx)*i/12,cy+(tgt.y-cy)*i/12);}}
  await sleep(40);await touch('touchEnd');await sleep(250);
  const s1=await ev(st);out[variant]={ghostBeforeChoice:ghostBefore,target:!!tgt,result:s0===s1?'no placement':'PLACED',stale:await ev(`document.querySelectorAll('.drag-ghost,[class*="ghost"],.drop-target').length`)};
  await ev(`(()=>{if(astroChoice)finishAstroChoice(null);for(const l of G.board)for(const c of [...l])if(c.owner==='p'&&c.pending&&c.uid!==window.__pend)unplace(c);G.sel=null;G.spent.p=0;render();return 1})()`);await sleep(150);}
 return out;};
