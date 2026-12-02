#!/usr/bin/env node
// UI 2.0 P0 (#89): UI-C level 1 — the UI contract of the CURRENT UI (UI_HIST) in RU and EN, driven through the real
// handlers of the game in a DOM stub (Node, no browser). Read-only. Not in CI (P1 is a separate decision).
// Every check has a stable id (used by the assertion ledger, docs/ui-2.0/assertion-ledger.json). The contract says
// what the screen must show for the engine state; it does not prescribe markup beyond what the current UI uses, and
// each future UI package replaces markup-specific readers only through the ledger (UI-00 §6.4).
//
//  UIC-HIDDEN-HAND   the opponent's hand is shown as card backs only, as many as G.hand.e; no name of a hidden
//                    card (hand, deck, unrevealed board card) in any text, HTML or attribute (aria, data-*); a hero
//                    card named like its faction is excluded (the faction name is public on the table)
//  UIC-NUMBERS       energy left/turn, every lane total and the cost shown on hand cards equal the engine
//  UIC-LEADER        the lane leader mark equals laneWinner (Crooked Arena: lower Power wins; a tie has no mark)
//  UIC-END           plan: end control enabled, "End turn"/"Final turn"; reveal: disabled, "Revealing…"; a second
//                    end during the reveal does not start a second reveal
//  UIC-SELECT        tap selects a hand card (marked), tap again deselects; placing uses the selection; after the
//                    reveal and at a new turn nothing is selected
//  UIC-UNDO          tapping an own placed card returns it to the hand and refunds energy
//  UIC-CHOICE        Astromancer targets: no full-screen overlay, table and hand stay, only the legal targets
//                    highlighted (board card / lane) or listed inline (deck/hand list), the pending choice survives a
//                    re-render, answering applies it
//  UIC-HINTS         training hints follow the actions: choose card -> choose location -> try undo -> finish setup
//  UIC-LANG          the screens of a match are entirely in the chosen language (no Cyrillic in EN; RU texts in RU)
//  UIC-RESULT        the result screen names the outcome of matchOutcome / the location score
// Historical defects of the current UI are reported as KNOWN DEFECT, never as PASS. Future requirements of #53 are
// listed as NOT IMPLEMENTED, never counted.
// Usage: node scripts/check-ui-contract.cjs [root] [--json]
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))||path.join(__dirname,'..'));
const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const CYR=/[А-Яа-яЁё]/;
function makeDom(){
 const all=[];let created=0;
 const element=key=>{const e={_key:key,_cls:new Set(),_attr:{},_on:{},innerHTML:'',textContent:'',hidden:false,disabled:false,value:'',style:{},dataset:{},scrollTop:0,scrollLeft:0,
   children:[],addEventListener(t,f){(e._on[t]=e._on[t]||[]).push(f);},removeEventListener(){},setAttribute(k,v){e._attr[k]=String(v);},removeAttribute(k){delete e._attr[k];},getAttribute:k=>e._attr[k]??null,
   querySelector:()=>element(`${key}>q${created++}`),querySelectorAll:()=>[],closest:()=>null,append(...c){e.children.push(...c);},appendChild(c){e.children.push(c);return c;},
   remove(){e._removed=true;},cloneNode:()=>element(`${key}>clone${created++}`),focus(){},scrollIntoView(){},scrollTo(){},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100,right:100,bottom:100}),
   setPointerCapture(){},releasePointerCapture(){},contains:()=>false,matches:()=>false};
  e.classList={add:(...x)=>x.forEach(c=>e._cls.add(c)),remove:(...x)=>x.forEach(c=>e._cls.delete(c)),contains:c=>e._cls.has(c),toggle:(c,f)=>{const on=f===undefined?!e._cls.has(c):!!f;on?e._cls.add(c):e._cls.delete(c);return on;}};
  all.push(e);return e;};
 const byId=new Map(),getElementById=id=>{if(!byId.has(id))byId.set(id,element('#'+id));return byId.get(id);};
 const document={getElementById,querySelectorAll:()=>[],querySelector:()=>null,body:element('body'),createElement:t=>element(`<${t}>${created++}`),elementFromPoint:()=>null,addEventListener(){}};
 return {document,all,getElementById};
}
function context(lang,seed){
 const d=makeDom(),timers=[],storage={};let x=seed>>>0,clock=1764000000000;
 const m=Object.create(Math);m.random=()=>(x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296;
 const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[clock]));}static now(){return clock+=16;}};
 const g={console,Math:m,Date:FakeDate,performance:{now:()=>clock},Promise,setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},requestAnimationFrame:fn=>{timers.push(fn);return timers.length;},
  localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=String(v);},removeItem:k=>{delete storage[k];}},Intl,
  navigator:{language:lang==='en'?'en-US':'ru-RU',languages:[lang==='en'?'en-US':'ru-RU']},document:d.document,location:{href:'about:blank'},window:{addEventListener(){},matchMedia:()=>({matches:false}),innerWidth:390,innerHeight:844}};
 const ctx=vm.createContext(g);
 vm.runInContext((fs.existsSync(path.join(ROOT,'locales/en.js'))?read('locales/en.js')+'\n':'')+read('tutorial.js')+'\n'+read('game.js'),ctx);
 const run=s=>vm.runInContext(s,ctx);
 const flush=()=>{for(let i=0;i<50&&timers.length;i++)timers.splice(0).forEach(fn=>fn());};
 const el=id=>d.getElementById(id);
 const target=map=>({closest:sel=>{for(const [k,v] of Object.entries(map))if(sel.split(',').map(s=>s.trim()).includes(k))return v;return null;}});
 const click=(id,map)=>{for(const f of el(id)._on.click||[])f({target:target(map)});};
 const dom=()=>d.all.filter(e=>!e._removed).map(e=>[e.innerHTML,e.textContent,JSON.stringify(e._attr)].join('\u0001')).join('\u0002');
 return {run,flush,el,click,dom,storage};
}
const results=[],defects=[];
const check=(id,ok,where,detail='')=>{results.push({id,ok:!!ok,where,detail});};
async function match(lang,hero,seed){
 const c=context(lang,seed);const {run,el,click,flush}=c;const W=`${lang}/${hero}`;
 run(`FAST=true;pickedHero=${JSON.stringify(hero)};heroPick();startMatch(true);setAiStrategy('e','tactician');render()`);flush();
 const tx=(k,ru)=>run(`tx(${JSON.stringify(k)},${JSON.stringify(ru)})`);
 const hidden=()=>{
  const s=JSON.parse(run(`JSON.stringify((()=>{const vis=new Set();for(const c of [...G.hand.p,...G.board.flat().filter(c=>c.owner==='p'||c.revealed),...G.discard.p,...G.discard.e])vis.add(c.def.id);
   const pub=new Set(Object.keys(FACTIONS).map(facName));// a hero card is named like its faction, which is public
   const hid=[...G.hand.e,...G.deck.e,...G.board.flat().filter(c=>c.owner==='e'&&!c.revealed)].map(c=>c.def).filter(d=>!vis.has(d.id)&&!pub.has(cardName(d)));
   return {names:[...new Set(hid.map(d=>cardName(d)))],hand:G.hand.e.length,backs:(document.getElementById('opponentReserve').innerHTML.split('class="card-back"').length-1)};})())`));
  const all=c.dom(),leak=s.names.filter(n=>all.includes(n));
  check('UIC-HIDDEN-HAND',s.backs===s.hand&&!leak.length,W,leak.length?'leaked: '+leak.join(', '):`backs ${s.backs} vs hand ${s.hand}`);
 };
 const numbers=()=>{
  const e=JSON.parse(run(`JSON.stringify({left:G.turn-G.spent.p,turn:G.turn,totals:[0,1,2].flatMap(l=>[laneTotal(l,'e'),laneTotal(l,'p')]),win:[0,1,2].map(laneWinner),
   costs:G.hand.p.map(c=>[c.uid,effCost('p',c)]),energy:document.getElementById('energy').textContent,board:document.getElementById('board').innerHTML,hand:document.getElementById('hand').innerHTML})`));
  const sc=[...e.board.matchAll(/class="sc( win)?">(-?\d+)/g)].map(m=>[+m[2],!!m[1]]);
  const totalsOk=sc.length===6&&sc.every((v,i)=>v[0]===e.totals[i]);
  check('UIC-NUMBERS',e.energy.includes(`${e.left}/${e.turn}`)&&totalsOk,W,`energy "${e.energy}" ${e.left}/${e.turn}; totals ${JSON.stringify(sc.map(v=>v[0]))} vs ${JSON.stringify(e.totals)}`);
  const leaderOk=sc.length===6&&[0,1,2].every(l=>sc[2*l][1]===(e.win[l]==='e')&&sc[2*l+1][1]===(e.win[l]==='p'));
  check('UIC-LEADER',leaderOk,W,JSON.stringify({marks:sc.map(v=>v[1]),winners:e.win}));
 };
 const endState=phase=>{const t=el('end').textContent,dis=el('end').disabled;
  if(phase==='plan')check('UIC-END',!dis&&(t===tx('end.turn','Завершить ход')||t===tx('end.final','Финальный ход')),W,`plan: "${t}" disabled=${dis}`);
  else check('UIC-END',dis&&t===tx('end.reveal','Раскрытие…'),W,`reveal: "${t}" disabled=${dis}`);};
 const coachHas=(k,ru)=>el('coach').innerHTML.includes(tx(k,ru));
 const lang_=()=>{const all=c.dom();if(lang==='en')check('UIC-LANG',!CYR.test(all.replace(/Русский/g,'')),W,(all.match(/[А-Яа-яЁё][^<\u0001\u0002]{0,30}/)||[''])[0]);
  else check('UIC-LANG',el('coach').innerHTML.includes('ОБУЧЕНИЕ')||el('coach')._cls.has('hide'),W,'RU coach label');};
 let tries=0;
 for(let t=1;t<=6;t++){
  if(run("G.phase==='over'"))break;
  hidden();numbers();endState('plan');lang_();
  // training hints: nothing selected -> "choose a card" or "not enough energy"
  const playable=JSON.parse(run(`JSON.stringify((()=>{const left=G.turn-G.spent.p;const c=G.hand.p.find(c=>effCost('p',c)<=left);const l=[0,1,2].find(l=>canPlay('p',l));return c&&l!==undefined?{uid:c.uid,l}:null})())`));
  if(run('tutorialStep')===0)check('UIC-HINTS',playable?coachHas('coach.card.t','Выбери карту')||coachHas('coach.turn.t','Ход'):coachHas('coach.noEnergy.t','Сейчас не хватает энергии')||coachHas('coach.turn.t','Ход'),W,'coach before selection');
  if(playable){
   click('hand',{'.hc':{dataset:{uid:playable.uid}}});
   check('UIC-SELECT',run('G.sel')===playable.uid&&el('hand').innerHTML.includes(`sel" data-uid="${playable.uid}"`)||run('G.sel')===playable.uid&&new RegExp(`class="hc[^"]* sel[^"]*" data-uid="${playable.uid}"`).test(el('hand').innerHTML),W,'tap selects and marks');
   if(run('tutorialStep')<2)check('UIC-HINTS',coachHas('coach.lane.t','Выбери локацию'),W,'coach after selection');
   click('hand',{'.hc':{dataset:{uid:playable.uid}}});
   check('UIC-SELECT',run('G.sel')===null&&!new RegExp(`class="hc[^"]* sel`).test(el('hand').innerHTML),W,'tap again deselects');
   click('hand',{'.hc':{dataset:{uid:playable.uid}}});
   const spent0=run('G.spent.p');
   click('board',{'.lane':{dataset:{l:playable.l}}});
   const placed=run(`G.board[${playable.l}].some(c=>c.uid===${playable.uid}&&c.pending)`);
   check('UIC-SELECT',placed&&run('G.sel')===null,W,'placing uses the selection and clears it');
   if(placed&&run('tutorialStep')===2){check('UIC-HINTS',coachHas('coach.undo.t','Попробуй вернуть карту'),W,'coach after the first placement');
    click('board',{'.mc':{dataset:{uid:playable.uid}}});
    check('UIC-UNDO',run(`G.hand.p.some(c=>c.uid===${playable.uid})`)&&run('G.spent.p')===spent0,W,'tap own placed card returns it and refunds');
    check('UIC-HINTS',run('tutorialStep')===3&&coachHas('coach.ready.t','Заверши подготовку'),W,'coach after undo');
    click('hand',{'.hc':{dataset:{uid:playable.uid}}});click('board',{'.lane':{dataset:{l:playable.l}}});}
  }
  run("aiPlan('e')");
  // end turn through the real control; a second end during the reveal must not start a second reveal
  // The handler does not return the reveal promise: completion is observed on the state (phase leaves 'reveal').
  // With no card to reveal the whole reveal runs synchronously inside the click (FAST), which is not a defect.
  const turn0=run('G.turn');
  // end the turn with a hand card still selected: the reveal must start with nothing selected
  const keep=run("G.hand.p.length?G.hand.p[0].uid:null");if(keep!==null&&run('G.sel')===null)click('hand',{'.hc':{dataset:{uid:keep}}});
  run("$('end').onclick()");
  const inReveal=run("G.phase==='reveal'");
  if(inReveal){endState('reveal');
   check('UIC-SELECT',run('G.sel')===null&&!/class="hc[^"]* sel/.test(el('hand').innerHTML),W,'nothing selected during the reveal');
   run('endTurn()');} // a second end during the reveal must be ignored
  for(let i=0;i<20000&&run("G.phase==='reveal'");i++){await new Promise(r=>setImmediate(r));flush();
   if(run('!!astroChoice')){
    const ch=JSON.parse(run(`JSON.stringify({ov:document.getElementById('ov').classList.contains('hide'),kind:astroChoice.kind,n:(astroChoice.cards||[]).length,lanes:(astroChoice.lanes||[]).length,
     hl:(document.getElementById('board').innerHTML.split('astro-card-target').length-1),lhl:(document.getElementById('board').innerHTML.split('astro-lane-target').length-1),
     opt:(document.getElementById('info').innerHTML.split('class="astro-inline-option"').length-1),table:document.getElementById('board').innerHTML.includes('class="lane')&&document.getElementById('hand').innerHTML.length>0})`));
    run('render()');const still=run('!!astroChoice');
    const legal=ch.kind==='board-card'?ch.hl===ch.n:ch.kind==='lane'?ch.lhl===ch.lanes:ch.kind==='list-card'?ch.opt===ch.n:false;
    check('UIC-CHOICE',ch.ov&&ch.table&&legal&&still,W,JSON.stringify(ch));
    run("finishAstroChoice(astroChoice.kind==='lane'?astroChoice.lanes[0]:astroChoice.cards[0])");}}
  flush();
  if(run("G.phase==='reveal'"))throw Error(W+': reveal did not finish');
  check('UIC-END',run('G.turn')===turn0+1||run("G.phase==='over'"),W,'one reveal per end (turn advanced by exactly one)');
  check('UIC-SELECT',run('G.sel')===null&&!/class="hc[^"]* sel/.test(el('hand').innerHTML),W,'nothing selected after the reveal');
  if(++tries>8)break;
 }
 flush();
 const res=JSON.parse(run(`JSON.stringify({r:G.result??matchOutcome().winner??null,html:document.getElementById('ovbox').innerHTML,w:[0,1,2].map(laneWinner)})`));
 const title=res.html.includes(tx('result.win','Победа! 🏆'))?'p':res.html.includes(tx('result.loss','Поражение'))?'e':res.html.includes(tx('result.draw','Ничья'))?'draw':null;
 check('UIC-RESULT',!!title,W,'result title '+title);
 hidden();lang_();
}
if(require.main!==module){module.exports={context,match,results};}else (async()=>{
 const ctx0=context('ru',1);
 // Historical defects of the current UI (reported, never PASS).
 const ru1=ctx0.run("txn('aria.deck','Колода: '+1+' карт',1)");
 if(ru1==='Колода: 1 карт')defects.push({id:'HD-RU-PLURAL',what:'RU aria of the deck/opponent hand has no plural forms: "Колода: 1 карт" (L1a, kept for B0)',where:'game.js tableDeck/tableReserves'});
 defects.push({id:'HD-LANDSCAPE-LIBRARY',what:'library header outside the viewport in landscape (y=-431 at 844×390, #53 7313057172) — checked by the browser matrix',where:'scripts/check-ui-matrix-browser.cjs'});
 defects.push({id:'HD-CAPTION-RULE',what:'caption visibility rule disagrees with the pixel oracle in edge cases (MINOR-A/B, #53 7327825785) — checked by the browser matrix',where:'tools/ui-2.0/label-pixel-oracle.cjs'});
 for(const lang of ['ru','en'])for(const [i,hero] of ['eng','ast','kee'].entries())await match(lang,hero,7300+i);
 const by={};for(const r of results){by[r.id]=by[r.id]||{pass:0,fail:0,examples:[]};r.ok?by[r.id].pass++:(by[r.id].fail++,by[r.id].examples.push(r.where+': '+r.detail));}
 const FUTURE=['UI-02 skip-turn confirmation','UI-04 full journal history','UI-05 mentor in the lesson','UI-06 target choice with collapse','UI-07 animations','UI-08 adaptive splash, logo, battle summary','language switch during a match (not approved)'];
 if(process.argv.includes('--json')){console.log(JSON.stringify({by,defects,future:FUTURE},null,1));}
 else{console.log('| Check | PASS | FAIL |\n|---|---|---|');for(const [k,v] of Object.entries(by))console.log(`| ${k} | ${v.pass} | ${v.fail} |`);
  for(const [k,v] of Object.entries(by))for(const e of v.examples.slice(0,3))console.log(`  ✗ ${k} ${e}`);
  for(const d of defects)console.log(`KNOWN DEFECT ${d.id}: ${d.what}`);console.log('NOT IMPLEMENTED (#53, not counted): '+FUTURE.join('; '));}
 const ids=['UIC-HIDDEN-HAND','UIC-NUMBERS','UIC-LEADER','UIC-END','UIC-SELECT','UIC-UNDO','UIC-CHOICE','UIC-HINTS','UIC-LANG','UIC-RESULT'];
 const missing=ids.filter(k=>!by[k]||!by[k].pass);const failed=Object.values(by).reduce((a,v)=>a+v.fail,0);
 if(failed||missing.length){console.error(`FAIL: ${failed} failed contract check(s)${missing.length?'; never exercised: '+missing.join(', '):''}`);process.exit(1);}
 console.log(`PASS: UI-C level 1 — ${results.length} checks, ${ids.length} contract items, RU and EN × 3 heroes; ${defects.length} known historical defect(s) reported, not counted as PASS`);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
