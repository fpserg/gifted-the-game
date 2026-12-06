module.exports=async({ev})=>await ev(`(()=>{const out=[];for(const m of document.querySelectorAll('#board .mc')){const r=m.getBoundingClientRect();
 const pts=[];for(let y=r.top+0.5;y<r.bottom;y+=0.5)for(let x=r.left+0.5;x<r.right;x+=0.5){if(x>=innerWidth||y>=innerHeight)continue;const e=document.elementFromPoint(x,y);if(e&&!m.contains(e)&&!e.contains(m))pts.push([+(x-r.left).toFixed(1),+(y-r.top).toFixed(1),e.id||e.className]);}
 if(pts.length)out.push({uid:m.dataset.uid,w:+r.width.toFixed(2),h:+r.height.toFixed(2),n:pts.length,first:pts.slice(0,4),depthMax:Math.max(...pts.map(p=>Math.min(p[0],p[1],r.width-p[0],r.height-p[1]))).toFixed(2)});}
 const hr=document.getElementById('hand').getBoundingClientRect();return {handTop:hr.top,out};})()`);
