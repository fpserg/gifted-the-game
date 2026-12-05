module.exports=async({ev,swipe})=>{const rect=async s=>await ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
 const before=await ev(`JSON.stringify(G.board.map(l=>l.map(c=>c.uid)))`);const hc=await rect('#hand .hc'),lane=await rect('#board .lane');await swipe(hc.x,hc.y,lane.x,lane.y,14);
 const after=await ev(`JSON.stringify(G.board.map(l=>l.map(c=>c.uid)))`);return {choiceOpen:await ev('!!astroChoice'),placedDuringChoice:before!==after,res:await ev('window.__res')};};
