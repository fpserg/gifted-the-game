#!/usr/bin/env node
// UI-A (#94) cycle 5, MAJOR-4 / MINOR-5 (SI 7462756771, Architect 7484342949): the ordinary match fits the screen.
// Real headless Chrome over CDP; read-only for the repository; not in CI (long browser run). Additive to
// scripts/check-ui-a-visual.cjs and the P1 matrix (both unchanged in their oracles).
//
// MATCH (A-FIT): every ordered triple of distinct locations (504) at 320×568, RU and EN, safe area 0 and top 20 px —
// or a sample of the triples on the other sizes (--sizes) — × statuses (none / own blocked / opponent blocked / rule
// off / all three mixed) × board density (4+4 in every lane = stress, reachable 3+3 in one lane, empty, player 4/0,
// opponent 0/4, asymmetric) × hand 0/7 × description (hint / the longest card text) × journal (empty / the two longest
// entries). Each state is measured as rendered, not assumed:
//   document: no vertical or horizontal scroll extent, and a real scroll attempt does not move it;
//   safe viewport: bar, opponent, board, description, journal, buttons, hand, deck inside the safe-area bounds;
//   text: every functional text ≥ 13 px and every text line inside its clipping ancestors and the safe viewport
//     (hand names: inside their card, never under a badge; the hand scrolls sideways and its last card is reachable);
//   targets: bar buttons, End turn, status controls, hand cards ≥ 44×44, and the element hit at their centre is them;
//   statuses: the lane's own mark (⛔▾ own, ⛔▴ opponent, ⏸ rule off) and a control whose accessible name is the
//     location name and the full historical status text (texts verified against base 7934730 / UI_HIST en.js by
//     scripts/ui-status-markup.cjs, not taken from the code under test); no mark without a status;
//   journal: when it has text its last line is in view, it scrolls (overflow) and its first line is reachable;
//   description: when it scrolls — ≥ 2 visible lines, overflow scrolling, the CSS edge affordance, last line reachable.
// INSPECT: on every size real touches (centre and 4 px inside each edge) on each status control with a playable card selected: the description shows
//   the location and its full status; board, hands, decks, selection, energy and the random stream are unchanged.
// CHOICE (MINOR-5): list choices of 1–7 options with the longest descriptions, optional and mandatory, RU/EN, every
//   size: every option wholly visible when scrolled to (none taller than the list), all text ≥ 13 px and unclipped,
//   option hit at its centre, the refusal present only when optional and on screen, «View game board» ≥ 44×44, a
//   scrolling list has overflow and its CSS affordance, no document scroll, the choice stays pending while measured.
// Exit: 0 PASS; 1 a check fails or the run is incomplete; 2 NOT RUN (no browser / missing source); 3 diagnostic
// subset passed (--quick, --only). Options: --root=<dir> --sizes [--lang=ru|en] --quick (a sample of the triples, DIAGNOSTIC)
// --only=<lang>:<w>x<h>[:<t,r,b,l>] --inject-css=<css> --controls [--only-controls=<name part|…>, DIAGNOSTIC, exit 3]
// (each control in its own run, must FAIL for its stated reason; positive run first) --parts=<n> (split the 504-triple run, default 9).
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),{spawn,execFileSync}=require('child_process');
const M=require('./ui-status-markup.cjs');
const REPO=path.join(__dirname,'..');
const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;},flag=k=>args.includes('--'+k);
const CHROME=process.env.CHROME_BIN||['/usr/bin/google-chrome','/usr/bin/google-chrome-stable'].find(f=>fs.existsSync(f));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SIZES_PORTRAIT=[[390,844],[375,667],[360,740],[430,932],[768,1024],[1440,900]],SIZES_LAND=[[844,390],[667,375],[568,320],[740,360],[932,430],[1024,768]];
const INSETS_P=[[0,0,0,0],[20,0,0,0],[47,0,34,0]],INSETS_L=[[0,0,0,0],[0,47,21,47],[0,0,21,47]];

