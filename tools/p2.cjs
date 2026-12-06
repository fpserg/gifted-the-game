module.exports=async({send,s,ev,sleep})=>{const touch=async(type,x,y)=>send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:5}]},s);
 const pc=await ev(`(()=>{const r=document.querySelector('#board .mc[data-uid="'+window.__pend+'"]').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
 const hp=await ev(`(()=>{const h=document.getElementById('hand');const r=h.getBoundingClientRect();for(const f of [0.5,0.3,0.7,0.1,0.9])for(const g of [0.5,0.25,0.75]){const x=r.left+r.width*f,y=r.top+r.height*g;const t=document.elementFromPoint(x,y);if(t&&t.closest('#hand'))return {x,y};}return null})()`);
 if(!hp)return {hand:'no hit-testable point in #hand'};
 await touch('touchStart',pc.x,pc.y);const n=20;for(let i=1;i<=n;i++){await sleep(16);const f=i/n;const x=i<=6?pc.x:pc.x+(hp.x-pc.x)*(i-6)/(n-6),y=pc.y+(hp.y-pc.y)*f;await touch('touchMove',x,y);}
 await sleep(30);await touch('touchEnd');await sleep(250);return {returned:await ev(`G.hand.p.some(c=>c.uid===window.__pend)`)};};
