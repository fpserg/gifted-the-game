// Inspector PR #95 cycle 4: modal drag guard with real touch drags.
module.exports=async({send,s,ev,sleep,tap,metrics,W,H,shot})=>{
 const st=`JSON.stringify({b:G.board.map(l=>l.map(c=>c.uid)),h:G.hand.p.map(c=>c.uid),spent:G.spent,rng:window.__rng})`;
 const ghost=`({ghost:document.querySelectorAll('.drag-ghost,.ghost,[class*="ghost"]').length,drop:document.querySelectorAll('.drop-target').length})`;
 const rect=async q=>await ev(`(()=>{const e=document.querySelector(${JSON.stringify(q)});if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,h:r.height,vis:r.height>2&&getComputedStyle(e).display!=='none'}})()`);
 const touch=async(type,x,y)=>send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:7,radiusX:3,radiusY:3}]},s);
 const drag=async(a,b,mid)=>{await touch('touchStart',a.x,a.y);await sleep(30);const n=16;for(let i=1;i<=n;i++){await sleep(16);await touch('touchMove',a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n);if(mid&&i===6)await mid();}await sleep(30);await touch('touchEnd');await sleep(250);};
 const laneDrop=async l=>await ev(`(()=>{const e=document.querySelectorAll('#board .lane')[${l}];const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height*0.8}})()`);
 const handHot=async()=>await ev(`(()=>{const e=document.getElementById('hand');const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
 const pend=async()=>await rect(`#board .mc[data-uid="${await ev('window.__pend')}"]`);
 const res={},open=async(kind)=>{if(kind==='lane')await ev(`UI_VIEW.chooseLane('x',[0,1,2],true).then(v=>window.__res=v);1`);else if(kind==='board-card')await ev(`UI_VIEW.chooseCard('board-card','x',G.board.flat().filter(c=>c.owner==='p'),true).then(v=>window.__res=v);1`);else await ev(`UI_VIEW.chooseCard('list-card','x',[...G.deck.p.slice(0,3)],true).then(v=>window.__res=v);1`);await sleep(150);};
 const close=async()=>{await ev(`finishAstroChoice(null);1`);await sleep(150);};
 // positives
 let s0=JSON.parse(await ev(st));let hc=await rect('#hand .hc');if(hc&&hc.vis){await drag(hc,await laneDrop(0));let s1=JSON.parse(await ev(st));res.P1_handToLane_noChoice=s1.b[0].length>s0.b[0].length?'placed':'NOT placed';}
 await ev(`(()=>{const c=G.board[0].find(c=>c.pending&&c.owner==='p'&&c.uid!==window.__pend);if(c){unplace(c)}G.spent.p=0;render();return 1})()`).catch(()=>0);await sleep(100);
 s0=JSON.parse(await ev(st));let pc=await pend();if(pc){await drag(pc,await handHot());const s1=JSON.parse(await ev(st));res.P2_pendingToHand_noChoice=s1.h.includes(await ev('window.__pend'))?'returned':'NOT returned';
  if(s1.h.includes(await ev('window.__pend'))){await ev(`(()=>{place('p',findCard(window.__pend),2);G.spent.p=0;render();return 1})()`);await sleep(100);}}
 // negatives with a pending choice (list/board/lane) and in view mode
 for(const kind of ['list-card','board-card','lane'])for(const view of [false,true]){
  await open(kind);if(view){const vb=await rect('#viewBoardBtn');if(!vb||!vb.vis){res[kind+(view?'+view':'')]='no view button';await close();continue;}await tap(vb.x,vb.y);}
  const a=JSON.parse(await ev(st));const same0=await ev('window.__ac=astroChoice,1');
  hc=await rect('#hand .hc');if(hc&&hc.vis)await drag(hc,await laneDrop(0));pc=await pend();if(pc&&pc.vis)await drag(pc,await handHot());
  const b=JSON.parse(await ev(st));const g=await ev(ghost);const same=await ev('window.__ac===astroChoice');
  res[kind+(view?'+view':'')]=(JSON.stringify(a)===JSON.stringify(b)?'no change':'CHANGED '+JSON.stringify(b))+(g.ghost||g.drop?' STALE '+JSON.stringify(g):'')+(same?'':' CHOICE CHANGED')+(hc&&hc.vis?'':' (hand hidden)');
  if(view){const bk=await rect('#backToChoiceBtn');bk&&await tap(bk.x,bk.y);}await close();}
 // mid-gesture: choice opens while dragging
 s0=JSON.parse(await ev(st));hc=await rect('#hand .hc');
 await drag(hc,await laneDrop(0),async()=>{await open('list-card');});
 const g1=await ev(ghost);const s1=JSON.parse(await ev(st));res.N5_midGestureChoice=(JSON.stringify({b:s0.b,h:s0.h})===JSON.stringify({b:s1.b,h:s1.h})?'no placement':'PLACED')+(g1.ghost||g1.drop?' STALE':' clean');
 const ln=await laneDrop(1);await tap(ln.x,ln.y);res.N5_tapLaneDuringChoice=JSON.stringify(JSON.parse(await ev(st)).b)===JSON.stringify(s1.b)?'no placement':'PLACED';await close();
 // pointercancel mid-drag
 s0=JSON.parse(await ev(st));hc=await rect('#hand .hc');const ln0=await laneDrop(0);await touch('touchStart',hc.x,hc.y);for(let i=1;i<=8;i++){await sleep(16);await touch('touchMove',hc.x+(ln0.x-hc.x)*i/16,hc.y+(ln0.y-hc.y)*i/16);}
 await touch('touchCancel');await sleep(200);const g2=await ev(ghost);res.N6_touchCancel=(JSON.stringify(JSON.parse(await ev(st)).b)===JSON.stringify(s0.b)?'no placement':'PLACED')+(g2.ghost||g2.drop?' STALE '+JSON.stringify(g2):' clean');
 // rotation mid-drag (ordinary drag, no choice): no stale ghost afterwards
 hc=await rect('#hand .hc');await touch('touchStart',hc.x,hc.y);for(let i=1;i<=6;i++){await sleep(16);await touch('touchMove',hc.x,hc.y-i*8);}await metrics(H,W);await metrics(W,H);await touch('touchEnd');await sleep(250);
 const g3=await ev(ghost);res.N7_rotationMidDrag=(g3.ghost||g3.drop)?'STALE '+JSON.stringify(g3):'clean';
 // keyboard during choice + selection carried over after choice
 await open('list-card');const sb=JSON.parse(await ev(st));hc=await rect('#hand .hc');await tap(hc.x,hc.y);const selDuring=await ev('G.sel');
 await ev(`document.querySelector('#hand .hc').focus();1`);await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'},s);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13},s);await sleep(150);
 const selAfterKey=await ev('G.sel');const sk=JSON.parse(await ev(st));res.N8_keyboardDuringChoice=JSON.stringify({b:sk.b,h:sk.h,rng:sk.rng,sp:sk.spent})===JSON.stringify({b:sb.b,h:sb.h,rng:sb.rng,sp:sb.spent})?'no state change':'CHANGED';
 await tap(hc.x,hc.y);const selBeforeClose=await ev('G.sel');const o=await rect('.astro-inline-option');o&&await tap(o.x,o.y);await sleep(200);
 const selAfterChoice=await ev('G.sel');const before=JSON.parse(await ev(st)).b;const l2=await laneDrop(1);await tap(l2.x,l2.y);const after=JSON.parse(await ev(st)).b;
 res.N9_selectionCarry={selDuring,selAfterKey,selBeforeClose,selAfterChoice,laneTapAfterChoice:JSON.stringify(before)===JSON.stringify(after)?'no placement':'PLACED'};
 return res;};