const FIT=String.raw`(async(P)=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);
 const sa=(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);right:env(safe-area-inset-right);visibility:hidden';document.body.appendChild(d);const r=d.getBoundingClientRect();d.remove();return {top:r.top,bottom:innerHeight-r.bottom,left:r.left,right:innerWidth-r.right};})();
 const ids=LOCS.map(L=>L.id);const triples=[];for(const a of ids)for(const b of ids)for(const c of ids)if(a!==b&&b!==c&&a!==c)triples.push([a,b,c]);
 const deckP=[...G.deck.p,...G.hand.p],deckE=[...G.deck.e,...G.hand.e];
 const vis=e=>{for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.display==='none'||s.visibility==='hidden')return false;}const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
 const textRects=e=>{const out=[];const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())if(q.width>0.5)out.push(q);}return out;};
 const clipOf=e=>{let c={top:-1e9,bottom:1e9,left:-1e9,right:1e9};for(let a=e.parentElement;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.overflowX!=='visible'||s.overflowY!=='visible'){const r=a.getBoundingClientRect();c={top:Math.max(c.top,r.top),bottom:Math.min(c.bottom,r.bottom),left:Math.max(c.left,r.left),right:Math.min(c.right,r.right)};}}return c;};
 const nm=e=>e.id||String(e.className).split(' ')[0];
 const SIDE=l=>G.blockedUntil.p[l]===G.turn?['⛔▾','lane.blocked.p']:G.blockedUntil.e[l]===G.turn?['⛔▴','lane.blocked.e']:locationRuleDisabled(l)?['⏸','lane.suppressed']:null;
 // the topmost element above e at (x,y) that paints there (background, image, border box of a replaced element or its
 // own text at that point); transparent layout boxes above e do not hide its text. undefined = e is visible there.
 const alpha=c=>{const m=/rgba?\(([^)]*)\)/.exec(c);if(!m)return c==='transparent'?0:1;const p=m[1].split(/[ ,\/]+/).filter(Boolean);return p.length>3?parseFloat(p[3]):1;};
 const paintsAt=(el,x,y)=>{const s=getComputedStyle(el);if(+s.opacity===0)return false;if(/^(IMG|SVG|CANVAS|VIDEO|svg)$/.test(el.tagName))return true;
  if(alpha(s.backgroundColor)>0.05||(s.backgroundImage&&s.backgroundImage!=='none'))return true;
  for(const n of el.childNodes)if(n.nodeType===3&&n.textContent.trim()){const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())if(x>=q.left&&x<=q.right&&y>=q.top&&y<=q.bottom)return true;}
  return false;};
 const painterAbove=(e,x,y)=>{for(const t of document.elementsFromPoint(x,y)){if(t===e||e.contains(t))return undefined;if(t.contains(e))continue;if(paintsAt(t,x,y))return t;}return null;};
 // D (Architect 7501261854): on landscape <= 375 px the board may scroll on its own. An element inside a scrolling
 // board is judged where the player brings it: the board is scrolled to centre it (centred so that the edge affordance
 // of a side with more content does not lie over it), checked, and put back.
 const BD=document.getElementById('board');const bdScroll=()=>!!BD&&BD.scrollHeight>BD.clientHeight+1;
 const inView=(e,f)=>{if(!bdScroll()||!BD.contains(e))return f();const s0=BD.scrollTop,r=e.getBoundingClientRect(),br=BD.getBoundingClientRect();BD.scrollTop=s0+((r.top+r.bottom)/2-(br.top+br.bottom)/2);try{return f();}finally{BD.scrollTop=s0;}};
 const check=()=>{const bad=[];const vb={top:sa.top-0.5,bottom:innerHeight-sa.bottom+0.5,left:sa.left-0.5,right:innerWidth-sa.right+0.5};
  const de=document.scrollingElement;const doc=Math.max(de.scrollHeight-innerHeight,de.scrollWidth-innerWidth);if(doc>0)bad.push('document scroll extent '+doc);
  scrollTo(9999,9999);if(scrollY>0||scrollX>0)bad.push('document scrolled to '+scrollX+','+scrollY);scrollTo(0,0);
  if(bdScroll()){const land=innerWidth>innerHeight;const bcs=getComputedStyle(BD);
   if(!land||innerHeight>375)bad.push('board scrolls outside landscape <= 375 px');
   if(!/auto|scroll/.test(bcs.overflowY))bad.push('board content overflows without a board scroll');
   // the affordance itself is judged by its rendered pixels in AFFORD (mechanism-independent), not per state here
   const fixed=['.bar','#hand','#bottom','#info','#playerDeck','#opponentReserve'].map(q=>document.querySelector(q)).filter(Boolean),pos=()=>fixed.map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round).join(',')}).join(';');
   const p0=pos(),s0=BD.scrollTop;BD.scrollTop=1e6;if(BD.scrollTop<1)bad.push('board does not move when it must scroll');const p1=pos();BD.scrollTop=s0;if(p0!==p1)bad.push('a fixed control moved with the board scroll');
   if(document.scrollingElement.scrollTop||scrollY)bad.push('board scroll moved the document');
   for(const l of BD.querySelectorAll('.lane')){if(l.scrollHeight>l.clientHeight+1)bad.push('lane content overflows its lane');}}
  for(const e of document.querySelectorAll('.bar button,#turn,#eWho,#opponentReserve>*,#board,#info,#bottom>*,#hand,#playerDeck,#log')){if(!vis(e))continue;const r=e.getBoundingClientRect();const o=Math.max(r.bottom-vb.bottom,vb.top-r.top,r.right-vb.right,vb.left-r.left);if(o>0)bad.push(nm(e)+' outside the safe viewport by '+o.toFixed(1));}
  for(const e of document.querySelectorAll('.loc .ln,.loc .lt,.loc .sc,#hand .hc .nm,#hand>div,#eWho b,.bar button,#turn,#energy,#end,.mc .pw,.mc .cost,#opponentReserve,#info,#log')){if(!vis(e)||e.matches('#hand>div.hc'))continue;inView(e,()=>{
   const fs=parseFloat(getComputedStyle(e).fontSize);if(fs<12.95&&!e.matches('.mc .pw,.mc .cost'))bad.push('text '+fs+' px in '+nm(e));
   if(e.id==='info'||e.id==='log')return;let c=clipOf(e);if(e.closest('#hand')){const h=e.closest('.hc')||e;const hr=h.getBoundingClientRect();c={top:Math.max(c.top,hr.top),bottom:Math.min(c.bottom,hr.bottom),left:hr.left,right:hr.right};}
   const inH=!!e.closest('#hand');for(const q of textRects(e)){if(q.top<c.top-1||q.bottom>c.bottom+1||q.left<c.left-1||q.right>c.right+1){bad.push('clipped text in '+nm(e));break;}if(q.bottom>vb.bottom||q.top<vb.top||(!inH&&(q.left<vb.left||q.right>vb.right))){bad.push('text outside the safe viewport in '+nm(e));break;}}});}
  // cycle 5 (Architect 7490353546, C/D): text must not be painted over by another element (e.g. a card overflowing its slot
  // row onto the location name). Three points on every visible text line (inside its clip and the viewport) must hit the
  // element itself.
  for(const e of document.querySelectorAll('.loc .ln,.loc .lt,.loc .sc,.loc .st-mark,#hand .hc .nm,#hand>div,#eWho b,.bar button,#turn,#energy,#end,#pWho,.mc .pw,.mc .cost,#info,#log,#playerDeck,#opponentReserve>*')){if(!vis(e)||e.matches('#hand>div.hc'))continue;inView(e,()=>{
   let c=clipOf(e);if(e.id==='info'||e.id==='log'){const r=e.getBoundingClientRect();c={top:Math.max(c.top,r.top),bottom:Math.min(c.bottom,r.bottom),left:Math.max(c.left,r.left),right:Math.min(c.right,r.right)};}
   const tr=textRects(e);const box=e.getBoundingClientRect();const rects=tr.length?tr:(e.matches('#playerDeck,#opponentReserve>*')?[box]:[]);let hitBad=null;
   for(const q of rects){const y=(q.top+q.bottom)/2;if(y<Math.max(c.top,vb.top)+1||y>Math.min(c.bottom,vb.bottom)-1)continue;
    for(const x of [q.left+Math.min(3,q.width/4),(q.left+q.right)/2,q.right-Math.min(3,q.width/4)]){if(x<Math.max(c.left,0)+0.5||x>Math.min(c.right,innerWidth)-0.5)continue;const t=painterAbove(e,x,y);if(t!==undefined){hitBad=t;break;}}
    if(hitBad!==null)break;}
   if(hitBad!==null)bad.push('text in '+nm(e)+' covered by '+(hitBad?nm(hitBad):'nothing'));});}
  for(const h of document.querySelectorAll('#hand .hc')){const n=h.querySelector('.nm');if(!n)continue;const hr=h.getBoundingClientRect();const bs=[...h.querySelectorAll('.cost,.pw')].map(b=>b.getBoundingClientRect());
   for(const q of textRects(n)){if(q.top<hr.top-0.5||q.bottom>hr.bottom+0.5){bad.push('hand name outside its card');break;}if(bs.some(b=>q.left<b.right&&q.right>b.left&&q.top<b.bottom&&q.bottom>b.top)){bad.push('hand name under a badge');break;}}}
  {const hd=document.getElementById('hand');if(vis(hd)){const hr=hd.getBoundingClientRect();for(const h of hd.querySelectorAll('.hc')){const r=h.getBoundingClientRect();if(r.height<43.5||r.width<43.5)bad.push('hand card '+Math.round(r.width)+'×'+Math.round(r.height));}
   if(hd.scrollWidth>hd.clientWidth+1){if(!/auto|scroll/.test(getComputedStyle(hd).overflowX))bad.push('hand cannot be scrolled');else{const s0=hd.scrollLeft;hd.scrollLeft=1e6;const cs=hd.querySelectorAll('.hc'),lc=cs[cs.length-1];if(lc){const r=lc.getBoundingClientRect(),h2=hd.getBoundingClientRect();if(r.right>Math.min(h2.right,vb.right)+1||r.left<h2.left-1)bad.push('last hand card not reachable');}hd.scrollLeft=s0;}}
   const pd=document.getElementById('playerDeck');if(pd&&vis(pd)){const dr=pd.getBoundingClientRect();if(dr.left<hr.right-0.5&&dr.top<hr.bottom&&dr.bottom>hr.top)bad.push('deck overlaps the hand');}}}
  for(const b of document.querySelectorAll('.bar button,#end,.loc .ln.loc-status')){if(!vis(b))continue;inView(b,()=>{const r=b.getBoundingClientRect();if(r.width<43.5||r.height<43.5)bad.push('target '+nm(b)+' '+Math.round(r.width)+'×'+Math.round(r.height));
   const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!hit||!(hit===b||b.contains(hit)))bad.push('target '+nm(b)+' covered by '+(hit?nm(hit):'nothing'));});}
  for(let l=0;l<3;l++){const s=SIDE(l),ln=document.querySelector('.lane[data-l="'+l+'"] .ln.loc-status'),mk=document.querySelector('.lane[data-l="'+l+'"] .st-mark');
   if(s){if(!ln||!vis(ln)||!mk||!vis(mk))bad.push('lane '+l+' status not shown');else{if(mk.textContent.trim()!==s[0])bad.push('lane '+l+' status mark «'+mk.textContent+'» instead of «'+s[0]+'»');if(ln.getAttribute('aria-label')!==locName(loc(l))+'. '+P.texts[s[1]])bad.push('lane '+l+' status control without the full status text');if(ln.textContent.trim()!==locName(loc(l)))bad.push('lane '+l+' status control without the location name');}}
   else if(ln||mk)bad.push('lane '+l+' status shown without a status');}
  let lgFull=null;{const g=document.getElementById('log');if(logLines.length){if(!vis(g))bad.push('journal not shown');else{const gr=g.getBoundingClientRect();const tr=textRects(g);const last=tr.reduce((a,q)=>!a||q.bottom>a.bottom?q:a,null);
   if(!last||last.top<gr.top-1||last.bottom>gr.bottom+1||last.bottom>vb.bottom||last.top<vb.top)bad.push('last journal line not in view');
   if(g.scrollHeight>g.clientHeight+1){if(!/auto|scroll/.test(getComputedStyle(g).overflowY))bad.push('journal cannot be scrolled');else{const s0=g.scrollTop;g.scrollTop=-1e6;g.scrollTop=g.scrollTop<0?g.scrollTop:0;if(g.scrollTop===s0)g.scrollTop=0;const t2=textRects(g),first=t2.reduce((a,q)=>!a||q.top<a.top?q:a,null),r2=g.getBoundingClientRect();if(!first||first.top<r2.top-1)bad.push('first journal line not reachable');g.scrollTop=s0;}}
   {const t=g.textContent,i=t.lastIndexOf(' · ')>=0?t.lastIndexOf(' · ')+3:0,n=g.firstChild;if(n&&n.nodeType===3){const rr=document.createRange();rr.setStart(n,i);rr.setEnd(n,t.length);lgFull=[...rr.getClientRects()].filter(q=>q.width>0.5).every(q=>q.top>=gr.top-1&&q.bottom<=gr.bottom+1);}}}}}
  const inf=document.getElementById('info');let scrolls=false;if(vis(inf)&&inf.scrollHeight>inf.clientHeight+1){scrolls=true;const ics=getComputedStyle(inf);
   if(!/auto|scroll/.test(ics.overflowY))bad.push('description cannot be scrolled');
   if((ics.backgroundImage.match(/linear-gradient/g)||[]).length<4)bad.push('description scrolls without the affordance');
   const lines=Math.floor((inf.clientHeight-parseFloat(ics.paddingTop)-parseFloat(ics.paddingBottom)+0.5)/parseFloat(ics.lineHeight));if(lines<2)bad.push('description shows '+lines+' line(s)');
   inf.scrollTop=inf.scrollHeight;const r=inf.getBoundingClientRect(),tr=textRects(inf),last=tr[tr.length-1];if(!last||last.bottom>r.bottom+1||last.top<r.top-1)bad.push('last line of the description not reachable');inf.scrollTop=0;}
  return {bad,scrolls,lgFull};};
 const longestCard=[...CARDS].sort((a,b)=>cardText(b).length-cardText(a).length)[0];
 const STAT={none:[[0,0,0],[0,0,0],[0,0,0]],own:[[4,4,4],[0,0,0],[0,0,0]],foe:[[0,0,0],[4,4,4],[0,0,0]],off:[[0,0,0],[0,0,0],[4,4,4]],mixed:[[4,0,0],[0,4,0],[0,0,4]]};
 const DENS={'44':[[4,4],[4,4],[4,4]],'33L':[[3,3],[0,0],[0,0]],'00':[[0,0],[0,0],[0,0]],'p4e0':[[4,0],[4,0],[4,0]],'p0e4':[[0,4],[0,4],[0,4]],'asym':[[1,3],[4,2],[0,4]]};
 let n=0,fails=0,scrollN=0,lgPart=0,lgN=0;const ex=[];const shown=new Set();
 for(const t of triples.filter((t,i)=>i%P.mod===P.part))for(const st of Object.keys(STAT))for(const dens of Object.keys(DENS))for(const hand of [0,7])for(const info of ['hint','longest'])for(const lg of ['none','long']){
  G.turn=4;G.phase='plan';G.locs=t.map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];const S=STAT[st];G.blockedUntil={p:S[0].slice(),e:S[1].slice()};G.locDisabledUntil=S[2].slice();
  let u=20000;for(let l=0;l<3;l++)G.board[l]=[];const per=DENS[dens];
  for(let l=0;l<3;l++){for(let i=0;i<per[l][1];i++)G.board[l].push({uid:u++,def:deckE[(l*4+i)%deckE.length].def,owner:'e',revealed:true,lane:l,pending:false,buff:0,paid:0});for(let i=0;i<per[l][0];i++)G.board[l].push({uid:u++,def:deckP[(l*4+i)%deckP.length].def,owner:'p',revealed:true,lane:l,pending:false,buff:0,paid:0});}
  G.hand.p=deckP.slice(0,hand).map((c,i)=>({...c,uid:30000+i}));G.hand.e=deckE.slice(0,7).map((c,i)=>({...c,uid:31000+i}));G.sel=null;
  G.info=info==='longest'?cardInfo({def:longestCard,revealed:true}):null;logLines.length=0;if(lg==='long'){say(P.log[0]);say(P.log[1]);}
  render();n++;const m=check();if(m.scrolls)scrollN++;if(m.lgFull!==null){lgN++;if(!m.lgFull)lgPart++;}
  if(m.bad.length){fails++;const k=st+'/'+dens+'/h'+hand+'/'+info+'/'+lg+' '+t.join(',');for(const b of m.bad){const key=b.replace(/[0-9.]+/g,'#');if(!shown.has(key)&&ex.length<16){shown.add(key);ex.push(k+': '+b);}}}}
 return {sa,vw:[innerWidth,innerHeight],n,fails,scrollN,journal:{withLog:lgN,latestEntryNotWhollyInView:lgPart},ex};})`;
