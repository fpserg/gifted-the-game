module.exports=async({ev,swipe,sleep})=>{let m=await ev('__vis()');const [x,y,w,h]=m.box;const cx=x+w/2,D=15+Math.max(8,h*0.6);const log=[];
 for(let i=0;i<14;i++){await swipe(cx,y+h/2,cx,y+h/2+D,10);m=await ev('__vis()');log.push([+m.st.toFixed(2),m.seen]);}
 const miss=await ev(`(()=>{const g=document.getElementById('log');const t=[...g.childNodes].find(x=>x.nodeType===3).textContent;const out=[];for(let i=0;i<t.length;i++)if(!__seen.has(i))out.push(i);return {idx:out.length?[out[0],out[out.length-1]]:null,text:out.map(i=>t[i]).join(''),full:t};})()`);
 return {seen:m.seen,total:m.total,log,miss};};
