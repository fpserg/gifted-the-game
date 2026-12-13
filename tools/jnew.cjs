module.exports=async({ev,sleep,shot})=>{await ev(`(()=>{const g=document.getElementById('log');g.scrollTop=-30;return 1})()`);await sleep(100);
 return await ev(`(()=>{const msg=LANG==='en'?'SI new entry check':'SI проверка новой записи';say(msg);render();const g=document.getElementById('log');const gb=g.getBoundingClientRect();const n=[...g.childNodes].find(x=>x.nodeType===3);const t=n.textContent;const k=t.lastIndexOf(msg);const rg=document.createRange();
  const vis=(a,b)=>{rg.setStart(n,a);rg.setEnd(n,b);const r=rg.getBoundingClientRect();return {top:+r.top.toFixed(1),bot:+r.bottom.toFixed(1),in:r.top>=gb.top-0.5&&r.bottom<=gb.bottom+0.5};};
  return {st:g.scrollTop,box:[gb.top,gb.bottom],first:vis(k,k+2),last:vis(t.length-2,t.length),tail:t.slice(-40)};})()`);};