const CHOICE=String.raw`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='ast';heroPick();startMatch(false);await W(300);
 const sa=(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);right:env(safe-area-inset-right);visibility:hidden';document.body.appendChild(d);const r=d.getBoundingClientRect();d.remove();return {top:r.top,bottom:innerHeight-r.bottom,left:r.left,right:innerWidth-r.right};})();
 const vb={top:sa.top-0.5,bottom:innerHeight-sa.bottom+0.5,left:sa.left-0.5,right:innerWidth-sa.right+0.5};
 const byLen=[...CARDS].sort((a,b)=>cardText(b).length-cardText(a).length);
 const textRects=e=>{const out=[];const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())if(q.width>0.5)out.push(q);}return out;};
 let fails=0;const ex=[],rows=[];
 for(const N of [1,2,3,4,5,6,7])for(const optional of [true,false]){
  if(astroChoice)finishAstroChoice(null);G.info=null;render();await W(20);
  const cards=byLen.slice(0,N).map((d,i)=>({uid:50000+i,def:d,owner:'p',revealed:false}));const tok={};window.__tok=tok;window.__res='pending';
  matchView.chooseCard('list-card','Астромантка: выбери карту',cards,optional).then(v=>{if(window.__tok===tok)window.__res=v?v.uid:null;});await W(120);
  const bad=[];const de=document.scrollingElement;if(de.scrollHeight>innerHeight||de.scrollWidth>innerWidth)bad.push('document scroll');
  const list=document.querySelector('#info .astro-inline-options'),opts=[...document.querySelectorAll('#info .astro-inline-option')];
  if(!list||opts.length!==N)bad.push('options shown '+opts.length+' of '+N);else{
   const lr=list.getBoundingClientRect(),cs=getComputedStyle(list);
   if(lr.top<vb.top||lr.bottom>vb.bottom||lr.left<vb.left||lr.right>vb.right)bad.push('list outside the safe viewport');
   const scrolls=list.scrollHeight>list.clientHeight+1;
   if(scrolls&&!/auto|scroll/.test(cs.overflowY))bad.push('list cannot scroll — last option unreachable');
   if(scrolls&&(cs.backgroundImage.match(/gradient/g)||[]).length<4)bad.push('scrolling list without the affordance');
   for(const [i,o] of opts.entries()){const r=o.getBoundingClientRect();const tall=r.height>list.clientHeight+0.5;
    for(const e of o.querySelectorAll('b,span,small')){if(parseFloat(getComputedStyle(e).fontSize)<12.95){bad.push('option text below 13 px');break;}}
    o.scrollIntoView({block:'nearest'});await W(15);let r2=o.getBoundingClientRect(),l2=list.getBoundingClientRect();
    if(!tall){if(r2.top<l2.top-0.5||r2.bottom>l2.bottom+0.5)bad.push('option '+(i+1)+' not wholly visible');
     for(const q of textRects(o))if(q.top<l2.top-0.5||q.bottom>l2.bottom+0.5||q.right>l2.right+0.5||q.left<l2.left-0.5||q.right>r2.right+0.5){bad.push('option '+(i+1)+' text clipped');break;}}
    else{// Architect 7501261854: an option taller than the list is not a failure by itself when every one of its lines can
     // be brought wholly into the list by scrolling the list (first to last line, nothing cut sideways)
     const n=textRects(o).length;for(let k=0;k<n;k++){const q0=textRects(o)[k];list.scrollTop+=q0.top-list.getBoundingClientRect().top-2;await W(5);const q=textRects(o)[k];l2=list.getBoundingClientRect();r2=o.getBoundingClientRect();
      if(q.height>list.clientHeight||q.top<l2.top-0.5||q.bottom>l2.bottom+0.5||q.right>l2.right+0.5||q.left<l2.left-0.5||q.right>r2.right+0.5){bad.push('option '+(i+1)+' line '+(k+1)+' of '+n+' not reachable whole');break;}}
     o.scrollIntoView({block:'nearest'});await W(15);r2=o.getBoundingClientRect();l2=list.getBoundingClientRect();}
    const hit=document.elementFromPoint(r2.left+r2.width/2,(Math.max(r2.top,l2.top)+Math.min(r2.bottom,l2.bottom))/2);if(!hit||!o.contains(hit))bad.push('option '+(i+1)+' covered');
    if(r2.height<43.5||r2.width<43.5)bad.push('option '+(i+1)+' smaller than 44 px');}
   list.scrollTop=0;}
  const skip=document.querySelector('#info .astro-skip');
  if(optional){if(!skip||!skip.getClientRects().length)bad.push('refusal missing');else{const r=skip.getBoundingClientRect();if(r.top<vb.top||r.bottom>vb.bottom||r.left<vb.left||r.right>vb.right||r.height<43.5||r.width<43.5)bad.push('refusal '+Math.round(r.width)+'×'+Math.round(r.height)+' at '+Math.round(r.top)+'..'+Math.round(r.bottom));const h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!h||!skip.contains(h))bad.push('refusal covered');}}
  else if(skip)bad.push('refusal shown for a mandatory choice');
  for(const b of [document.querySelector('#viewBoardBtn'),skip]){if(!b||!b.getClientRects().length)continue;const r=b.getBoundingClientRect();if(r.width<43.5||r.height<43.5)bad.push((b.id||b.className)+' '+Math.round(r.width)+'×'+Math.round(r.height));for(const q of textRects(b))if(q.top<r.top-0.5||q.bottom>r.bottom+0.5||q.left<r.left-0.5||q.right>r.right+0.5){bad.push('text clipped in '+(b.id||b.className));break;}if(parseFloat(getComputedStyle(b).fontSize)<12.95)bad.push('text below 13 px in '+(b.id||b.className));}
  if(window.__res!=='pending'||!astroChoice)bad.push('choice resolved while measuring');
  rows.push(N+(optional?'o':'m')+' list '+(list?list.clientHeight:0)+'/'+(list?list.scrollHeight:0)+' max option '+Math.round(Math.max(0,...opts.map(o=>o.getBoundingClientRect().height))));
  if(bad.length){fails++;if(ex.length<10)ex.push(N+(optional?' optional':' mandatory')+': '+bad.slice(0,3).join('; '));}}
 if(astroChoice)finishAstroChoice(null);
 return {fails,ex,rows};})()`;
// INSPECT: a real touch on each status control with a playable card selected
const INSPECT_SETUP=String.raw`(async()=>{try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await new Promise(r=>setTimeout(r,300));
 G.turn=4;G.phase='plan';G.locs=['treasury','arena','observatory'].map(id=>LOCS.find(l=>l.id===id));G.locRev=[true,true,true];
 for(let l=0;l<3;l++)for(let k=0;k<3;k++)for(const s of ['p','e']){const c=G.deck[s].shift();if(c){c.lane=l;c.revealed=true;c.pending=false;G.board[l].push(c);}}
 G.blockedUntil={p:[4,0,0],e:[0,4,0]};G.locDisabledUntil=[0,0,4];G.spent={p:0,e:0};G.sel=G.hand.p[0].uid;G.info=null;render();return true;})()`;
// FULLSNAP (Architect 7512838012): the whole game object (G without the description G.info, which inspection is meant to
// change), the journal lines, an open choice (kind, title, optional, number of options) and its promise result, local
// storage, the random stream and the UID counter.
const FULLSNAP=String.raw`(()=>{const seen=new WeakSet();const rep=(k,v)=>{if(k==='info')return undefined;if(v&&typeof v==='object'){if(seen.has(v))return '[ref]';seen.add(v);}return v;};
 const ls={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);ls[k]=localStorage.getItem(k);}}catch{}
 const ac=(typeof astroChoice!=='undefined'&&astroChoice)?{k:astroChoice.kind,t:astroChoice.title,o:!!astroChoice.optional,ids:(astroChoice.cards||astroChoice.lanes||[]).map(c=>c&&c.uid!==undefined?c.uid:c),n:document.querySelectorAll('#info .astro-inline-option,#info [data-choice]').length}:null;
 return JSON.stringify({G:JSON.stringify(G,rep),log:logLines,ac,res:window.__res===undefined?null:window.__res,ls,rng:window.__RNG,uid:typeof UID!=='undefined'?UID:null});})()`;
const SNAP=`JSON.stringify({b:G.board.map(l=>l.map(c=>[c.uid,c.owner,c.pending,c.buff])),h:G.hand.p.map(c=>c.uid),he:G.hand.e.map(c=>c.uid),d:[G.deck.p.map(c=>c.uid),G.deck.e.map(c=>c.uid)],s:G.sel,sp:G.spent,uid:UID,rng:window.__RNG})`;

function cdp(wr,rd){let id=0,buf='';const pend=new Map();rd.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}}});
 return (method,params={},s)=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});wr.write(JSON.stringify({id:i,method,params,...(s?{sessionId:s}:{})})+'\0');});}
function serve(root){const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json','.ttf':'font/ttf','.txt':'text/plain'};
 const s=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);});
 return new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s)));}
async function browser(){const ud=fs.mkdtempSync(path.join(os.tmpdir(),'uia-fit-'));
 const ch=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',`--user-data-dir=${ud}`,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 return {send:cdp(ch.stdio[3],ch.stdio[4]),async close(){const e=new Promise(r=>ch.once('exit',r));ch.kill('SIGKILL');await Promise.race([e,sleep(3000)]);try{fs.rmSync(ud,{recursive:true,force:true,maxRetries:5,retryDelay:200});}catch{}}};}
async function page(B,port,lang,[w,h],sa,css){const send=B.send;const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId:s}=await send('Target.attachToTarget',{targetId,flatten:true});
 await send('Page.enable',{},s);await send('Runtime.enable',{},s);
 await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:w<900||h<500},s);
 await send('Emulation.setSafeAreaInsetsOverride',{insets:{top:sa[0],right:sa[1],bottom:sa[2],left:sa[3]}},s).catch(()=>{});
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5},s);
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{let x=20261204,d=0;Math.random=()=>{d++;return (x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296;};Object.defineProperty(window,'__RNG',{get:()=>({x,d}),configurable:true});try{localStorage.setItem('gifted-lang',${JSON.stringify(lang)});}catch{}})();`},s);
 const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 await send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html`},s);
 for(let i=0;i<100&&!(await ev("typeof newGame==='function'&&!!document.getElementById('splashPlay')").catch(()=>false));i++)await sleep(100);
 await ev("document.fonts.ready.then(()=>1)");
 if(css)await ev(`(()=>{const st=document.createElement('style');st.textContent=${JSON.stringify(css)};document.head.appendChild(st);return 1;})()`);
 const tap=async(x,y)=>{await send('Page.bringToFront',{},s);await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1,radiusX:2,radiusY:2}]},s);await sleep(40);await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]},s);await sleep(200);};
 const swipe=async(x,y0,y1,steps=6,x1=x)=>{await send('Page.bringToFront',{},s);await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:y0,id:1,radiusX:2,radiusY:2}]},s);
  for(let i=1;i<=steps;i++){await sleep(16);await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(x1-x)*i/steps,y:y0+(y1-y0)*i/steps,id:1,radiusX:2,radiusY:2}]},s);}
  await sleep(200);await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]},s);await sleep(250);};
 const raw=(m,p)=>send(m,p||{},s);
 const key=async k=>{await send('Page.bringToFront',{},s);for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:k,windowsVirtualKeyCode:k==='Enter'?13:0,text:type==='keyDown'&&k==='Enter'?'\r':undefined},s);await sleep(150);};
 const touch=async(type,x,y)=>{await send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:1,radiusX:2,radiusY:2}]},s);};
 const rotate=async(w2,h2)=>{await send('Emulation.setDeviceMetricsOverride',{width:w2,height:h2,deviceScaleFactor:2,mobile:true},s);await sleep(300);};
 const shot=async clip=>{await send('Page.bringToFront',{},s);const r=await send('Page.captureScreenshot',{format:'png',clip:{...clip,scale:1}},s);return decodePng(Buffer.from(r.data,'base64'));};
 return {ev,tap,swipe,key,touch,rotate,raw,shot,size:[w,h],close:()=>send('Target.closeTarget',{targetId})};}
