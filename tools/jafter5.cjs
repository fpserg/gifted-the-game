// phase shift p (short pre-drag), N swipes to the oldest text, N swipes back to the latest; then a new entry.
module.exports=async({ev,swipe,sleep,A})=>{const p=+(process.env.SI_PHASE||0);let m=await ev('__vis()');const [x,y,w,h]=m.box;const cx=x+w/2,cy=y+h/2,D=15+Math.max(8,h*0.6);
 const fp0=m.fp;const res={phase:p,ch:m.ch,sh:m.sh,docMax:0,boardMax:0,fpChanged:false};
 if(p>0){await swipe(cx,cy,cx,cy+15+p,6);await sleep(150);}
 const fwd=[];for(let i=0;i<16;i++){await swipe(cx,cy,cx,cy+D,10);await sleep(60);m=await ev('__vis()');fwd.push(+m.st.toFixed(1));res.docMax=Math.max(res.docMax,m.doc,m.docX);res.boardMax=Math.max(res.boardMax,m.board);if(m.fp!==fp0)res.fpChanged=true;}
 res.fwd={clip:m.worstBestClip,lines:m.nLines,strict:m.strict,loose:m.loose,total:m.total,missStrict:await ev("__missing('__S')"),path:fwd};
 await ev('__reset()');m=await ev('__vis()');const back=[];for(let i=0;i<16;i++){await swipe(cx,y+h-2,cx,y+h-2-D,10);await sleep(60);m=await ev('__vis()');back.push(+m.st.toFixed(1));res.docMax=Math.max(res.docMax,m.doc,m.docX);if(m.fp!==fp0)res.fpChanged=true;}
 res.back={clip:m.worstBestClip,lines:m.nLines,strict:m.strict,loose:m.loose,total:m.total,missStrict:await ev("__missing('__S')"),path:back,endSt:m.st};
 // scroll away again, then a new entry must bring the latest line back into view
 for(let i=0;i<3;i++)await swipe(cx,cy,cx,cy+D,10);const before=(await ev('__vis()')).st;
 const nl=await ev(`(()=>{say(LANG==='en'?'SI new entry check':'SI проверка новой записи');render();const g=document.getElementById('log');const gb=g.getBoundingClientRect();const n=[...g.childNodes].find(x=>x.nodeType===3);const t=n.textContent;const k=t.lastIndexOf(LANG==='en'?'SI new entry check':'SI проверка новой записи');const rg=document.createRange();rg.setStart(n,k);rg.setEnd(n,k+2);const r=rg.getBoundingClientRect();return {st:g.scrollTop,newVisible:r.top>=gb.top-0.5&&r.bottom<=gb.bottom+0.5};})()`);
 res.newEntry={stBefore:before,...nl};
 const info=await ev(`(()=>{const g=document.getElementById('log').getBoundingClientRect(),i=document.getElementById('info');const ir=i.getBoundingClientRect();return {log:[g.top,g.bottom].map(v=>+v.toFixed(1)),info:[ir.top,ir.bottom].map(v=>+v.toFixed(1)),infoHidden:getComputedStyle(i).display==='none'||i.hidden,gap:+(ir.top-g.bottom).toFixed(1)};})()`);res.geom=info;
 res.ok=res.fwd.loose===res.fwd.total&&res.back.loose===res.back.total&&res.fwd.clip<=1.6&&res.back.clip<=1.6&&res.docMax===0&&!res.fpChanged&&res.newEntry.newVisible&&Math.abs(res.back.endSt)<1;return res;};
