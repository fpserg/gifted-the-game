module.exports=async({ev,tap,key})=>{
 const S=`JSON.stringify({b:G.board.map(l=>l.map(c=>c.uid+(c.pending?'p':''))),h:G.hand.p.map(c=>c.uid),sel:G.sel,sp:G.spent.p,t:G.turn,ph:G.phase,ac:!!astroChoice,rnd:Math.random.__n||0})`;
 await ev(`(()=>{const o=Math.random;let n=0;Math.random=function(){n++;Math.random.__n=n;return o()};Math.random.__n=0;G.sel=G.hand.p[0].uid;G.info=null;render();return 1})()`);
 const out=[];
 for(let l=0;l<3;l++){const s0=await ev(S);const p=await ev(`(()=>{const b=document.querySelector('.loc .ln.loc-status[data-l="${l}"]');if(!b)return null;const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}})()`);
  if(!p){out.push('lane '+l+': no status control');continue;}
  await tap(p.x,p.y);const s1=await ev(S);const info=await ev(`document.getElementById('info').textContent`);const want=await ev(`laneStatusText(${l})`);
  out.push(`lane ${l} tap ${Math.round(p.w)}×${Math.round(p.h)}: state ${s0===s1?'same':'CHANGED '+s0+' → '+s1}; info has status ${info.includes(want.replace(/<[^>]+>/g,''))}`);
  await ev(`document.querySelector('.loc .ln.loc-status[data-l="${l}"]').focus(),1`);if(key)await key('Enter','Enter',13);const s2=await ev(S);out.push(`lane ${l} Enter: state ${s0===s2?'same':'CHANGED'}`);}
 // tap on the rule text of a playable lane with the card selected still places (normal action kept)
 const r=await ev(`(()=>{const l=[0,1,2].find(l=>canPlay('p',l));if(l===undefined)return null;const e=document.querySelector('.lane[data-l="'+l+'"] .lt');const q=e.getBoundingClientRect();return {l,x:q.left+q.width/2,y:q.top+q.height/2}})()`);
 if(r){const before=await ev(`G.board[${r.l}].length`);await tap(r.x,r.y);out.push(`rule-text tap on playable lane ${r.l} with a selected card places: ${(await ev(`G.board[${r.l}].length`))>before}`);}
 return out;};