const LOGS={ru:['⛓ Первая карта соперника на следующем ходу стоит на +1 энергию','⏸ Правило локации «Сокровищница» отключено на следующем ходу'],
 en:['⛓ The opponent’s first card next turn costs +1 energy','⏸ The rule of «Treasury» is disabled next turn']};
async function inspectRun(P,lang){const rows=[];
 await P.ev(INSPECT_SETUP);
 for(const l of [0,1,2]){const r=await P.ev(`(()=>{const b=document.querySelector('#board button.loc-status[data-l="${l}"]');if(!b)return null;b.scrollIntoView({block:'nearest'});const q=b.getBoundingClientRect();return {pts:[[q.left+q.width/2,q.top+q.height/2,'centre'],[q.left+4,q.top+q.height/2,'left edge'],[q.right-4,q.top+q.height/2,'right edge'],[q.left+q.width/2,q.top+4,'top edge'],[q.left+q.width/2,q.bottom-4,'bottom edge']],name:b.textContent.trim()};})()`);
  if(!r){rows.push(`lane ${l}: no status control`);continue;}
  const key=['lane.blocked.p','lane.blocked.e','lane.suppressed'][l];const want=M.TEXTS[lang][key];
  for(const [x,y,where] of r.pts){const before=await P.ev(FULLSNAP);await P.tap(x,y);const after=await P.ev(FULLSNAP),info=await P.ev('G.info||""');
   if(before!==after)rows.push(`lane ${l}: a tap on the status (${where}) changed the game (accidental play)`);
   if(!info.includes(want)||!info.includes(r.name))rows.push(`lane ${l}: inspection (${where}) without «${r.name}» and «${want}»`);
   await P.ev('G.info=null;render();1');}}
 return rows;}
// JOURNAL (Architect 7490353546, E): the latest visual line at rest; by real touch swipes on the journal alone every
// character of the two longest existing entries (blocked / suppressed with the longest location name) is shown in the
// journal's visible box (the middle 60 % of a glyph's line box inside the journal's border box; a slow drag starts on the journal and travels the touch slop + 60 % of its height, then holds before lifting — no fling), the latest line comes back, a new entry is shown at its latest line; never a document scroll,
// a game change or a description change; the scrolling journal carries its CSS edge affordance.
const JSETUP=String.raw`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);
 G.turn=4;G.phase='plan';G.locs=['forge','waste','library'].map(id=>LOCS.find(x=>x.id===id));G.locRev=[true,true,true];
 const deckP=[...G.deck.p,...G.hand.p],deckE=[...G.deck.e,...G.hand.e];let u=20000;for(let l=0;l<3;l++){G.board[l]=[];for(let i=0;i<4;i++){G.board[l].push({uid:u++,def:deckE[(l*4+i)%deckE.length].def,owner:'e',revealed:true,lane:l,pending:false,buff:0,paid:0});G.board[l].push({uid:u++,def:deckP[(l*4+i)%deckP.length].def,owner:'p',revealed:true,lane:l,pending:false,buff:0,paid:0});}}
 G.hand.p=deckP.slice(0,7).map((c,i)=>({...c,uid:30000+i}));G.sel=null;G.info=null;
 const L=[...LOCS].sort((a,b)=>locName(b).length-locName(a).length)[0];logLines.length=0;
 say(tx('log.blocked','⛔ Соперник не сможет играть в '+L.name+' на следующем ходу',{loc:locName(L)}));
 say(tx('log.suppressed','⏸ Правило локации «'+L.name+'» отключено на следующем ходу',{loc:locName(L)}));render();await W(200);
 window.__seen=new Set();return 1;})()`;
const JSEEN=String.raw`(()=>{const g=document.getElementById('log');const n=[...g.childNodes].find(x=>x.nodeType===3);if(!n)return {err:'no text node'};
 const gr=g.getBoundingClientRect(),cs=getComputedStyle(g),top=gr.top+parseFloat(cs.borderTopWidth),bot=gr.bottom-parseFloat(cs.borderBottomWidth);
 const t=n.textContent,r=document.createRange();let total=0,i=0;for(const ch of t){const len=ch.length;if(ch.trim()){total++;r.setStart(n,i);r.setEnd(n,i+len);const q=r.getBoundingClientRect();
  const mid=(q.top+q.bottom)/2,hb=(q.bottom-q.top)*0.3;if(q.height>0&&mid-hb>=top-0.5&&mid+hb<=bot+0.5&&q.left>=gr.left-0.5&&q.right<=gr.right+0.5&&mid+hb<=innerHeight&&mid-hb>=0)window.__seen.add(i);}i+=len;}
 const lastI=(()=>{let k=0,li=-1;for(const ch of t){if(ch.trim())li=k;k+=ch.length;}return li;})();
 return {st:g.scrollTop,sh:g.scrollHeight,ch:g.clientHeight,doc:Math.max(scrollY,document.scrollingElement.scrollTop),seen:window.__seen.size,total,latest:window.__seenNow=(()=>{r.setStart(n,lastI);r.setEnd(n,lastI+1);const q=r.getBoundingClientRect(),mid=(q.top+q.bottom)/2,hb=(q.bottom-q.top)*0.3;return mid-hb>=top-0.5&&mid+hb<=bot+0.5;})(),
  box:[gr.left,gr.top,gr.width,gr.height],aff:(cs.backgroundImage.match(/linear-gradient/g)||[]).length,ob:cs.overscrollBehaviorY,text:t};})()`;
// START (Architect 7490353546, C): the fresh match of each hero — every starting hand card wholly inside the hand's
// visible box and the safe viewport without scrolling, hit at its centre; the deck counter shown and clear of the hand.
const START=String.raw`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const bad=[];let cards=0;
 const sa=(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);right:env(safe-area-inset-right);visibility:hidden';document.body.appendChild(d);const r=d.getBoundingClientRect();d.remove();return r;})();
 for(const hero of ['eng','ast','kee']){try{closeOv()}catch{};pickedHero=hero;heroPick();startMatch(false);await W(250);
  const hd=document.getElementById('hand'),hr=hd.getBoundingClientRect(),cs=[...hd.querySelectorAll('.hc')];cards+=cs.length;
  for(const [i,c] of cs.entries()){const r=c.getBoundingClientRect();if(r.left<hr.left-0.5||r.right>hr.right+0.5||r.left<sa.left-0.5||r.right>sa.right+0.5||r.bottom>sa.bottom+0.5){bad.push(hero+': starting card '+(i+1)+' not wholly in view');continue;}
   const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!t||!(t===c||c.contains(t)))bad.push(hero+': starting card '+(i+1)+' not hit ('+(t?(t.id||t.className):'nothing')+')');}
  const pd=document.getElementById('playerDeck'),dr=pd.getBoundingClientRect();if(!(dr.width>0&&dr.height>0)||!/\d/.test(pd.textContent))bad.push(hero+': deck counter not shown');
  else if(cs.some(c=>{const r=c.getBoundingClientRect();return dr.left<r.right&&dr.right>r.left&&dr.top<r.bottom&&dr.bottom>r.top;}))bad.push(hero+': deck counter over a hand card');}
 return {bad,cards};})()`;
// GESTURE (D, Architect 7501261854) — only where the board scrolls (landscape <= 375 px with a dense board): real touches
// and Enter on the centre and edges of each status control at the top, middle and bottom board positions, with and
// without a selected card; real scroll drags starting on a card, an empty slot row, a status control and a rule; a
// cancelled gesture; a drag that is interrupted by a rotation and by an opening choice (the choice stays pending with
// its options, view board / return works); fixed controls measured before and after (after a frame); intentional play
// by tap and by drag from the hand, and return of the placed card by drag, still work.
const GSETUP=String.raw`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);
 G.turn=4;G.phase='plan';G.locs=['treasury','arena','observatory'].map(id=>LOCS.find(l=>l.id===id));G.locRev=[true,true,true];
 const deckP=[...G.deck.p,...G.hand.p],deckE=[...G.deck.e,...G.hand.e];let u=20000;
 for(let l=0;l<3;l++){G.board[l]=[];for(let i=0;i<4;i++)G.board[l].push({uid:u++,def:deckE[(l*4+i)%deckE.length].def,owner:'e',revealed:true,lane:l,pending:false,buff:0,paid:0});for(let i=0;i<(l===2?1:4);i++)G.board[l].push({uid:u++,def:deckP[(l*4+i)%deckP.length].def,owner:'p',revealed:true,lane:l,pending:false,buff:0,paid:0});}
 G.hand.p=deckP.filter(c=>c.def.cost<=2).slice(0,4).map((c,i)=>({...c,uid:30000+i,lane:-1,pending:false}));
 G.blockedUntil={p:[4,0,0],e:[0,4,0]};G.locDisabledUntil=[0,0,4];G.spent={p:0,e:0};G.sel=null;G.info=null;logLines.length=0;render();await W(200);
 // the height the lanes need, measured from their parts (independent of how the board treats overflow)
 const b=document.getElementById('board');const need=Math.max(...[...b.querySelectorAll('.lane')].map(l=>{const cs=getComputedStyle(l);return [...l.children].reduce((a,c)=>a+c.getBoundingClientRect().height,0)+parseFloat(cs.rowGap||cs.gap||0)*(l.children.length-1)+parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom)+parseFloat(cs.borderTopWidth)+parseFloat(cs.borderBottomWidth);}));
 return {scrolls:b.scrollHeight>b.clientHeight+1,sh:b.scrollHeight,ch:b.clientHeight,need:Math.round(need),low:innerWidth>innerHeight&&innerHeight<=375};})()`;
