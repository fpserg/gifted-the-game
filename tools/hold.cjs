// Inspector PR #95 cycle 3: UI-06 minimum (view board / return) with real touches and keys.
module.exports=async({ev,tap,swipe,key,shot,sleep,metrics,W,H})=>{
 const st=`JSON.stringify({b:G.board.map(l=>l.map(c=>c.uid)),h:G.hand.p.map(c=>c.uid),d:G.deck.p.length,sel:G.sel,spent:G.spent,phase:G.phase,turn:G.turn,rng:window.__rng,res:window.__res,same:window.__ac===astroChoice,opts:[...document.querySelectorAll('.astro-inline-option')].map(o=>o.textContent).join('|')})`;
 const rect=async sel=>await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,vis:cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.bottom>0&&r.top<innerHeight}})()`);
 const onscreen=`(()=>{const v=s=>[...document.querySelectorAll(s)].filter(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return c.display!=='none'&&c.visibility!=='hidden'&&r.height>2&&r.top>=-1&&r.bottom<=innerHeight+1}).length;return {lanes:v('#board .lane'),rules:v('.loc .lt'),hand:v('#hand .hc'),opts:v('.astro-inline-option'),docScroll:document.scrollingElement.scrollHeight-innerHeight}})()`;
 const out={steps:[],bad:[]};const s0=await ev(st);const ok=(n,c)=>{out.steps.push(n+':'+(c?'ok':'FAIL'));if(!c)out.bad.push(n);};
 out.before=await ev(onscreen);
 const vb=await rect('#viewBoardBtn');ok('viewBtn visible >=44',vb&&vb.vis&&vb.w>=44&&vb.h>=44);out.viewBtn=vb&&[Math.round(vb.w),Math.round(vb.h)];
 for(let round=0;round<3;round++){
  await tap(vb.x,vb.y);ok('r'+round+' viewing',await ev(`document.body.classList.contains('gg-view-board')`));
  const on=await ev(onscreen);if(round===0)out.viewing=on;ok('r'+round+' board/rules/hand on screen',on.lanes===3&&on.rules===3&&on.hand>0&&on.docScroll<=0);
  // try to act while viewing
  const hc=await rect('#hand .hc'),lane=await rect('#board .lane'),end=await rect('#end'),menu=await rect('#menuBtn'),lib=await rect('#libBtn'),help=await rect('#helpBtn'),loc=await rect('#board .loc');
  for(const [n,r] of [['hand',hc],['lane',lane],['end',end],['menu',menu],['lib',lib],['help',help],['loc',loc]])if(r&&r.vis)await tap(r.x,r.y);
  if(hc&&lane)await swipe(hc.x,hc.y,lane.x,lane.y,12);
  await ev(`document.getElementById('end').focus()`);await key('Enter','Enter',13);await ev(`(document.querySelector('#hand .hc')||document.body).focus()`);await key('Enter','Enter',13);await key(' ','Space',32);
  if(round===1){await metrics(H,W);await metrics(W,H);ok('r1 still viewing after rotation',await ev(`document.body.classList.contains('gg-view-board')`));}
  const ov=await ev(`!document.getElementById('ov').classList.contains('hide')`);ok('r'+round+' no overlay opened',!ov);
  ok('r'+round+' state/RNG/choice unchanged while viewing',await ev(st)===s0);if(round===0)await shot('viewing');
  const bk=await rect('#backToChoiceBtn');ok('r'+round+' back visible >=44',bk&&bk.vis&&bk.w>=44&&bk.h>=44);await tap(bk.x,bk.y);
  ok('r'+round+' returned',!(await ev(`document.body.classList.contains('gg-view-board')`)));ok('r'+round+' same choice/options after return',await ev(st)===s0);}
 // choose the LAST option with real touch, scrolling the list by swiping if needed
 for(let i=0;i<8;i++){const r=await ev(`(()=>{const o=[...document.querySelectorAll('.astro-inline-option')].pop();const r=o.getBoundingClientRect();const l=o.parentElement.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,inside:r.top>=l.top-1&&r.bottom<=l.bottom+1,lx:l.left+l.width/2,ly0:l.top+l.height*0.8,ly1:l.top+l.height*0.2}})()`);
  if(r.inside){const before=await ev(`window.__res`);ok('scroll did not select',before==='pending');await tap(r.x,r.y);break;}await swipe(r.lx,r.ly0,r.lx,r.ly1,10);}
 const res=await ev(`window.__res`),want=await ev(`window.__want[window.__want.length-1]`);ok('last option resolved by real tap',res===want);
 ok('view mode cleared after resolution',!(await ev(`document.body.classList.contains('gg-view-board')`)));ok('view button hidden w/o choice',!((await rect('#viewBoardBtn'))||{}).vis);
 return out;};
