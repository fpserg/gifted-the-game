module.exports=async({ev})=>ev(`(()=>{const R=e=>{const r=e.getBoundingClientRect();return Math.round(r.top*10)/10+'+'+Math.round(r.height*10)/10};const app=document.getElementById('app');const cs=getComputedStyle(app);
 const kids=[...app.children].filter(e=>e.offsetParent||getComputedStyle(e).position==='fixed').map(e=>(e.id||e.className.split(' ')[0])+':'+R(e));
 const lanes=[...document.querySelectorAll('.lane')].map(l=>[...l.children].map(c=>Math.round(c.getBoundingClientRect().height*10)/10).join('/'));
 const loc=[...document.querySelectorAll('.loc')].map(l=>[...l.children].map(c=>(c.className.split(' ')[0])+Math.round(c.getBoundingClientRect().height)).join(','));
 return {pad:cs.paddingTop+'/'+cs.paddingBottom,gap:cs.rowGap,kids,lanes,loc,scroll:document.scrollingElement.scrollHeight-innerHeight};})()`);