const GPOS=`(()=>{const q=s=>{const e=document.querySelector(s);if(!e)return '';const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round).join(',')};return ['.bar','#menuBtn','#end','#hand','#bottom','#info','#playerDeck','#opponentReserve'].map(q).join(';')+'|'+Math.max(scrollY,document.scrollingElement.scrollTop);})()`;
async function gestureRun(P,lang){const bad=[];const W=ms=>sleep(ms);
 // a finger dragging a card: first straight along the card's free axis (up from the hand, down from the board), then to the target
 const drag=async(x0,y0,x1,y1,first)=>{await P.raw('Page.bringToFront');await P.touch('touchStart',x0,y0);await W(30);
  for(let i=1;i<=4;i++){await P.touch('touchMove',x0,y0+first*i/4);await W(16);}const ya=y0+first;
  for(let i=1;i<=10;i++){await P.touch('touchMove',x0+(x1-x0)*i/10,ya+(y1-ya)*i/10);await W(16);}await W(150);await P.touch('touchEnd');await W(250);};
 const g=await P.ev(GSETUP);
 if(!g.scrolls){if(g.need>g.ch+1)return {bad:[`the dense fixture needs ${g.need} px but the ${g.ch}-px board does not scroll`],detail:''};
  return {bad:[],detail:`dense fixture fits: lanes need ${g.need} px of the ${g.ch}-px board — no board scroll, nothing to scroll (GESTURE checks scrolling boards)`,na:true};}
 if(!g.low)bad.push('board scrolls outside landscape <= 375 px');
 const frame=()=>P.ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))');
 const st=()=>P.ev(FULLSNAP),info=()=>P.ev('String(G.info)'),bst=()=>P.ev("document.getElementById('board').scrollTop");
 const setScroll=async v=>{await P.ev(`(()=>{const b=document.getElementById('board');b.scrollTop=${v}==='max'?b.scrollHeight:${v}==='mid'?(b.scrollHeight-b.clientHeight)/2:0;return b.scrollTop;})()`);await frame();};
 const pos0=await P.ev(GPOS);const key=M.TEXTS[lang];
 // 1. status inspection by touch (centre and 4 edges) and by Enter, at three board positions, with and without a selection
 let touches=0,enters=0;const tested=new Set();
 for(const where of ['top','mid','max'])for(const sel of [false,true]){
  await setScroll(where==='top'?0:`'${where}'`);await P.ev(`G.sel=${sel?'G.hand.p[0].uid':'null'};G.info=null;render();1`);await frame();
  const pts=await P.ev(`(()=>{const b=document.getElementById('board').getBoundingClientRect();return [...document.querySelectorAll('#board button.loc-status')].map(e=>{const q=e.getBoundingClientRect();if(q.top<b.top+13||q.bottom>b.bottom-13)return null;return {l:+e.dataset.l,name:e.textContent.trim(),p:[[q.left+q.width/2,q.top+q.height/2],[q.left+4,q.top+q.height/2],[q.right-4,q.top+q.height/2],[q.left+q.width/2,q.top+4],[q.left+q.width/2,q.bottom-4]]};}).filter(Boolean);})()`);
  for(const s of pts){const want=key[['lane.blocked.p','lane.blocked.e','lane.suppressed'][s.l]];tested.add(s.l);
   for(const [x,y] of s.p){const a=await st();await P.tap(x,y);touches++;const b2=await st(),i2=await info();
    if(a!==b2){bad.push(`${where}/${sel?'selected':'none'}: touch on status ${s.l} changed the game`);break;}if(!i2.includes(want)||!i2.includes(s.name)){bad.push(`${where}: touch on status ${s.l} did not inspect`);break;}await P.ev('G.info=null;render();1');}
   const a=await st();await P.ev(`(()=>{document.querySelector('#board button.loc-status[data-l="${s.l}"]').focus();return 1;})()`);await P.key('Enter');enters++;const b2=await st(),i2=await info();
   if(a!==b2)bad.push(`${where}: Enter on status ${s.l} changed the game`);if(!i2.includes(want))bad.push(`${where}: Enter on status ${s.l} did not inspect`);await P.ev('G.info=null;render();1');}}
 // every status control is tested: one that was never wholly inside the board at top/middle/bottom is scrolled to (centred)
 for(const l of [0,1,2])if(!tested.has(l)){await P.ev(`(()=>{const b=document.getElementById('board'),e=document.querySelector('#board button.loc-status[data-l="${l}"]');if(!e)return 0;const q=e.getBoundingClientRect(),r=b.getBoundingClientRect();b.scrollTop+=(q.top+q.bottom)/2-(r.top+r.bottom)/2;return 1;})()`);await frame();
  const q=await P.ev(`(()=>{const e=document.querySelector('#board button.loc-status[data-l="${l}"]');if(!e)return null;const q=e.getBoundingClientRect();return {name:e.textContent.trim(),p:[[q.left+q.width/2,q.top+q.height/2],[q.left+4,q.top+q.height/2],[q.right-4,q.top+q.height/2],[q.left+q.width/2,q.top+4],[q.left+q.width/2,q.bottom-4]]};})()`);
  if(!q){bad.push('status '+l+' not rendered');continue;}const want=key[['lane.blocked.p','lane.blocked.e','lane.suppressed'][l]];tested.add(l);
  for(const [x,y] of q.p){const a=await st();await P.tap(x,y);touches++;if(a!==await st()){bad.push(`touch on status ${l} (scrolled to) changed the game`);break;}const i2=await info();if(!i2.includes(want)||!i2.includes(q.name)){bad.push(`touch on status ${l} (scrolled to) did not inspect`);break;}await P.ev('G.info=null;render();1');}}
 if(tested.size<3)bad.push('only '+tested.size+'/3 status controls tested');
 // delayed gestures: a long press on a status (no movement) inspects only; a long press on a card that then moves scrolls only
 {await setScroll(0);const q=await P.ev(`(()=>{const e=document.querySelector('#board button.loc-status');e.scrollIntoView({block:'nearest'});const q=e.getBoundingClientRect();return [q.left+q.width/2,q.top+q.height/2,+e.dataset.l];})()`);await frame();
  const a=await st();await P.touch('touchStart',q[0],q[1]);await W(700);await P.touch('touchEnd');await W(300);if(a!==await st())bad.push('a long press on a status changed the game');
  const c=await P.ev(`(()=>{const b=document.getElementById('board').getBoundingClientRect(),e=document.querySelector('.lane[data-l="1"] .mc');const q=e.getBoundingClientRect();return [q.left+q.width/2,Math.min(Math.max(q.top+q.height/2,b.top+16),b.bottom-16)];})()`);
  await setScroll(0);const a2=await st(),s0=await bst();await P.touch('touchStart',c[0],c[1]);await W(700);for(let i=1;i<=10;i++){await P.touch('touchMove',c[0],c[1]-6*i);await W(16);}await W(150);await P.touch('touchEnd');await W(300);
  if(Math.abs(await bst()-s0)<1)bad.push('a delayed drag on a card did not move the board');if(a2!==await st())bad.push('a delayed drag on a card changed the game');}
 // 2. scroll drags starting on a card, an empty slot row, a status control and a rule — the board moves, nothing else
 await P.ev('G.sel=G.hand.p[0].uid;G.info=null;render();1');
 const starts=await P.ev(`(()=>{const b=document.getElementById('board').getBoundingClientRect(),c=e=>{if(!e)return null;const q=e.getBoundingClientRect();return [q.left+q.width/2,Math.min(Math.max(q.top+q.height/2,b.top+16),b.bottom-16)]};
  const empty=(()=>{const s=document.querySelector('.lane[data-l="2"] .slots:last-child');if(!s)return null;const q=s.getBoundingClientRect(),last=[...s.querySelectorAll('.mc')].pop();const x=last?last.getBoundingClientRect().right+12:q.left+12;return x<q.right-4?[x,Math.min(q.top+q.height/2,b.bottom-16)]:null;})();
  return {card:c(document.querySelector('.lane[data-l="0"] .mc')),empty,status:c(document.querySelector('#board button.loc-status')),rule:c(document.querySelector('.lane[data-l="1"] .lt'))};})()`);
 for(const [k,p0] of Object.entries(starts)){if(!p0){bad.push('no start point on '+k);continue;}
  for(const dir of [1,-1]){await setScroll(dir>0?0:"'max'");const a=await st(),i1=await info(),s0=await bst();const dy=dir>0?-60:60;
   await P.swipe(p0[0],p0[1],p0[1]+dy,10);await frame();const s1=await bst(),b2=await st(),i2=await info(),pos=await P.ev(GPOS);
   if(Math.abs(s1-s0)<1)bad.push(`a drag from the ${k} did not move the board`);if(a!==b2)bad.push(`a scroll drag from the ${k} changed the game`);if(i1!==i2)bad.push(`a scroll drag from the ${k} changed the description`);if(pos!==pos0)bad.push(`a fixed control moved with the board (drag from the ${k})`);}}
 // 3. a cancelled gesture
 {const p0=starts.card;await setScroll(0);const a=await st();await P.touch('touchStart',p0[0],p0[1]);await W(30);await P.touch('touchMove',p0[0],p0[1]-30);await W(30);await P.touch('touchCancel');await W(300);if(a!==await st())bad.push('a cancelled gesture changed the game');}
 // 4. a drag interrupted by a rotation, then back
 {const p0=starts.card;const [w,h]=P.size;await setScroll(0);const a=await st();await P.touch('touchStart',p0[0],p0[1]);await W(30);await P.touch('touchMove',p0[0],p0[1]-20);await P.rotate(h,w);await P.touch('touchEnd');await W(200);await P.rotate(w,h);await frame();
  if(a!==await st())bad.push('a drag interrupted by rotation changed the game');if(await P.ev(GPOS)!==pos0)bad.push('fixed controls not back after the rotation');}
 // 5. a choice opening in the middle of a drag stays pending with its options; view board and return
 {const p0=starts.card;await setScroll(0);await P.touch('touchStart',p0[0],p0[1]);await W(30);await P.touch('touchMove',p0[0],p0[1]-20);
  await P.ev(`(()=>{const cards=G.hand.p.slice(0,3);window.__tok={};const t=window.__tok;window.__res='pending';matchView.chooseCard('list-card','Астромантка: выбери карту',cards,true).then(v=>{if(window.__tok===t)window.__res=v?v.uid:null;});return 1;})()`);
  await W(150);await P.ev(`(()=>{window.__ac0=astroChoice;window.__ac0o=JSON.stringify((astroChoice.cards||astroChoice.lanes||[]).map(c=>c&&c.uid!==undefined?c.uid:c));return 1;})()`);
  await P.touch('touchMove',p0[0],p0[1]-60);await P.touch('touchEnd');await W(300);
  // the pending choice is the same object, with the same options in the same order, and its promise is unresolved
  const same=`(astroChoice===window.__ac0&&JSON.stringify((astroChoice.cards||astroChoice.lanes||[]).map(c=>c&&c.uid!==undefined?c.uid:c))===window.__ac0o)`;
  const c1=await P.ev(`JSON.stringify({res:window.__res,open:!!astroChoice,n:document.querySelectorAll('#info .astro-inline-option').length,same:${same}})`);
  if(c1!==JSON.stringify({res:'pending',open:true,n:3,same:true}))bad.push('a choice opened during a drag did not stay pending (same object, options, order): '+c1);
  const vb=await P.ev(`(()=>{const b=document.getElementById('viewBoardBtn');if(!b||!b.getClientRects().length)return null;const q=b.getBoundingClientRect();return [q.left+q.width/2,q.top+q.height/2];})()`);
  if(!vb)bad.push('no «view game board» during the choice');else{await P.tap(vb[0],vb[1]);const back=await P.ev(`(()=>{const b=document.getElementById('backToChoiceBtn');if(!b||!b.getClientRects().length)return null;const q=b.getBoundingClientRect();return [q.left+q.width/2,q.top+q.height/2];})()`);
   if(!back)bad.push('view board did not open');else{const bb=await P.ev("(()=>{const b=document.getElementById('board');return b.scrollHeight>b.clientHeight+1?1:0;})()");await P.tap(back[0],back[1]);}
   const c2=await P.ev(`JSON.stringify({res:window.__res,open:!!astroChoice,n:document.querySelectorAll('#info .astro-inline-option').length,same:${same}})`);if(c2!==c1)bad.push('view board / return changed the choice (object, options, order or promise): '+c2);}
  await P.ev('if(astroChoice)finishAstroChoice(null);G.info=null;render();1');await frame();}
 // 6. intentional play still works: tap a card, then the lane (scrolled into reach); drag a hand card onto a lane; drag the placed card back
 {await setScroll(0);await P.ev(`G.blockedUntil={p:[0,0,0],e:[0,4,0]};G.sel=null;G.info=null;render();1`);await frame();
  const h0=await P.ev(`(()=>{const e=document.querySelector('#hand .hc');const q=e.getBoundingClientRect();return {uid:+e.dataset.uid,x:q.left+q.width/2,y:q.top+q.height/2};})()`);
  await P.tap(h0.x,h0.y);const lane=await P.ev(`(()=>{const b=document.getElementById('board').getBoundingClientRect(),s=document.querySelector('.lane[data-l="2"] .slots:last-child');s.scrollIntoView({block:'nearest'});const q=s.getBoundingClientRect();const last=[...s.querySelectorAll('.mc')].pop();const x=last?last.getBoundingClientRect().right+12:q.left+12;return [x,Math.min(Math.max(q.top+q.height/2,b.top+16),b.bottom-16)];})()`);
  await frame();await P.tap(lane[0],lane[1]);const placed=await P.ev(`G.board[2].some(c=>c.uid===${h0.uid}&&c.pending)`);if(!placed)bad.push('a tap on a legal lane no longer plays the selected card');
  else{const back=await P.ev(`(()=>{const e=document.querySelector('#board .mc[data-uid="${h0.uid}"]');e.scrollIntoView({block:'nearest'});const q=e.getBoundingClientRect(),h=document.getElementById('hand').getBoundingClientRect();return [q.left+q.width/2,q.top+q.height/2,h.top+h.height/2,h.left+Math.min(h.width/2,120)];})()`);
   await frame();await drag(back[0],back[1],back[3],back[2],30);const ret=await P.ev(`G.hand.p.some(c=>c.uid===${h0.uid})`);if(!ret)bad.push('a drag of the placed card to the hand no longer returns it');}
  const h1=await P.ev(`(()=>{const e=document.querySelectorAll('#hand .hc')[1];const q=e.getBoundingClientRect();return {uid:+e.dataset.uid,x:q.left+q.width/2,y:q.top+q.height/2};})()`);
  const tgt=await P.ev(`(()=>{const b=document.getElementById('board').getBoundingClientRect(),s=document.querySelector('.lane[data-l="2"] .slots:last-child');const q=s.getBoundingClientRect(),last=[...s.querySelectorAll('.mc')].pop();const x=last?last.getBoundingClientRect().right+12:q.left+12;return [Math.min(x,q.right-4),Math.min(Math.max(q.top+q.height/2,b.top+16),b.bottom-16)];})()`);
  if(process.env.FIT_TRACE)await P.ev(`window.__pe=[];for(const t of ['pointerdown','pointermove','pointerup','pointercancel'])window.addEventListener(t,e=>window.__pe.push(t[7]+Math.round(e.clientX)+','+Math.round(e.clientY)),true);1`);
  await drag(h1.x,h1.y,tgt[0],tgt[1],-40);if(process.env.FIT_TRACE)console.error('drag',JSON.stringify(h1),JSON.stringify(tgt),await P.ev(`JSON.stringify({pe:window.__pe.slice(0,4).concat(window.__pe.slice(-3)),info:String(G.info),spent:G.spent.p,turn:G.turn})`));const placed2=await P.ev(`G.board.some(l=>l.some(c=>c.uid===${h1.uid}))`);if(!placed2)bad.push('a drag from the hand onto a legal lane no longer plays the card');}
 if(await P.ev('Math.max(scrollY,document.scrollingElement.scrollTop)'))bad.push('the document scrolled');
 return {bad,detail:`board ${g.ch}/${g.sh} px (lanes need ${g.need}): ${touches} status touches + ${enters} Enter on ${tested.size}/3 statuses at top/middle/bottom, with/without selection; long press; 8 scroll drags from card/empty row/status/rule, cancelled, rotated and choice-interrupted gestures; play by tap and drag, return by drag`};}
