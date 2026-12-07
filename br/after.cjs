// SI own real-Chrome checks of the status inspection (independent of check-status-browser.cjs)
module.exports=async({send,s,ev,sleep,tap,key,shot,A})=>{
 const out={cases:[],placement:null,choice:null,ax:null};const lang=A.lang||'ru';
 const diff=(a,b)=>{const A_=JSON.parse(a),B=JSON.parse(b);return Object.keys(A_).filter(k=>JSON.stringify(A_[k])!==JSON.stringify(B[k]));};
 const center=async sel=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,hit:(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)||{}).className||''};})()`);
 const HT={ru:['⛔ Ты не можешь играть здесь в этом ходу.','⛔ Соперник не может играть здесь в этом ходу.','⏸ Правило отключено на этот ход.'],en:['⛔ You can’t play here this turn.','⛔ The opponent can’t play here this turn.','⏸ The rule is disabled this turn.']}[lang];
 const texts=await ev(`({own:${JSON.stringify(HT[0])},foe:${JSON.stringify(HT[1])},off:${JSON.stringify(HT[2])},names:[0,1,2].map(l=>locName(loc(l))),rules:[0,1,2].map(l=>locText(loc(l)))})`);
 out.texts=texts;
 // AX tree
 await send('Accessibility.enable',{},s);const ax=await send('Accessibility.getFullAXTree',{},s);
 const btn=ax.nodes.filter(n=>n.role&&n.role.value==='button'&&n.name&&/\. /.test(n.name.value||'')&&!n.ignored).map(n=>n.name.value);
 const markAx=ax.nodes.filter(n=>!n.ignored&&n.name&&/^(⛔▾|⛔▴|⏸)$/.test(n.name.value||'')).length;
 out.ax={buttons:btn.filter(b=>texts.names.some(nm=>b.startsWith(nm+'. '))),visibleMarkNodes:markAx,
  expected:[`${texts.names[0]}. ${texts.own}`,`${texts.names[1]}. ${texts.foe}`,`${texts.names[2]}. ${texts.off}`]};
 out.ax.ok=out.ax.expected.every(x=>out.ax.buttons.includes(x))&&markAx===0;
 const want=[texts.own,texts.foe,texts.off];
 for(const sel of [true,false])for(let l=0;l<3;l++)for(const how of ['touch','enter','touch-mark']){
  await ev(`__reset(${sel})`);await sleep(150);const s0=await ev('__snap()');
  if(how==='enter'){await ev(`document.querySelector('#board button.loc-status[data-l="${l}"]').focus()`);const f=await ev(`document.activeElement&&document.activeElement.matches('button.loc-status[data-l="${l}"]')`);if(!f){out.cases.push({sel,l,how,err:'no focus'});continue;}await key('Enter','Enter',13);}
  else{const c=await center(how==='touch'?`#board button.loc-status[data-l="${l}"]`:`#board .st-mark[data-l="${l}"]`);await tap(c.x,c.y);}
  await sleep(1300);const s1=await ev('__snap()');const info=await ev("G.info||''");
  const infoOk=info.includes(texts.names[l])&&info.includes(texts.rules[l])&&info.includes(want[l]);
  const d=diff(s0,s1);out.cases.push({sel,l,how,changed:d,infoOk,ok:!d.length&&infoOk});}
 // placement on lane body (lane 2, rule off — playable)
 await ev('__reset(true)');await sleep(150);
 const pre=JSON.parse(await ev(`JSON.stringify({hand:G.hand.p.map(c=>c.uid),sel:G.sel,cost:effCost('p',G.hand.p.find(c=>c.uid===G.sel)),spent:G.spent.p,b2:G.board[2].map(c=>c.uid),draws:__draws,deck:G.deck.p.map(c=>c.uid),deckE:G.deck.e.map(c=>c.uid),UID,log:logLines.length})`));
 const lb=await ev(`(()=>{const lane=document.querySelector('#board .lane[data-l="2"]');lane.scrollIntoView({block:'center'});const sl=lane.querySelectorAll('.slots');const r=(sl[sl.length-1]||lane).getBoundingClientRect();const x=r.left+r.width/2,y=r.top+Math.min(r.height/2,30);const h=document.elementFromPoint(x,y);return {x,y,hitStatus:!!(h&&h.closest('.loc-status')),hitLane:!!(h&&h.closest('.lane[data-l="2"]'))};})()`);
 await tap(lb.x,lb.y);await sleep(1300);
 const post=JSON.parse(await ev(`JSON.stringify({hand:G.hand.p.map(c=>c.uid),sel:G.sel,spent:G.spent.p,b2:G.board[2].map(c=>c.uid),b2last:(()=>{const c=G.board[2][G.board[2].length-1];return c&&{uid:c.uid,lane:c.lane,pending:c.pending,owner:c.owner};})(),draws:__draws,deck:G.deck.p.map(c=>c.uid),deckE:G.deck.e.map(c=>c.uid),UID,log:logLines.length})`));
 out.placement={lb,pre,post,ok:post.hand.length===pre.hand.length-1&&!post.hand.includes(pre.sel)&&post.b2last&&post.b2last.uid===pre.sel&&post.b2last.lane===2&&post.b2last.pending===true&&post.spent===pre.spent+pre.cost&&post.sel==null
  &&post.draws===pre.draws&&JSON.stringify(post.deck)===JSON.stringify(pre.deck)&&JSON.stringify(post.deckE)===JSON.stringify(pre.deckE)&&post.UID===pre.UID&&post.log===pre.log};
 // choice: real Astromancer-like choice through the UI port, view board → tap status → return
 await ev('__reset(false)');await sleep(100);
 await ev(`window.__cp=UI_VIEW.chooseCard('list-card','Астромантка: выбери карту',G.deck.p.slice(0,3),true);window.__cpDone=false;__cp.then(()=>{window.__cpDone=true});window.__choiceObj=astroChoice;true`);await sleep(300);
 const c0=await ev('__snap()');const vb=await center('#viewBoardBtn');await tap(vb.x,vb.y);await sleep(400);
 const viewing=await ev("document.body.classList.contains('gg-view-board')");
 await shot('choice-viewboard');
 const st=await center('#board button.loc-status[data-l="0"]');await tap(st.x,st.y);await sleep(1300);
 const c1=await ev('__snap()');const same1=await ev('astroChoice===__choiceObj&&!__cpDone');
 const bb=await center('#backToChoiceBtn');await tap(bb.x,bb.y);await sleep(400);
 const back=await ev(`({viewing:document.body.classList.contains('gg-view-board'),same:astroChoice===__choiceObj,pending:!__cpDone,options:document.querySelectorAll('#info .astro-inline-option').length})`);
 const c2=await ev('__snap()');
 out.choice={viewing,vb,st,statusTapChanged:diff(c0,c1),sameAfterStatusTap:same1,back,afterReturnChanged:diff(c0,c2)};
 out.choice.ok=viewing&&!out.choice.statusTapChanged.length&&same1&&!back.viewing&&back.same&&back.pending&&back.options===3&&!out.choice.afterReturnChanged.length;
 await ev('finishAstroChoice(null)');await sleep(100);
 out.summary={casesOk:out.cases.filter(c=>c.ok).length,cases:out.cases.length,ax:out.ax.ok,placement:out.placement.ok,choice:out.choice.ok};
 return out;};
