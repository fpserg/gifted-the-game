module.exports=async({ev,swipe,sleep,shot})=>{let m=await ev('__vis()');const [x,y,w,h]=m.box;const cx=x+w/2,D=15+Math.max(8,h*0.6);
 for(let i=0;i<14;i++)await swipe(cx,y+h/2,cx,y+h/2+D,10);await sleep(300);m=await ev('__vis()');
 const geo=await ev(`(()=>{const g=document.getElementById('log');const gb=g.getBoundingClientRect();const cs=getComputedStyle(g);const n=[...g.childNodes].find(x=>x.nodeType===3);const rg=document.createRange();rg.selectNodeContents(n);const lines=[...rg.getClientRects()].map(r=>[+r.top.toFixed(2),+r.bottom.toFixed(2)]);
  const uniq=[];for(const l of lines)if(!uniq.some(u=>Math.abs(u[0]-l[0])<1))uniq.push(l);
  return {st:g.scrollTop,sh:g.scrollHeight,ch:g.clientHeight,box:[+gb.top.toFixed(2),+gb.bottom.toFixed(2)],bt:cs.borderTopWidth,pad:cs.paddingTop+'/'+cs.paddingBottom,lh:cs.lineHeight,fs:cs.fontSize,dir:cs.flexDirection,disp:cs.display,ov:cs.overflowY,lines:uniq.sort((a,b)=>a[0]-b[0]).slice(0,3)};})()`);
 await shot('journal-end');
 const prog=await ev(`(()=>{const g=document.getElementById('log');g.scrollTop=-99999;const a=g.scrollTop;return a;})()`);const m2=await ev('__vis()');
 return {seenSwipe:m.seen,total:m.total,geo,progMin:prog,seenAfterProgrammatic:m2.seen};};
