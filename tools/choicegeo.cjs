// SI: choice panel / choiceTools / journal geometry before and in "view board", real taps (independent probe)
module.exports=async({ev,tap,sleep,shot})=>{
 const geo=()=>ev(`(()=>{const q=s=>{const e=document.querySelector(s);if(!e||!e.offsetParent&&getComputedStyle(e).position!=='fixed')return null;const r=e.getBoundingClientRect();if(!r.width&&!r.height)return null;return [r.left,r.top,r.right,r.bottom].map(v=>+v.toFixed(1));};
  const ov=(a,b)=>a&&b&&Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
  const L=q('#log'),I=q('#info'),C=q('#choiceTools');const btns=[...document.querySelectorAll('#choiceTools button,#info .astro-inline-option,#info button')].filter(b=>b.offsetParent).map(b=>{const r=b.getBoundingClientRect();const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {id:b.id||b.className.slice(0,20),w:+r.width.toFixed(1),h:+r.height.toFixed(1),hitSelf:!!(t&&(t===b||b.contains(t))),inVp:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth};});
  return {log:L,info:I,tools:C,logInfo:ov(L,I),logTools:ov(L,C),doc:document.scrollingElement.scrollHeight-innerHeight,view:document.body.classList.contains('gg-view-board'),btns};})()`);
 await ev(`(()=>{try{closeOv()}catch{};window.__cp=UI_VIEW.chooseCard('list-card',LANG==='en'?'Astromancer: choose a card':'Астромантка: выбери карту',G.deck.p.slice(0,3),true);return 1})()`);await sleep(400);
 const g0=await geo();await shot('choice');
 const vb=await ev(`(()=>{const b=document.getElementById('viewBoardBtn');if(!b)return null;const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
 let g1=null,g2=null;if(vb){await tap(vb.x,vb.y);await sleep(400);g1=await geo();await shot('viewboard');
  const bb=await ev(`(()=>{const b=document.getElementById('backToChoiceBtn');if(!b)return null;const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);if(bb){await tap(bb.x,bb.y);await sleep(400);g2=await geo();}}
 await ev('try{finishAstroChoice(null)}catch(e){}');
 const bad=[];for(const [k,g] of [['choice',g0],['view',g1],['back',g2]]){if(!g){bad.push(k+':missing');continue;}if(g.logInfo>0)bad.push(k+':log∩info '+g.logInfo);if(g.logTools>0)bad.push(k+':log∩tools '+g.logTools);if(g.doc>0)bad.push(k+':doc '+g.doc);
  for(const b of g.btns){if(b.h<44||b.w<44)bad.push(k+':btn<44 '+b.id+' '+b.w+'x'+b.h);if(!b.hitSelf)bad.push(k+':btn not hit '+b.id);if(!b.inVp)bad.push(k+':btn off-screen '+b.id);}}
 if(g1&&!g1.view)bad.push('view mode not entered');if(g2&&g2.view)bad.push('did not return');
 return {bad,g0,g1,g2};};