// PNG (8-bit RGB/RGBA, non-interlaced, as Chrome writes it) → {w,h,px:RGBA Uint8Array}
function decodePng(buf){const zlib=require('zlib');let o=8,w=0,h=0,ct=0;const idat=[];
 while(o<buf.length){const len=buf.readUInt32BE(o),type=buf.toString('ascii',o+4,o+8),data=buf.subarray(o+8,o+8+len);o+=12+len;
  if(type==='IHDR'){w=data.readUInt32BE(0);h=data.readUInt32BE(4);if(data[8]!==8||data[12]!==0)throw Error('PNG: unsupported depth/interlace');ct=data[9];}else if(type==='IDAT')idat.push(data);else if(type==='IEND')break;}
 const bpp=ct===6?4:ct===2?3:0;if(!bpp)throw Error('PNG: colour type '+ct);const raw=zlib.inflateSync(Buffer.concat(idat)),st=w*bpp,out=new Uint8Array(w*h*4),prev=new Uint8Array(st),cur=new Uint8Array(st);
 for(let y=0;y<h;y++){const f=raw[y*(st+1)];for(let i=0;i<st;i++){const x=raw[y*(st+1)+1+i],a=i>=bpp?cur[i-bpp]:0,b=prev[i],c=i>=bpp?prev[i-bpp]:0;let v;
   if(f===0)v=x;else if(f===1)v=x+a;else if(f===2)v=x+b;else if(f===3)v=x+((a+b)>>1);else{const pp=a+b-c,pa=Math.abs(pp-a),pb=Math.abs(pp-b),pc=Math.abs(pp-c);v=x+(pa<=pb&&pa<=pc?a:pb<=pc?b:c);}cur[i]=v&255;}
  for(let x=0;x<w;x++){out[(y*w+x)*4]=cur[x*bpp];out[(y*w+x)*4+1]=cur[x*bpp+1];out[(y*w+x)*4+2]=cur[x*bpp+2];out[(y*w+x)*4+3]=bpp===4?cur[x*bpp+3]:255;}prev.set(cur);}
 return {w,h,px:out};}
// AFFORD (Architect 7512838012): the board's scroll affordance judged by what is painted, independent of how it is made.
// Only the part of the board that no lane covers is looked at (an indicator must not lie over cards, rules or targets);
// a "mark" is a pixel close to the gold of the design (#f2c46e) in the top or the bottom 60 px of the board. Overflowing
// fixture: at the top a mark at the bottom only, in the middle both, at the end the top only, each with contrast >= 3:1
// against the unmarked pixels of the same band; a fitting fixture in the same profile: no scroll and no mark anywhere.
const AFIT=String.raw`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));try{closeOv()}catch{};pickedHero='eng';heroPick();startMatch(false);await W(300);
 G.turn=4;G.phase='plan';G.locs=['waste','tower','library'].map(id=>LOCS.find(l=>l.id===id));G.locRev=[true,true,true];for(let l=0;l<3;l++)G.board[l]=[];G.blockedUntil={p:[0,0,0],e:[0,0,0]};G.locDisabledUntil=[0,0,0];G.sel=null;G.info=null;render();await W(200);
 const b=document.getElementById('board');const need=Math.max(...[...b.querySelectorAll('.lane')].map(l=>{const cs=getComputedStyle(l);return [...l.children].reduce((a,c)=>a+c.getBoundingClientRect().height,0)+parseFloat(cs.rowGap||cs.gap||0)*(l.children.length-1)+parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom)+parseFloat(cs.borderTopWidth)+parseFloat(cs.borderBottomWidth);}));
 return {scrolls:b.scrollHeight>b.clientHeight+1,need:Math.round(need),ch:b.clientHeight};})()`;
const AGEO=`(()=>{const b=document.getElementById('board'),r=b.getBoundingClientRect();return {b:[r.left,r.top,r.width,r.height],lanes:[...b.querySelectorAll('.lane')].map(l=>{const q=l.getBoundingClientRect();return [q.left,q.top,q.right,q.bottom];}),st:b.scrollTop,max:b.scrollHeight-b.clientHeight};})()`;
async function marks(P){const g=await P.ev(AGEO);const [bx,by,bw,bh]=g.b;const img=await P.shot({x:bx,y:by,width:bw,height:bh});const k=img.w/bw;
 const gold=(r,gg,b)=>Math.abs(r-242)<28&&Math.abs(gg-196)<34&&Math.abs(b-110)<45;const lum=(r,gg,b)=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};return 0.2126*f(r)+0.7152*f(gg)+0.0722*f(b);};
 const band=(y0,y1)=>{let n=0,gl=0,ol=0,on=0;for(let y=Math.floor(y0*k);y<Math.min(img.h,Math.ceil(y1*k));y++)for(let x=0;x<img.w;x++){const cx=bx+x/k,cy=by+y/k;if(g.lanes.some(q=>cx>=q[0]-0.5&&cx<=q[2]+0.5&&cy>=q[1]-0.5&&cy<=q[3]+0.5))continue;
   const i=(y*img.w+x)*4,r=img.px[i],gg=img.px[i+1],b=img.px[i+2];if(gold(r,gg,b)){n++;gl+=lum(r,gg,b);}else{on++;ol+=lum(r,gg,b);}}
  const c=n&&on?((gl/n)+0.05)/((ol/on)+0.05):0;return {n,c:Math.round(c*10)/10};};
 return {top:band(0,60),bottom:band(bh-60,bh),st:g.st,max:g.max};}
