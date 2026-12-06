module.exports=async({send,s,ev,sleep,tap})=>{const out={};
 const rect=async q=>await ev(`(()=>{const e=document.querySelector(${JSON.stringify(q)});if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,vis:r.height>2&&getComputedStyle(e).display!=='none'}})()`);
 const lane=async l=>await ev(`(()=>{const e=document.querySelectorAll('#board .lane')[${l}];const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height*0.8}})()`);
 const B=`JSON.stringify(G.board.map(l=>l.map(c=>c.uid)))`;
 for(const how of ['tap','key']){
  await ev(`G.sel=null;render();UI_VIEW.chooseCard('list-card','x',[...G.deck.p.slice(0,3)],true).then(v=>window.__res=v);1`);await sleep(150);
  const hc=await rect('#hand .hc');if(!hc||!hc.vis){out[how]='hand hidden';await ev('finishAstroChoice(null);1');continue;}
  if(how==='tap')await tap(hc.x,hc.y);else{await ev(`document.querySelector('#hand .hc').focus();1`);await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'},s);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13},s);await sleep(150);}
  const selDuring=await ev('G.sel');const hl=await ev(`document.querySelectorAll('#hand .hc.sel,#hand .hc.selected,#hand .hc[aria-pressed="true"]').length`);
  const o=await rect('.astro-inline-option');await tap(o.x,o.y);await sleep(200);const selAfter=await ev('G.sel');
  const b0=await ev(B);const l=await lane(1);await tap(l.x,l.y);const b1=await ev(B);
  out[how]={selDuring,highlighted:hl,selAfterChoice:selAfter,laneTapAfter:b0===b1?'no placement':'PLACED'};
  await ev(`(()=>{for(const l of G.board)for(const c of [...l])if(c.owner==='p'&&c.pending&&c.uid!==window.__pend)unplace(c);G.sel=null;G.spent.p=0;render();return 1})()`).catch(()=>0);await sleep(100);}
 return out;};
