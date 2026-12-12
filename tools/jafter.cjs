module.exports=async({ev,swipe,sleep})=>{let m=await ev('__vis()');const [x,y,w,h]=m.box;const cx=x+w/2,D=15+Math.max(8,h*0.6);const log=[];let stalls=0,maxStallRun=0,run=0,sw=0;
 const ext=-(m.sh-m.ch);// column-reverse journal: scrollTop goes negative toward the oldest text
 while(sw<60){await swipe(cx,y+h/2,cx,y+h/2+D,10);sw++;const p=m.st;m=await ev('__vis()');log.push([sw,+m.st.toFixed(1),m.seen]);if(Math.abs(m.st-p)<0.5){stalls++;run++;maxStallRun=Math.max(maxStallRun,run);}else run=0;
  if(m.doc>0)return {err:'document scrolled',log};if(Math.abs(m.st-ext)<1&&m.seen>=m.total)break;}
 return {seen:m.seen,total:m.total,swipes:sw,stalls,maxStallRun,reachedEnd:Math.abs(m.st-ext)<1,ext,log};};