async function affordRun(P){const bad=[];const frame=()=>P.ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))');const SEEN=100,NONE=20;const rows=[];
 // an overflowing board: the marks at the three positions; a board that fits: no scroll and no mark; a board that needs
 // more room than it has but does not scroll is a failure either way
 // (a middle position is judged when the scroll extent allows a real one: >= 28 px; below that top and end are both edges)
 const positions=async(label)=>{const ext=await P.ev("(()=>{const b=document.getElementById('board');return b.scrollHeight-b.clientHeight;})()");for(const [where,v] of (ext>=28?[['top',0],['middle','mid'],['end','max']]:[['top',0],['end','max']])){await P.ev(`(()=>{const b=document.getElementById('board');b.scrollTop=${v==='mid'?'(b.scrollHeight-b.clientHeight)/2':v==='max'?'b.scrollHeight':0};return 1;})()`);await frame();
  const m=await marks(P);rows.push(`${where}: top ${m.top.n} (${m.top.c}:1) / bottom ${m.bottom.n} (${m.bottom.c}:1)`);
  const wantTop=where!=='top',wantBottom=where!=='end';
  if(wantTop&&(m.top.n<SEEN||m.top.c<3))bad.push(`board scrolls without the affordance: no visible mark at the top (${where})`);
  if(wantBottom&&(m.bottom.n<SEEN||m.bottom.c<3))bad.push(`board scrolls without the affordance: no visible mark at the bottom (${where})`);
  if(!wantTop&&m.top.n>NONE)bad.push(`false indicator at the top (${where}: nothing above)`);
  if(!wantBottom&&m.bottom.n>NONE)bad.push(`false indicator at the bottom (${where}: nothing below)`);}};
 const judge=async(f,label)=>{if(f.scrolls){rows.push(`${label} overflows (${f.need}/${f.ch} px)`);await positions(label);}
  else if(f.need>f.ch+1)bad.push(`${label}: lanes need ${f.need} px of ${f.ch} but the board does not scroll`);
  else{await frame();const m=await marks(P);rows.push(`${label} fits (${f.need}/${f.ch} px): top ${m.top.n} / bottom ${m.bottom.n}`);if(m.top.n>NONE||m.bottom.n>NONE)bad.push(`false indicator on a board that fits (marks ${m.top.n}/${m.bottom.n})`);}};
 await judge(await P.ev(GSETUP),'dense');await judge(await P.ev(AFIT),'light');
 if(!rows.some(r=>r.includes('fits'))&&!rows.some(r=>r.includes('overflows')))bad.push('no fixture measured');
 return {bad,detail:rows.join('; ')};}
async function journalRun(P){const bad=[];await P.ev(JSETUP);const snap0=await P.ev(FULLSNAP),info0=await P.ev('String(G.info)');let snapS=null;
 let m=await P.ev(JSEEN);if(m.err)return [m.err];
 if(!m.latest)bad.push('latest line not in view at rest');
 const scrolls=m.sh>m.ch+1;if(scrolls&&m.aff<4)bad.push('scrolling journal without the affordance');
 const [x,y,w,h]=m.box,cx=x+w/2,D=15+Math.max(8,h*0.6);let prev=null,same=0,sw=0;
 if(scrolls){while(sw<60&&same<2){await P.swipe(cx,y+h/2,y+h/2+D,10);sw++;m=await P.ev(JSEEN);if(process.env.FIT_TRACE)console.error('jswipe',sw,m.st,m.sh,m.ch,m.seen,m.box.map(Math.round).join(','));if(m.doc>0){bad.push('document scrolled by a journal swipe');break;}if(prev!==null&&Math.abs(m.st-prev)<0.5)same++;else same=0;prev=m.st;}
  if(m.seen<m.total)bad.push(`only ${m.seen}/${m.total} characters of the journal shown by swiping`);
  prev=null;same=0;let back=0;while(back<60&&same<2){await P.swipe(cx,y+h/2,y+h/2-D,10);back++;m=await P.ev(JSEEN);if(m.doc>0){bad.push('document scrolled by a journal swipe');break;}if(prev!==null&&Math.abs(m.st-prev)<0.5)same++;else same=0;prev=m.st;}
  if(!m.latest)bad.push('latest line not back in view after swiping back');
  snapS=await P.ev(FULLSNAP);if(snapS!==snap0)bad.push('a journal swipe changed the game');
  // scrolled away from the latest line, a new entry must show its own latest line
  for(let i=0;i<3;i++)await P.swipe(cx,y+h/2,y+h/2+D,10);await P.ev(`say(tx('log.surcharge','⛓ Первая карта соперника на следующем ходу стоит на +1 энергию'));render();1`);m=await P.ev(JSEEN);if(!m.latest)bad.push('a new entry is not shown at its latest line');}
 else if(m.seen<m.total)bad.push(`journal does not scroll and shows ${m.seen}/${m.total} characters`);
 if(m.doc>0)bad.push('document scrolled');
 const info1=await P.ev('String(G.info)');if(snapS===null&&snap0!==await P.ev(FULLSNAP))bad.push('a journal swipe changed the game');if(info0!==info1)bad.push('a journal swipe changed the description');
 return {bad,detail:scrolls?`${sw} swipes to the oldest text, all ${m.total} characters shown, latest line back, new entry shown`:`all ${m.total} characters in view without scrolling`};}
async function runMatrix(root,{sizes,quick,only,css,parts=9}){
 const server=await serve(root),B=await browser();const out=[];let incomplete=0;
 try{const texts=(lang)=>M.TEXTS[lang];
  let plan=[];
  if(only)plan=only.split(';').map(x=>{const [l,wh,sa]=x.split(':');const [w,h]=wh.split('x').map(Number);return {lang:l,wh:[w,h],sa:sa?sa.split(',').map(Number):[0,0,0,0],mod:quick?63:1};});
  else if(sizes){for(const lang of (arg('lang',null)?[arg('lang',null)]:['ru','en'])){for(const wh of SIZES_PORTRAIT)for(const sa of INSETS_P)plan.push({lang,wh,sa,mod:21});for(const wh of SIZES_LAND)for(const sa of INSETS_L)plan.push({lang,wh,sa,mod:21});}}
  else for(const lang of ['ru','en'])for(const sa of [[0,0,0,0],[20,0,0,0]])plan.push({lang,wh:[320,568],sa,mod:quick?63:1});
  for(const it of plan){const tag=`${it.lang} ${it.wh.join('x')} inset ${it.sa.join(',')}`;
   const mod=it.mod===1?parts:it.mod;const pieces=it.mod===1?[...Array(parts).keys()]:[0];let agg={n:0,fails:0,ex:[],scrollN:0,lg:0,lgN:0};
   for(const part of pieces){const P=await page(B,server.address().port,it.lang,it.wh,it.sa,css);
    try{const r=await P.ev(`${FIT}(${JSON.stringify({part,mod,texts:texts(it.lang),log:LOGS[it.lang]})})`);agg.n+=r.n;agg.fails+=r.fails;agg.scrollN+=r.scrollN;agg.lg+=r.journal.latestEntryNotWhollyInView;agg.lgN+=r.journal.withLog;for(const e of r.ex)if(agg.ex.length<8)agg.ex.push(e);}
    catch(e){incomplete++;agg.ex.push('run failed: '+e.message.split('\n')[0]);agg.fails++;}finally{await P.close();}}
   out.push({tag,check:'A-FIT',ok:!agg.fails&&agg.n>0,detail:`${agg.n} states, ${agg.fails} failing; description scrolls in ${agg.scrollN}; journal: whole latest entry in view in ${agg.lgN-agg.lg}/${agg.lgN}`,ex:agg.ex});
   if(it.mod!==1||sizes||only){const P=await page(B,server.address().port,it.lang,it.wh,it.sa,css);
    try{const c=await P.ev(CHOICE);out.push({tag,check:'CHOICE',ok:!c.fails,detail:`${c.fails} failing of 14 (1–7 options, optional/mandatory); ${c.rows[c.rows.length-1]}`,ex:c.ex});
     const ins=await inspectRun(P,it.lang);out.push({tag,check:'INSPECT',ok:!ins.length,detail:ins.length?ins.join('; '):'15 real touches (centre and 4 edges of the 3 status controls): description shows the full status; game unchanged',ex:ins});}
    catch(e){incomplete++;out.push({tag,check:'CHOICE/INSPECT',ok:false,detail:'run failed: '+e.message.split('\n')[0],ex:[]});}finally{await P.close();}}
   {const P=await page(B,server.address().port,it.lang,it.wh,it.sa,css);
    try{const st=await P.ev(START);out.push({tag,check:'START',ok:!st.bad.length,detail:st.bad.length?st.bad.slice(0,3).join('; '):`3 heroes: all ${st.cards} starting cards in view and hit, deck counter clear of the hand`,ex:st.bad});
     if(it.wh[0]>it.wh[1]&&it.wh[1]<=375){const af=await affordRun(P);out.push({tag,check:'AFFORD',ok:!af.bad.length,detail:af.bad.length?af.bad.slice(0,3).join('; '):af.detail,ex:af.bad});}
     const gr=await gestureRun(P,it.lang);out.push({tag,check:'GESTURE',ok:!gr.bad.length,detail:gr.bad.length?gr.bad.slice(0,3).join('; '):gr.detail,ex:gr.bad});
     const j=await journalRun(P);const b=Array.isArray(j)?j:j.bad;out.push({tag,check:'JOURNAL',ok:!b.length,detail:b.length?b.join('; '):j.detail,ex:b});}
    catch(e){incomplete++;out.push({tag,check:'JOURNAL',ok:false,detail:'run failed: '+e.message.split('\n')[0],ex:[]});}finally{await P.close();}}
   if(process.env.FIT_TRACE)console.error(tag,out.slice(-3).map(x=>x.check+':'+(x.ok?'ok':'FAIL')).join(' '));}
 }finally{await B.close();server.close();}
 return {rows:out,incomplete};}
function print(r){for(const x of r.rows){console.log(`  ${x.ok?'PASS':'FAIL'} ${x.check.padEnd(8)} ${x.tag}: ${x.detail}`);if(!x.ok)for(const e of x.ex.slice(0,4))console.log('       '+e);}}
const CONTROLS=[
 // [name, css or {mutate(dir)}, reason, matrix]
 ['masked overflow: the frame clips content that no longer fits','#app{overflow:hidden!important;max-height:100vh}#hand{margin-top:60px!important}','outside the safe viewport'],
 ['long rules pushed down by a taller board','.loc .lt{line-height:1.9!important}','outside the safe viewport'],
 ['status mark hidden','.st-mark{display:none!important}','status not shown'],
 ['status control hidden','.loc .ln.loc-status{visibility:hidden!important}','status not shown'],
 ['clipped hand names','#hand .hc .nm{white-space:nowrap!important;overflow:hidden!important}','clipped text'],
 ['description cannot scroll','body:not(.first-battle) #app>#info{overflow:hidden!important}','description cannot be scrolled'],
 ['description scroll without affordance','body:not(.first-battle) #app>#info{background:#2e2016!important}','without the affordance'],
 ['journal cannot scroll','#app #log{overflow:hidden!important}','journal cannot be scrolled'],
 ['journal shows its start instead of its last line','#app #log{flex-direction:column!important}','last journal line not in view'],
 ['journal text below 13 px','#app #log{font-size:11px!important}','px in log'],
 ['status control below 44 px','.loc .ln.loc-status{min-height:30px!important;height:30px!important}','target'],
 ['last list option unreachable','#info .astro-inline-options{overflow:hidden!important}','unreachable'],
 ['refusal hidden','#info .astro-skip{display:none!important}','refusal missing'],
 ['option text clipped','#info .astro-inline-option small{white-space:nowrap!important}','text clipped'],
 ['scrolling list without affordance','#info .astro-inline-options{background:none!important}','without the affordance'],
 ['wrong status side (mark of the opponent for an own block)',{from:"${blocked?'⛔▾':foeBlocked?'⛔▴':'⏸'}",to:"${blocked?'⛔▴':foeBlocked?'⛔▴':'⏸'}"},'status mark'],
 ['wrong status duration in the accessible name',{from:"tx('lane.blocked.p','⛔ Ты не можешь играть здесь в этом ходу.')",to:"tx('lane.blocked.p','⛔ Ты не можешь играть здесь на следующем ходу.')"},'without the full status text'],
 ['accidental play: the status tap plays the selected card',{from:"const st=e.target.closest('.loc-status');if(st){G.info=locInspect(+st.dataset.l);render();return;}",to:''},'accidental play'],
 ['journal not scrollable by touch','#app #log{touch-action:none!important}','characters of the journal shown by swiping'],
 ['a new entry keeps the scrolled journal position',{from:"if(lg.textContent!==lt){lg.textContent=lt;lg.scrollTop=0;}",to:"if(lg.textContent!==lt){lg.textContent=lt;}"},'new entry is not shown'],
 ['location text painted over by placed cards','.lane>.loc{margin-top:-30px!important}','covered by'],
 ['fourth starting card behind the hand edge (deck row reserved, fa09f980)','@media (orientation:portrait) and (max-width:374px){body:not(.first-battle) #app#app #hand{margin-right:48px}}','starting card 4'],
 ['deck counter over the fourth starting card','@media (orientation:portrait) and (max-width:374px){body:not(.first-battle) #app#app #playerDeck#playerDeck{top:auto;left:auto;right:8px;bottom:14px;z-index:9}}','deck counter over a hand card'],
 // D (Architect 7501261854): the board scroll and gesture safety
 ['status edge under a placed card (cross-hit)','#board .lane>.slots:first-child{margin-bottom:-24px!important;position:relative;z-index:3}','covered'],
 ['a touch that ends a board scroll plays the selected card',{from:"$('board').addEventListener('click',e=>{",to:"$('board').addEventListener('touchend',e=>{const l=e.target.closest('.lane');const c=G.sel!=null&&findCard(G.sel);if(l&&c&&c.lane<0&&canPlay('p',+l.dataset.l)){place('p',c,+l.dataset.l);G.sel=null;render();}});$('board').addEventListener('click',e=>{"},'changed the game'],
 ['board content masked instead of scrolled','body:not(.first-battle) #app>#board{overflow-y:hidden!important}','board content overflows without a board scroll'],
 ['board scroll without its affordance (the marks switched off)','body:not(.first-battle) #app>#board{background-image:none!important}','without the affordance'],
 ['transparent board indicator','body:not(.first-battle) #app>#board{background:linear-gradient(#1d140c,#1d140c) right top/10px 14px no-repeat local,linear-gradient(#1d140c,#1d140c) right bottom/10px 14px no-repeat local,linear-gradient(#f2c46e00,#f2c46e00) right top/10px 14px no-repeat scroll,linear-gradient(#f2c46e00,#f2c46e00) right bottom/10px 14px no-repeat scroll,linear-gradient(#1d140c,#1d140c) right top/10px 100% no-repeat scroll!important}','without the affordance'],
 ['board indicator covered by a lane','body:not(.first-battle) #app>#board>.lane:nth-child(3){margin-right:-10px!important;position:relative;z-index:1}','without the affordance'],
 ['indicator only over the cards (a sticky overlay instead of the free rail)',"body:not(.first-battle) #app>#board{background-image:none!important}body:not(.first-battle) #app>#board::after{content:'';position:sticky;bottom:0;grid-column:1 / -1;grid-row:1;align-self:end;height:12px;background:#f2c46e;z-index:4;pointer-events:none}",'without the affordance'],
 ['false indicator on a board that fits (a permanent gold rail)','body:not(.first-battle) #app>#board{background:linear-gradient(#f2c46e,#f2c46e) right top/10px 100% no-repeat!important}','false indicator'],
 ['a board scroll writes the journal (state outside the old snapshot)',{from:"$('board').addEventListener('click',e=>{",to:"$('board').addEventListener('scroll',()=>{logLines.push('·');});$('board').addEventListener('click',e=>{"},'changed the game'],
 ['board scrolls in portrait','@media (orientation:portrait){body:not(.first-battle) #app>#board{min-height:0!important;grid-template-rows:minmax(max-content,1fr)!important;overflow-y:auto!important}body:not(.first-battle) #app>#board>.lane{min-height:700px!important}}','board scrolls outside landscape'],
 ['board scrolls on a tall landscape','@media (orientation:landscape) and (min-height:376px){body:not(.first-battle) #app>#board{min-height:0!important;grid-template-rows:minmax(max-content,1fr)!important;overflow-y:auto!important}body:not(.first-battle) #app>#board>.lane{min-height:700px!important}}','board scrolls outside landscape'],
 ['a fixed control moves with the board scroll','#app{timeline-scope:--gctl}#app>#board{scroll-timeline:--gctl block}#app #hand{animation:gg-ctl-mv linear both;animation-timeline:--gctl}@keyframes gg-ctl-mv{to{transform:translateY(-20px)}}','fixed control moved'],
 ['an open choice is lost when the board area is touched (view board then has nothing to open)',{from:"$('app').addEventListener('pointerdown',e=>{\n  if(astroChoice)return;",to:"$('app').addEventListener('pointerdown',e=>{\n  if(astroChoice){finishAstroChoice(null);return;}"},'view board did not open'],
 ['board does not move under a finger','#app>#board,#app>#board *{touch-action:none!important}','did not move the board'],
 ['lanes cut instead of scrolled','body:not(.first-battle) #app>#board{grid-template-rows:minmax(0,1fr)!important}body:not(.first-battle) #app>#board>.lane{min-height:0!important;overflow:hidden!important}','clipped text'],
 ['the pending choice is rebuilt (same options) when the board area is touched',{from:"$('app').addEventListener('pointerdown',e=>{\n  if(astroChoice)return;",to:"$('app').addEventListener('pointerdown',e=>{\n  if(astroChoice){astroChoice=Object.assign({},astroChoice);return;}"},'changed the choice (object'],
 ['old HEAD 321481d (MAJOR-4 as found by SI)',{ref:'321481dfc7a581e84720bb90f1bd97e2752c1ac4'},'outside the safe viewport'],
];
async function controls(){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'uia-fit-ctl-'));const rows=[];
 // positive and negatives: portrait 320×568 (top 20), a notch landscape and 568×320 where the board scrolls (D)
 const ONLY='ru:320x568:20,0,0,0;en:844x390:0,47,21,47;ru:568x320:0,0,0,0';
 try{
  const pos=await runMatrix(REPO,{only:ONLY,quick:true});const pf=pos.rows.filter(x=>!x.ok);
  rows.push(['positive: the repository (quick sample 320×568 top 20, 844×390 notch insets, 568×320)',!pf.length&&!pos.incomplete?'PASS':'FAIL',pf.length?pf[0].check+': '+(pf[0].ex[0]||pf[0].detail):`${pos.rows.length} rows pass`]);
  const pick=arg('only-controls',null);
  for(const [name,c,reason] of CONTROLS){if(pick&&!pick.split('|').some(k=>name.includes(k)))continue;let root=REPO,css=null;
   if(typeof c==='string')css=c;
   else{root=path.join(tmp,'c'+rows.length);fs.mkdirSync(root,{recursive:true});
    if(c.ref){execFileSync('bash',['-c',`git -C "${REPO}" archive ${c.ref} | tar -x -C "${root}"`]);}
    else{execFileSync('bash',['-c',`git -C "${REPO}" ls-files -co --exclude-standard | grep -v '^\\.' | tar -C "${REPO}" -cf - -T - | tar -x -C "${root}"`]);
     const f=path.join(root,'game.js'),g=fs.readFileSync(f,'utf8');if(g.split(c.from).length!==2){rows.push([name,'FAIL','anchor not found']);continue;}fs.writeFileSync(f,g.replace(c.from,()=>c.to));}}
   const r=await runMatrix(root,{only:ONLY,quick:true,css});const f=r.rows.filter(x=>!x.ok);
   const hit=f.some(x=>x.ex.some(e=>e.includes(reason))||x.detail.includes(reason));
   rows.push([name,hit?'DETECTED':'FAIL',f.length?(hit?'':'missing reason «'+reason+'» — got: ')+(f[0].ex[0]||f[0].detail).slice(0,160):'passed']);}
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
 console.log('| Control | Result | Reason |\n|---|---|---|');for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${String(r[2]).replace(/\|/g,'\\|')} |`);
 const bad=rows.filter((r,i)=>i===0?r[1]!=='PASS':r[1]!=='DETECTED');
 if(bad.length){console.error(`FAIL: ${bad.length} control(s) not as expected`);process.exit(1);}
 if(arg('only-controls',null)){console.log(`DIAGNOSTIC ONLY: positive and ${rows.length-1} selected negative controls detected for their stated reasons (--only-controls)`);process.exit(3);}
 console.log(`PASS: positive and ${rows.length-1}/${CONTROLS.length} negative controls detected for their stated reasons`);process.exit(0);}
(async()=>{
 if(!CHROME){console.log('NOT RUN: no Chrome (set CHROME_BIN)');process.exit(2);}
 for(const f of ['index.html','game.js','styles.css','locales/en.js'])if(!fs.existsSync(path.join(path.resolve(arg('root',REPO)),f))){console.log('NOT RUN: missing '+f);process.exit(2);}
 if(flag('controls'))return controls();
 const r=await runMatrix(path.resolve(arg('root',REPO)),{sizes:flag('sizes'),quick:flag('quick'),only:arg('only',null),css:arg('inject-css',null),parts:+arg('parts',9)});
 print(r);const bad=r.rows.filter(x=>!x.ok).length;
 if(bad||r.incomplete||!r.rows.length){console.error(`FAIL: ${bad} row(s) failing${r.incomplete?', '+r.incomplete+' incomplete run(s)':''}`);process.exit(1);}
 if(flag('quick')||arg('only',null)){console.log(`DIAGNOSTIC ONLY: ${r.rows.length} rows pass (subset)`);process.exit(3);}
 console.log(`PASS: A-FIT ${flag('sizes')?'all sizes (triple sample)':'504 triples × RU/EN × safe area 0/top 20 at 320×568'} — ${r.rows.length} rows`);process.exit(0);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
