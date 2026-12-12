#!/usr/bin/env node
// #77 L1a: the Russian game is preserved against a FIXED historical main, not against the current code.
// Base: main 7934730eef32777f11c5a6008b7ab80338d0ad3b; its four files are pinned by SHA-256 below, so the
// reference cannot be replaced by the code under test. No dependencies.
//
// Layer 1 — source inventory of every Russian user text. Every string literal, template chunk and regex of
// game.js and tutorial.js (comments skipped), the text and attributes of index.html and the values of
// manifest.json are cut into Russian text segments (split at HTML tags, attribute quotes and line breaks).
// Per file, the current segments must equal the historical segments plus the explicit ALLOWED_NEW list
// (new settings strings and copies made by the L1a wrapping, each with a reason) — count by count. A changed,
// dropped, moved-between-files or new Russian text fails with the segment and the file.
// Layer 2 — rendered Russian output. The historical and the current code run the same scripted session in
// the same fake DOM and seeded RNG: splash, hero choice, library, a match with hints, the menu dialog, card info
// of all 36 cards, the board/hand/drag handler messages, 6 turns with Astromancer choices to the result, rare
// log lines, lane states, choice titles, coach states, the empty hand and the whole lesson (errors, undo, exit
// dialog, finish). Every step compares the DOM, the log, the state and the storage. The current code runs on a
// Russian device with the English resource loaded and with no device language and no resource.
// #96: layer 2 has two explicitly separated modes. --historical: the unchanged UI_HIST 81e3413 (git objects; a given
// root must equal them) against main 7934730, raw. Default (current): the code under test; a raw difference is
// accepted only where the ONE authorised lane status presentation maps back to the historical bytes
// (scripts/ui-status-markup.cjs); every step of every configuration is compared and every difference is reported.
// Controls (--controls): an unmodified copy must PASS; every mutation below must FAIL for its stated reason.
// Usage: node scripts/check-ru-preservation.cjs [root] [--base-dir=<dir with the 4 base files>] [--controls | --historical]
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),os=require('os'),crypto=require('crypto'),{execFileSync}=require('child_process');
const BASE='7934730eef32777f11c5a6008b7ab80338d0ad3b';
const BASE_SHA256={'game.js':'37958570929f8b5ab6f6123a7bc273a26c0104a3327bb98144822abeb0f7ddc1','tutorial.js':'a8e9808023ba656dc840b96a3806db28f9c6445fa4c11cf565a2a5a528250c5e',
 'index.html':'f8e18e8d0abdb6733e295f40fc5a0fe81cb0bb2df36cae767990b05d1fbb9cf3','manifest.json':'565d1e1678aa866c41162d776b9ad25d463712877503ebfe2aadf2be863f76f8'};
const FILES=Object.keys(BASE_SHA256);
const CYR=/[А-Яа-яЁё]/;
// New or additionally copied Russian segments of L1a, per file: segment -> extra count, with the reason.
const ALLOWED_NEW={
 'game.js':[
  ['Настройки и язык',1,'settings: aria of the language button, set by applyStaticTexts (also in index.html)'],
  ['⚙️ Настройки',1,'settings screen title'],
  ['Язык',1,'settings screen: language group'],
  ['Назад',1,'settings screen: back button'],
  ['Русский',1,'settings screen: name of the source language in itself'],
  ['Меню',1,'applyStaticTexts: Russian text of #menuBtn when switching back to Russian (same as index.html)'],
  ['Карты',1,'applyStaticTexts: #libBtn (same as index.html)'],
  ['Обучение',1,'applyStaticTexts: aria of #helpBtn (same as index.html)'],
  ['Завершить ход',1,'applyStaticTexts: #end before a match (same as index.html and render)'],
  ['ИГРА',2,'medallion text fallback replaced in another language (L1a): searched and kept literal'],
  ['ОБУЧЕНИЕ',2,'medallion text fallback replaced in another language (L1a): searched and kept literal'],
  ['Лунная сова: выбери локацию для блока',1,'CHOICE_TITLES: screen translation keyed by the engine title'],
  ['Галактика: выбери правило для отключения',1,'CHOICE_TITLES'],
  ['Астромантка: выбери карту',1,'CHOICE_TITLES'],
  ['Астромантка: выбери карту соперника для сброса',1,'CHOICE_TITLES'],
  ['Сверхновая: выбери свою карту для перемещения',1,'CHOICE_TITLES'],
  ['Сверхновая: выбери новую локацию',1,'CHOICE_TITLES'],
  ['Колесо судьбы:',1,'choiceTitle: recognises the Wheel of Fortune title'],
 ],
 'tutorial.js':[
  ['Кузня увеличит её силу на 1 при раскрытии.',1,'tut.place: the hint is also passed as the {hint} parameter for other languages'],
 ],
 'index.html':[
  ['Настройки и язык',1,'aria of the new language button #langBtn'],
 ],
 'manifest.json':[],
};

// ---------- source scanning ----------
function jsLiterals(src){
 const out=[];let i=0,braceDepth=0,prev='',word='';const n=src.length,stack=[];
 const readTemplate=j=>{let s='';while(j<n){if(src[j]==='\\'){s+=src[j]+src[j+1];j+=2;continue;}
  if(src[j]==='`'){out.push(s);return j+1;}if(src[j]==='$'&&src[j+1]==='{'){out.push(s);stack.push(braceDepth);return j+2;}s+=src[j++];}throw Error('unterminated template');};
 const regexAllowed=()=>prev===''||/[(,=:[!&|?{};+\-*%<>~^]/.test(prev)||/^(return|typeof|case|in|of|void|delete|throw|new|else|do)$/.test(word);
 while(i<n){const ch=src[i];
  if(ch==='/'&&src[i+1]==='/'){const j=src.indexOf('\n',i);i=j<0?n:j;continue;}
  if(ch==='/'&&src[i+1]==='*'){i=src.indexOf('*/',i+2)+2;continue;}
  if(ch==="'"||ch==='"'){let j=i+1,s='';while(j<n&&src[j]!==ch){if(src[j]==='\\'){s+=src[j]+src[j+1];j+=2;continue;}s+=src[j++];}out.push(s);i=j+1;prev='a';word='';continue;}
  if(ch==='`'){i=readTemplate(i+1);prev='a';word='';continue;}
  if(ch==='}'&&stack.length&&stack[stack.length-1]===braceDepth){stack.pop();i=readTemplate(i+1);prev='a';word='';continue;}
  if(ch==='/'&&regexAllowed()){let j=i+1,cls=false,s='';while(j<n){const c=src[j];if(c==='\\'){s+=c+src[j+1];j+=2;continue;}if(c==='['){cls=true;}else if(c===']'){cls=false;}else if(c==='/'&&!cls)break;else if(c==='\n')throw Error('bad regex at '+i);s+=c;j++;}
   out.push(s);i=j+1;while(/[a-z]/.test(src[i]||''))i++;prev='a';word='';continue;}
  if(ch==='{')braceDepth++;else if(ch==='}')braceDepth--;
  if(/[\w$]/.test(ch)){word=(/[\w$]/.test(prev)?word:'')+ch;prev=ch;}else if(!/\s/.test(ch)){prev=ch;word='';}
  i++;}
 if(stack.length)throw Error('unbalanced template expression');
 return out;
}
const unescape=s=>s.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|.)/g,(m,e)=>e[0]==='u'?String.fromCodePoint(parseInt(e.replace(/[u{}]/g,''),16)):e==='n'?'\n':e);
const segmentsOf=s=>unescape(s).split(/[<>"\n]/).map(x=>x.trim()).filter(x=>CYR.test(x));
function inventory(file,text){
 if(file.endsWith('.js'))return jsLiterals(text).flatMap(segmentsOf);
 if(file.endsWith('.json')){const out=[];(function walk(v){if(typeof v==='string')out.push(...segmentsOf(v));else if(v&&typeof v==='object')Object.values(v).forEach(walk);})(JSON.parse(text));return out;}
 return segmentsOf(text.replace(/<!--[\s\S]*?-->/g,''));
}
const count=list=>{const m=new Map();for(const x of list)m.set(x,(m.get(x)||0)+1);return m;};
// UI-A (#94, PO 7525770490; Architect 7490353546/7500698842/7525790375): the allowance depends on the mode.
// The historical mode checks the unchanged UI_HIST against exactly the ALLOWED_NEW of main 72f3afb above. The current
// mode (the default) requires, in addition, the two UI-06 labels authorised by PO 7431361803 (Architect 7430308795),
// exactly once each and in game.js only (EN: «View game board», «Return to selection» — locales/en.js, unchanged).
const ALLOWED_NEW_CURRENT={
 'game.js':[
  ['Посмотреть игровой стол',1,'UI-06 minimum (#94, PO 7431361803): choiceToolsTexts, button #viewBoardBtn'],
  ['Вернуться к выбору',1,'UI-06 minimum (#94, PO 7431361803): choiceToolsTexts, button #backToChoiceBtn'],
 ],
};
function allowedFor(mode){if(mode!=='historical'&&mode!=='current')throw Error('unknown mode '+mode);
 const out={};for(const f of FILES)out[f]=[...ALLOWED_NEW[f],...(mode==='current'?(ALLOWED_NEW_CURRENT[f]||[]):[])];return out;}
function layer1(base,cur,mode='current'){
 const fails=[],stats={};
 for(const f of FILES){
  const H=count(inventory(f,base[f])),C=count(inventory(f,cur[f])),E=new Map(H);
  for(const [seg,extra] of allowedFor(mode)[f])E.set(seg,(E.get(seg)||0)+extra);
  for(const [seg,want] of E){const got=C.get(seg)||0;if(got<want)fails.push(`layer 1: ${f}: historical Russian text «${seg}» expected ${want}×, found ${got}×${H.has(seg)?'':' (allowed new text)'}`);
   else if(got>want)fails.push(`layer 1: ${f}: Russian text «${seg}» ${got}× instead of ${want}× (not in the history or ALLOWED_NEW)`);}
  for(const [seg,got] of C)if(!E.has(seg))fails.push(`layer 1: ${f}: new Russian text «${seg}» ${got}× is neither historical nor in ALLOWED_NEW`);
  stats[f]={segments:[...H.values()].reduce((a,b)=>a+b,0),distinct:H.size};
 }
 return {fails,stats};
}

// ---------- rendered output ----------
function makeDom(){
 const all=[];let created=0;const point={target:null};
 const element=key=>{const e={_key:key,_cls:new Set(),_attr:{},_on:{},innerHTML:'',textContent:'',hidden:false,disabled:false,value:'',style:{},dataset:{},scrollTop:0,scrollLeft:0,
   children:[],addEventListener(t,f){(e._on[t]=e._on[t]||[]).push(f);},removeEventListener(){},setAttribute(k,v){e._attr[k]=String(v);},removeAttribute(k){delete e._attr[k];},getAttribute:k=>e._attr[k]??null,
   querySelector:()=>element(`${key}>q${created++}`),querySelectorAll:()=>[],closest:()=>null,append(...c){e.children.push(...c);},appendChild(c){e.children.push(c);return c;},
   remove(){e._removed=true;},cloneNode:()=>element(`${key}>clone${created++}`),focus(){},scrollIntoView(){},scrollTo(){},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100,right:100,bottom:100}),
   setPointerCapture(){},releasePointerCapture(){},contains:()=>false,matches:()=>false};
  e.classList={add:(...x)=>x.forEach(c=>e._cls.add(c)),remove:(...x)=>x.forEach(c=>e._cls.delete(c)),contains:c=>e._cls.has(c),toggle:(c,f)=>{const on=f===undefined?!e._cls.has(c):!!f;on?e._cls.add(c):e._cls.delete(c);return on;}};
  all.push(e);return e;};
 const byId=new Map(),getElementById=id=>{if(!byId.has(id))byId.set(id,element('#'+id));return byId.get(id);};
 const winOn={};
 const document={getElementById,querySelectorAll:()=>[],querySelector:()=>null,body:element('body'),createElement:t=>element(`<${t}>${created++}`),elementFromPoint:()=>point.target,addEventListener(){}};
 const window={addEventListener(t,f){(winOn[t]=winOn[t]||[]).push(f);},matchMedia:()=>({matches:false}),innerWidth:390,innerHeight:844};
 const snapshot=()=>all.filter(e=>!e._removed).map(e=>[e._key,e.innerHTML,e.textContent,[...e._cls].sort().join(' '),e.hidden,e.disabled,JSON.stringify(e.style),JSON.stringify(e._attr)]);
 return {document,window,snapshot,getElementById,winOn,point};
}
function context(src,{seed,navigator}){
 const d=makeDom(),timers=[],storage={};let x=seed>>>0,clock=1764000000000;
 const m=Object.create(Math);m.random=()=>(x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296;
 const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[clock]));}static now(){return clock+=16;}};
 const g={console,Math:m,Date:FakeDate,performance:{now:()=>clock},Promise,setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},
  requestAnimationFrame:fn=>{timers.push(fn);return timers.length;},localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=String(v);},removeItem:k=>{delete storage[k];}},
  document:d.document,window:d.window,location:{href:'about:blank'},Intl};
 if(navigator)g.navigator=navigator;
 const ctx=vm.createContext(g);vm.runInContext(src,ctx);
 const run=s=>vm.runInContext(s,ctx);
 const flush=()=>{for(let i=0;i<50&&timers.length;i++)timers.splice(0).forEach(fn=>fn());};
 const settle=async(expr,onChoice)=>{let done=false,err=null;Promise.resolve(run(expr)).then(()=>{done=true;},e=>{err=e;done=true;});
  for(let i=0;i<20000&&!done;i++){await new Promise(r=>setImmediate(r));flush();
   if(!done&&run('!!astroChoice')){onChoice&&onChoice();run("finishAstroChoice(astroChoice.kind==='lane'?astroChoice.lanes[0]:astroChoice.cards[0])");}}
  if(err)throw err;if(!done)throw Error('game promise did not settle: '+expr);};
 const fire=(id,type,ev)=>{for(const f of d.getElementById(id)._on[type]||[])f(ev);};
 const fireWin=(type,ev)=>{for(const f of d.winOn[type]||[])f(ev);};
 const snap=()=>JSON.stringify([run('JSON.stringify(G)'),d.snapshot(),run('logLines.slice()'),storage]);
 return {run,flush,settle,fire,fireWin,point:d.point,snap};
}
// closest() stubs for the handler events
const fakeEl=dataset=>({dataset,cloneNode:()=>({classList:{add(){},remove(){}},removeAttribute(){},setAttribute(){},style:{},remove(){}})});
const target=map=>({closest:sel=>{for(const [k,v] of Object.entries(map))if(sel.split(',').map(s=>s.trim()).includes(k))return v;return null;}});
async function session(c,hero){
 const steps=[];const step=name=>steps.push([name,c.snap()]);
 c.run('FAST=true');c.flush();step('splash');
 c.run(`pickedHero=${JSON.stringify(hero)};heroPick()`);step('hero choice');
 for(const tab of ['loc','eng','ast','kee']){c.run(`library(${JSON.stringify(tab)},'pick')`);step('library '+tab);}
 c.run('heroPick();startMatch(true);render()');c.flush();step('match with hints');
 c.run("$('menuBtn').onclick()");step('menu dialog');c.run('closeOv();render()');
 for(const id of JSON.parse(c.run('JSON.stringify(CARDS.map(d=>d.id))'))){c.run(`G.info=cardInfo(inst(CARDS.find(d=>d.id===${JSON.stringify(id)}),'p'));render()`);step('card info '+id);}
 // board and hand handler messages
 c.run("G.info=null;G.hand.p.push(inst(CARDS.find(d=>d.id==='e1'),'p'),inst(CARDS.find(d=>d.id==='e12'),'p'));render()");
 const uid=id=>c.run(`G.hand.p.find(x=>x.def.id===${JSON.stringify(id)}).uid`);
 const click=(id,map)=>{c.fire(id,'click',{target:target(map)});};
 click('hand',{'.hc':{dataset:{uid:uid('e1')}}});step('hand: select');
 c.run('G.blockedUntil.p[0]=G.turn');click('board',{'.lane':{dataset:{l:0}}});step('board: cannot play');c.run('G.blockedUntil.p[0]=-1');
 click('hand',{'.hc':{dataset:{uid:uid('e12')}}});click('board',{'.lane':{dataset:{l:0}}});step('board: no energy');
 click('hand',{'.hc':{dataset:{uid:uid('e1')}}});click('board',{'.lane':{dataset:{l:0}}});step('board: placed');
 const placed=c.run("G.board[0].find(x=>x.owner==='p'&&x.pending).uid");click('board',{'.mc':{dataset:{uid:placed}}});step('board: returned');
 c.run("aiPlan('e');render()");const foe=c.run("(G.board.flat().find(x=>x.owner==='e'&&!x.revealed)||{}).uid");
 if(foe){click('board',{'.mc':{dataset:{uid:foe}}});step('board: enemy hidden');}
 click('board',{'.loc':{dataset:{l:2}}});step('board: location later');
 click('board',{'.loc':{dataset:{l:0}}});step('board: location');
 // drag and drop
 const drag=(map,dy,drop)=>{c.fire('app','pointerdown',{isPrimary:true,button:0,pointerId:7,clientX:100,clientY:300,target:target(map)});
  c.fireWin('pointermove',{pointerId:7,clientX:100,clientY:300+dy});c.point.target=drop;c.fireWin('pointerup',{pointerId:7,clientX:100,clientY:300+dy});c.point.target=null;};
 c.run('G.blockedUntil.p[1]=G.turn');drag({'#hand .hc':fakeEl({uid:uid('e1')})},-40,target({'.lane':{dataset:{l:1}}}));step('drag: cannot drop');c.run('G.blockedUntil.p[1]=-1');
 drag({'#hand .hc':fakeEl({uid:uid('e1')})},-40,target({'.lane':{dataset:{l:0}}}));step('drag: dropped');
 const pend=c.run("G.board[0].find(x=>x.owner==='p'&&x.pending).uid");drag({'#board .mc':fakeEl({uid:pend})},40,target({'#hand':{}}));step('drag: back to hand');
 c.run("G.hand.p=G.hand.p.filter(x=>x.def.id!=='e1'&&x.def.id!=='e12');for(const l of G.board)for(let i=l.length-1;i>=0;i--)if(l[i].pending)l.splice(i,1);G.spent={p:0,e:0};G.info=null;render()");
 for(let t=1;t<=6;t++){
  c.run("setAiStrategy('p','tactician');aiPlan('p');render()");step('turn '+t+' planned');
  await c.settle('endTurn()',()=>step('turn '+t+' choice'));c.flush();step('turn '+t+' revealed');
  if(c.run("G.phase==='over'"))break;}
 c.flush();step('result');
 // rare messages and states
 c.run("newGame('ast');G.locs=LOCS.slice(0,3);G.locRev=[true,true,true];G.turn=3;render()");
 c.run(`globalThis.__log=[];const __say=say;say=t=>{__log.push(t);__say(t);};
  const mk=(id,o,l)=>{const x=inst(CARDS.find(d=>d.id===id),o);x.lane=l;x.revealed=true;G.board[l].push(x);return x;};
  const a=mk('a1','p',0),b=mk('k12','e',0);moveCard(a,1);destroy(b);
  G.trap[1].e=true;const t=mk('e1','p',1);t.revealed=false;revealCard(t);
  G.hand.e.push(inst(CARDS[0],'e'));const sp=mk('k3','p',2);sp.revealed=false;revealCard(sp);
  const gd=mk('a3','e',2);gd.revealed=false;revealCard(gd);mk('e2','p',0);
  for(const [id,l] of [['a5',0],['a7',0],['a9',2],['a12',2]]){const g=astroSteps({def:{id},owner:'p',lane:l});let r=g.next();while(!r.done)r=g.next(r.value.options[0]);}`);
 steps.push(['rare log lines',JSON.stringify(c.run('JSON.stringify(__log)'))]);
 c.run('render()');step('rare: board');
 c.run("G.blockedUntil.p[0]=G.turn;G.blockedUntil.e[1]=G.turn;G.locDisabledUntil[2]=G.turn;G.surcharge.p=1;G.surchargeTurn.p=G.turn;render()");step('lane states');
 c.run("G.locs[1]=null;G.locRev[1]=false;G.hand.p=[];render()");step('unknown lane, empty hand');
 c.run(`globalThis.__card=inst(CARDS.find(d=>d.id==='e1'),'p');__card.lane=0;__card.revealed=true;G.board[0].push(__card);render()`);
 for(const [k,titles] of [['lane',['Лунная сова: выбери локацию для блока','Галактика: выбери правило для отключения','Сверхновая: выбери новую локацию']],['list-card',['Астромантка: выбери карту','Астромантка: выбери карту соперника для сброса']],['board-card',['Сверхновая: выбери свою карту для перемещения','Колесо судьбы: выбери карту в локации «'+'${G.locs[0].name}'+'»']]])
  for(const title of titles){c.run(`astroChoice={kind:${JSON.stringify(k)},title:\`${title}\`,cards:[__card],lanes:[0],optional:true,resolve(){}};render()`);step('choice '+title);}
 c.run('astroChoice=null');
 c.run("tutorialActive=true;G.hand.p=[inst(CARDS[0],'p')]");
 for(const [ph,st,sel] of [['over',0,0],['reveal',0,0],['plan',4,0],['plan',2,0],['plan',3,0],['plan',0,1],['plan',0,0]]){c.run(`G.phase='${ph}';tutorialStep=${st};G.sel=${sel?'G.hand.p[0].uid':'null'};renderCoach()`);step(`coach ${ph} ${st} ${sel}`);}
 c.run('G.hand.p=[];renderCoach()');step('coach no card');
 // the lesson
 c.run('leaveMatch();Tutorial.intro()');step('lesson intro');c.run('Tutorial.start()');c.flush();step('lesson start');
 for(let turn=1;turn<=6;turn++){
  c.run("globalThis.__t=G.hand.p.find(c=>c.def.id===Tutorial.round()[0]);G.sel=__t.uid;render()");step('lesson select '+turn);
  c.run("place('p',__t,(Tutorial.round()[1]+1)%3);render()");step('lesson wrong lane '+turn);
  c.run("place('p',__t,Tutorial.round()[1]);render()");step('lesson place '+turn);
  if(turn===1){c.run('unplace(__t);render()');step('lesson undo');c.run("place('p',__t,Tutorial.round()[1]);render()");step('lesson ready');}
  await c.settle('endTurn()');step('lesson review '+turn);
  if(turn===6){c.run('Tutorial.exit()');step('lesson exit dialog');}
  c.run('Tutorial.next()');c.flush();step('lesson next '+turn);}
 return steps;
}
function firstDiff(a,b){let i=0;while(i<a.length&&a[i]===b[i])i++;return `…${a.slice(Math.max(0,i-60),i+60)}… vs …${b.slice(Math.max(0,i-60),i+60)}…`;}
// #96: two explicitly separated modes. 'historical' (--historical, on UI_HIST): the raw step equals main 7934730.
// 'current' (default, the code under test): the step equals main 7934730 after the ONE authorised mapping of the lane
// status presentation (scripts/ui-status-markup.cjs, expected texts verified against the pinned base); every other
// byte of the DOM, the log, the state and the storage must still be equal. Every differing step is reported (all
// configurations, all steps), raw differences of the current mode are counted and never reported as historical PASS.
const STATUS=require('./ui-status-markup.cjs');
function mapStep(json){let v;try{v=JSON.parse(json);}catch{return {json,mapped:[],errors:[]};}
 if(!Array.isArray(v)||v.length!==4||!Array.isArray(v[1]))return {json,mapped:[],errors:[]};
 const m=STATUS.mapSnapshot(v[1],'ru');if(!m.mapped.length&&!m.errors.length)return {json,mapped:[],errors:[]};
 return {json:JSON.stringify([v[0],m.snap,v[2],v[3]]),mapped:m.mapped,errors:m.errors};}
async function layer2(baseSrc,curSrc,enSrc,mode='current'){
 const fails=[];let steps=0,seen='';const info={rawDiff:0,mapped:{own:0,foe:0,off:0},mode};
 for(const [i,hero] of ['eng','ast','kee'].entries()){
  const want=await session(context(baseSrc,{seed:4100+i,navigator:{language:'ru-RU',languages:['ru-RU']}}),hero);
  seen+=JSON.stringify(want);
  for(const [cfg,src,nav] of [['Russian device, English resource loaded',enSrc+'\n'+curSrc,{language:'ru-RU',languages:['ru-RU']}],['no device language, no resource',curSrc,null]]){
   let got;try{got=await session(context(src,{seed:4100+i,navigator:nav}),hero);}catch(e){fails.push(`layer 2: ${hero}, ${cfg}: session failed: ${e.message}`);continue;}
   steps+=got.length;
   if(got.length!==want.length){fails.push(`layer 2: ${hero}, ${cfg}: ${got.length} steps instead of ${want.length}`);continue;}
   for(let k=0;k<want.length;k++){
    if(want[k][0]!==got[k][0]){fails.push(`layer 2: ${hero}, ${cfg}: step ${k} is «${got[k][0]}» instead of «${want[k][0]}»`);continue;}
    let g=got[k][1];
    if(g!==want[k][1]&&mode==='current'){info.rawDiff++;const m=mapStep(g);for(const x of m.mapped)info.mapped[x.side]++;
     for(const e of m.errors)fails.push(`layer 2: ${hero}, ${cfg}: step «${want[k][0]}»: status mapping refused: ${e}`);g=m.json;}
    if(g!==want[k][1])fails.push(`layer 2: ${hero}, ${cfg}: step «${want[k][0]}» differs from main ${BASE.slice(0,7)}${mode==='current'?' (after the authorised status mapping)':''}: ${firstDiff(want[k][1],g)}`);}
  }
 }
 // The session must reach the Russian messages outside the B0 scenarios (checked on the historical output).
 const decoded=seen.replace(/\\+u([0-9a-f]{4})/gi,(m,h)=>String.fromCharCode(parseInt(h,16)));
 for(const m of REACH)if(!decoded.includes(m))fails.push(`layer 2: the session does not reach «${m}» on main ${BASE.slice(0,7)}`);
 return {fails,steps,info};
}
const REACH=['Сюда сейчас нельзя сыграть карту.','Не хватает энергии','возвращена в руку.','Карта врага ещё не раскрыта.','Локация откроется позже.','Сюда нельзя сыграть карту: проверь','Карта возвращена в руку.',
 'Рука пуста','Капкан!','Шпион скопировал','уничтожена','перемещена в','Соперник не сможет играть','отключено на следующем ходу','получила +2 силы','Первая карта соперника',
 'Ты не можешь играть здесь','Соперник не может играть здесь','Правило отключено на этот ход','Неизведанная земля','Энергия','+1 к следующей карте','Выйти в главное меню?','Библиотека карт',
 'Колесо судьбы: выбери карту в локации','Оставить как есть','Нажми на подсвеченную карту','Нажми на одну из подсвеченных локаций','Выбери карту из списка','Матч завершён','Карты раскрываются',
 'Сейчас не хватает энергии','Попробуй вернуть карту','Заверши подготовку','Выбери локацию','Выбери карту','Локации: ты','Ещё партию','Колода:','Рука соперника:',
 'Первая битва','Сейчас разыграй','Помести карту в','Передумал?','Карта подготовлена.','Песочные часы:','Библиотека дала карту','Выйти из обучения?','Счёт по локациям','В настоящую битву'];
function readBase(root,baseDir){
 const base={};
 for(const f of FILES){
  base[f]=baseDir?fs.readFileSync(path.join(baseDir,f),'utf8'):execFileSync('git',['-C',root,'show',`${BASE}:${f}`],{encoding:'utf8',maxBuffer:64<<20});
  const h=crypto.createHash('sha256').update(base[f]).digest('hex');
  if(h!==BASE_SHA256[f])throw Error(`historical ${f} SHA-256 ${h} is not the pinned ${BASE_SHA256[f]} of main ${BASE}`);
 }
 return base;
}
// UI_HIST files for the historical mode: from git objects of the fixed commit; a given root must equal them byte for byte.
const UI_HIST=STATUS.UI_HIST;
function historicalFiles(root){
 const out={};
 for(const f of [...FILES,'locales/en.js']){
  try{out[f]=execFileSync('git',['-C',path.join(__dirname,'..'),'show',`${UI_HIST}:${f}`],{encoding:'utf8',maxBuffer:64<<20,stdio:['ignore','pipe','pipe']});}
  catch(e){throw Error(`historical mode: UI_HIST ${UI_HIST} not available in git objects (${f})`);}
  if(root){const p=path.join(root,f);if(!fs.existsSync(p)||fs.readFileSync(p,'utf8')!==out[f])throw Error(`historical mode: ${f} in ${root} is not the UI_HIST ${UI_HIST.slice(0,7)} file`);}
 }
 return out;
}
async function check(root,base,mode='current'){
 const cur={};let en;
 if(mode==='historical'){const h=historicalFiles(root);for(const f of FILES)cur[f]=h[f];en=h['locales/en.js'];}
 else{for(const f of FILES)cur[f]=fs.readFileSync(path.join(root,f),'utf8');
  en=fs.existsSync(path.join(root,'locales/en.js'))?fs.readFileSync(path.join(root,'locales/en.js'),'utf8'):'';
  const ve=STATUS.verifyTexts({ruBaseGame:base['game.js']}),bad=STATUS.selfTest().filter(r=>!r[2]);
  if(ve.length||bad.length)throw Error('status mapping not usable: '+[...ve,...bad.map(r=>'self-test '+r[0])].join('; '));}
 const l1=layer1(base,cur,mode);
 const l2=await layer2(base['tutorial.js']+'\n'+base['game.js'],cur['tutorial.js']+'\n'+cur['game.js'],en,mode);
 return {fails:[...l1.fails,...l2.fails],stats:l1.stats,steps:l2.steps,info:l2.info};
}
// ---------- controls ----------
const CONTROLS=[
 ['inspector: hand.empty «Рука пуста» → «Пустая рука»','game.js',"tx('hand.empty','Рука пуста')","tx('hand.empty','Пустая рука')",['layer 1: game.js: historical Russian text «Рука пуста»','new Russian text «Пустая рука»','step «unknown lane, empty hand»']],
 ['historical string dropped (menu.stay empty)','game.js',"tx('menu.stay','Продолжить игру')","tx('menu.stay','')",['«Продолжить игру» expected 1×, found 0×','step «menu dialog»']],
 ['historical string replaced by English','game.js',"tx('info.cantPlay','Сюда сейчас нельзя сыграть карту.')","tx('info.cantPlay','You can’t play a card here right now.')",['«Сюда сейчас нельзя сыграть карту.» expected','step «board: cannot play»']],
 ['messages swapped (win/loss), texts kept','game.js',"tx('result.win','Победа! 🏆'):res==='e'?tx('result.loss','Поражение')","tx('result.loss','Поражение'):res==='e'?tx('result.win','Победа! 🏆')",['step «turn 6 revealed» differs from main 7934730','<h2>Победа! 🏆</h2>']],
 ['parameter changed in a kept template','game.js',"tx('turn',`Ход ${G.turn}/6`,{turn:G.turn})","tx('turn',`Ход ${G.turn+1}/6`,{turn:G.turn})",['step «match with hints»']],
 ['handler messages swapped, texts kept','game.js',"G.info=tx('info.cantPlay','Сюда сейчас нельзя сыграть карту.');render();return;}\n   if(effCost('p',sel)>G.turn-G.spent.p){G.info=tx('info.noEnergy','Не хватает энергии ⚡')","G.info=tx('info.noEnergy','Не хватает энергии ⚡');render();return;}\n   if(effCost('p',sel)>G.turn-G.spent.p){G.info=tx('info.cantPlay','Сюда сейчас нельзя сыграть карту.')",['step «board: cannot play»']],
 ['English leaks into the Russian game','game.js',"function tx(key,ru,params){const s=LOCALE&&LOCALE.strings[key];","function tx(key,ru,params){const s=(LOCALE||LOCALES.en||{strings:{}}).strings[key];",['Russian device, English resource loaded: step «splash»']],
 ['drag message changed','game.js',"tx('info.dropReturned','Карта возвращена в руку.')","tx('info.dropReturned','Карта вернулась в руку.')",['«Карта возвращена в руку.» expected','step «drag: back to hand»']],
 ['rare log text changed','game.js',"🪤 Капкан! «${c.def.name}» −3","🪤 Ловушка! «${c.def.name}» −3",['«🪤 Капкан! «» expected']],
 ['card name changed','game.js',"name:'Карманник'","name:'Карманщик'",['«Карманник» expected','new Russian text «Карманщик»']],
 ['lesson text changed','tutorial.js',"'Последний ход!","'Финальный ход!",['layer 1: tutorial.js: historical Russian text «Последний ход!']],
 ['tutorial copy of a hint changed','tutorial.js',"`Помести карту в «${G.locs[r[1]].name}». ${G.turn===1?'Кузня увеличит её силу на 1 при раскрытии.':''}`","`Помести карту в «${G.locs[r[1]].name}». ${G.turn===1?'Кузня увеличит силу на 1 при раскрытии.':''}`",['«Кузня увеличит её силу на 1 при раскрытии.» expected 2×, found 1×','step «lesson select 1»']],
 ['static page text changed','index.html','>Меню</button>','>Меню игры</button>',['layer 1: index.html: historical Russian text «Меню»']],
 ['manifest description changed','manifest.json','Карточная игра Game of Gifts','Карточная игра «Game of Gifts»',['layer 1: manifest.json']],
 ['unexpected new Russian text','game.js',"tx('settings.back','Назад')","tx('settings.back','Вернуться')",['new Russian text «Вернуться»','«Назад» expected']],
 // UI-A (#94): the PO authorisation covers exactly the two UI-06 labels, once each — anything more stays rejected
 ['UI-06: an unauthorised new phrase next to the authorised ones','game.js',"tx('choice.back','Вернуться к выбору')","tx('choice.back','Вернуться к выбору')+tx('choice.peek','Показать стол')",['new Russian text «Показать стол»']],
 ['UI-06: an authorised phrase used twice','game.js',"tx('choice.back','Вернуться к выбору')","tx('choice.back','Вернуться к выбору')+tx('choice.back2','Вернуться к выбору')",['«Вернуться к выбору» 2× instead of 1×']],
 ['UI-06: an authorised phrase reworded','game.js',"tx('choice.viewBoard','Посмотреть игровой стол')","tx('choice.viewBoard','Посмотреть стол')",['«Посмотреть игровой стол» expected 1×, found 0×','new Russian text «Посмотреть стол»']],
 ['UI-06 (A): both labels absent (current invocation without the labels)','game.js',"tx('choice.viewBoard','Посмотреть игровой стол');if(b)b.textContent=tx('choice.back','Вернуться к выбору')","tx('choice.viewBoard','View game board');if(b)b.textContent=tx('choice.back','Return to selection')",['«Посмотреть игровой стол» expected 1×, found 0×','«Вернуться к выбору» expected 1×, found 0×']],
 ['UI-06 (A): a label put into tutorial.js (wrong file)','tutorial.js',"'Последний ход!","'Последний ход! Вернуться к выбору",['layer 1: tutorial.js: new Russian text «Последний ход! Вернуться к выбору']],
 ['UI-06: an authorised phrase moved to the static page','index.html','<button id="viewBoardBtn" type="button"></button>','<button id="viewBoardBtn" type="button">Посмотреть игровой стол</button>',['layer 1: index.html: new Russian text «Посмотреть игровой стол»']],
];
// A (PO 7525770490, Architect 7525790375): the two modes and their allowance. Historical rows run on the pinned UI_HIST
// (git objects or a byte-exact copy); negatives use external copies only (git objects are never touched).
async function modeControls(root,base,tmp,rows){
 const {spawnSync}=require('child_process');const me=__filename;
 const err=async f=>{try{await f();return null;}catch(e){return String(e.message||e);}};
 // positives
 {const r=await check(null,base,'historical');rows.push(['historical positive: UI_HIST from git objects',r.fails.length||r.steps!==730?'FAIL':'PASS',r.fails[0]||`${r.steps} steps, raw`]);}
 const h=historicalFiles(null),hdir=path.join(tmp,'uihist');for(const f of [...FILES,'locales/en.js']){fs.mkdirSync(path.dirname(path.join(hdir,f)),{recursive:true});fs.writeFileSync(path.join(hdir,f),h[f]);}
 {const r=await check(hdir,base,'historical');rows.push(['historical positive: byte-exact UI_HIST copy in another directory',r.fails.length||r.steps!==730?'FAIL':'PASS',r.fails[0]||`${r.steps} steps, raw`]);}
 {const r=await check(root,base,'current');rows.push(['current positive: the candidate',r.fails.length||r.steps!==730?'FAIL':'PASS',r.fails[0]||`${r.steps} steps, raw differing ${r.info.rawDiff} (status mapping)`]);}
 // the allowance sets: historical exactly main 72f3afb, current = historical + exactly the two UI-06 labels in game.js
 {let main=null;try{const src=execFileSync('git',['-C',path.join(__dirname,'..'),'show','72f3afb36450a09c767b0d60980b5873e8803bfa:scripts/check-ru-preservation.cjs'],{encoding:'utf8',maxBuffer:64<<20});
   const a=src.indexOf('const ALLOWED_NEW={'),b=src.indexOf('\n};',a);main=vm.runInNewContext('('+src.slice(a+'const ALLOWED_NEW='.length,b+2)+')');}catch(e){main=null;}
  const same=main&&JSON.stringify(main)===JSON.stringify(ALLOWED_NEW);
  const hist=allowedFor('historical'),cur=allowedFor('current');
  const extra=FILES.flatMap(f=>cur[f].filter(e=>!hist[f].some(x=>x[0]===e[0]&&x[1]===e[1])).map(e=>f+': «'+e[0]+'» '+e[1]+'×'));
  const ok2=extra.length===2&&extra.includes('game.js: «Посмотреть игровой стол» 1×')&&extra.includes('game.js: «Вернуться к выбору» 1×')&&FILES.every(f=>cur[f].length===hist[f].length+(f==='game.js'?2:0));
  rows.push(['allowance: historical = ALLOWED_NEW of main 72f3afb (byte-for-byte as JSON)',same?'PASS':'FAIL',same?`${Object.values(hist).reduce((a,l)=>a+l.length,0)} entries`:'differs from main']);
  rows.push(['allowance: current = historical + exactly the two UI-06 labels, game.js, once each',ok2?'PASS':'FAIL',extra.join('; ')]);}
 // negatives
 const neg=(name,ok,msg)=>rows.push([name,ok?'DETECTED':'FAIL',msg||'not detected']);
 {const d=path.join(tmp,'uihist-ui06');fs.cpSync(hdir,d,{recursive:true});const g=path.join(d,'game.js');fs.appendFileSync(g,"\nconst __ui06=['Посмотреть игровой стол','Вернуться к выбору'];\n");
  const e=await err(()=>check(d,base,'historical'));neg('historical: UI_HIST copy with the UI-06 labels added',e&&/is not the UI_HIST/.test(e),e);}
 {const e=await err(()=>check(root,base,'historical'));neg('historical: the current candidate root passed as UI_HIST',e&&/is not the UI_HIST/.test(e),e);}
 {const d=path.join(tmp,'uihist-noen');fs.cpSync(hdir,d,{recursive:true});fs.rmSync(path.join(d,'locales/en.js'));const e=await err(()=>check(d,base,'historical'));neg('historical: UI_HIST copy missing locales/en.js',e&&/is not the UI_HIST/.test(e),e);}
 {const d=path.join(tmp,'base-mod');fs.mkdirSync(d,{recursive:true});for(const f of FILES)fs.writeFileSync(path.join(d,f),base[f]);fs.appendFileSync(path.join(d,'game.js'),'\n');const e=await err(()=>readBase(root,d));neg('pinned base modified (--base-dir copy)',e&&/is not the pinned/.test(e),e);}
 {const r=layer1(base,h,'current');const two=r.fails.length===2&&r.fails.every(f=>/(Посмотреть игровой стол|Вернуться к выбору)» expected 1×, found 0×/.test(f));neg('pre-split allowance: the current allowance applied to UI_HIST fails on exactly the two labels',two,r.fails.join(' || '));}
 // real CLI invocations (exit codes as before the split)
 const cli=(args,env)=>spawnSync(process.execPath,[me,...args],{encoding:'utf8',env:{...process.env,...(env||{})},maxBuffer:64<<20});
 {const r=cli([root]);rows.push(['CLI: current on the candidate',r.status===0&&/CURRENT MODE/.test(r.stdout)?'PASS':'FAIL','exit '+r.status]);}
 {const r=cli(['--historical']);rows.push(['CLI: --historical (git objects)',r.status===0&&/HISTORICAL MODE/.test(r.stdout)?'PASS':'FAIL','exit '+r.status]);}
 {const r=cli(['--historical',root]);neg('CLI: --historical with the candidate root (no bypass of the current check)',r.status===2&&/INTEGRITY FAIL/.test(r.stderr),'exit '+r.status+': '+(r.stderr.split('\n')[0]||''));}
 {const d=path.join(tmp,'cand-nolabels');fs.mkdirSync(path.join(d,'locales'),{recursive:true});for(const f of [...FILES,'locales/en.js'])fs.copyFileSync(path.join(root,f),path.join(d,f));
  const g=path.join(d,'game.js');fs.writeFileSync(g,fs.readFileSync(g,'utf8').replace("tx('choice.viewBoard','Посмотреть игровой стол')","tx('choice.viewBoard','View game board')").replace("tx('choice.back','Вернуться к выбору')","tx('choice.back','Return to selection')"));
  const r=cli([d,'--base-dir='+path.join(tmp,'base-ok')],{});neg('CLI: current on a copy without the labels',r.status===1&&/Посмотреть игровой стол» expected 1×, found 0×/.test(r.stderr),'exit '+r.status);}
 {const s=path.join(tmp,'noref');fs.mkdirSync(path.join(s,'scripts'),{recursive:true});for(const f of fs.readdirSync(__dirname))if(/\.cjs$/.test(f))fs.copyFileSync(path.join(__dirname,f),path.join(s,'scripts',f));
  execFileSync('git',['init','-q',s]);const r=spawnSync(process.execPath,[path.join(s,'scripts/check-ru-preservation.cjs'),'--historical','--base-dir='+path.join(tmp,'base-ok')],{encoding:'utf8'});
  neg('CLI: UI_HIST ref missing from the git objects',r.status===2&&/not available in git objects/.test(r.stderr),'exit '+r.status+': '+(r.stderr.split('\n')[0]||''));}
}
async function controls(root,base){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ru-preservation-'));const rows=[];
 const copy=dir=>{fs.mkdirSync(path.join(dir,'locales'),{recursive:true});for(const f of [...FILES,'locales/en.js'])fs.copyFileSync(path.join(root,f),path.join(dir,f));};
 try{
  {const d=path.join(tmp,'base-ok');fs.mkdirSync(d,{recursive:true});for(const f of FILES)fs.writeFileSync(path.join(d,f),base[f]);}
  const pos=path.join(tmp,'positive');copy(pos);const p=await check(pos,base);
  rows.push(['positive: unmodified copy in another directory',p.fails.length?'FAIL':'PASS',p.fails.length?p.fails[0]:`${p.steps} steps`]);
  await modeControls(root,base,tmp,rows);
  for(const [name,file,from,to,reasons] of CONTROLS){
   const dir=path.join(tmp,'m'+rows.length);copy(dir);const fp=path.join(dir,file),text=fs.readFileSync(fp,'utf8');
   const n=text.split(from).length-1;if(n!==1){rows.push([name,'FAIL',`mutation anchor found ${n}× in ${file}`]);continue;}
   fs.writeFileSync(fp,text.replace(from,()=>to));
   const r=await check(dir,base);const missing=reasons.filter(s=>!r.fails.some(f=>f.includes(s)));
   rows.push([name,r.fails.length&&!missing.length?'DETECTED':'FAIL',r.fails.length?(missing.length?'missing reason: '+missing.join(' | ')+' — got: '+r.fails[0]:r.fails.slice(0,2).join(' || ')):'mutation passed']);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
 console.log('| Control | Result | Reason |\n|---|---|---|');for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${r[2].replace(/\|/g,'\\|').slice(0,300)} |`);
 const bad=rows.filter((r,i)=>i===0||/^(historical positive|current positive|allowance|CLI: current on the candidate|CLI: --historical \(git)/.test(r[0])?r[1]!=='PASS':r[1]!=='DETECTED');
 if(bad.length){console.error(`FAIL: ${bad.length} control(s) not as expected`);process.exit(1);}
 console.log(`PASS: positive control and ${CONTROLS.length}/${CONTROLS.length} mutations detected for the stated reasons; mode controls ${rows.length-1-CONTROLS.length} as expected (historical/current, allowance, CLI)`);
}
module.exports={check,readBase,allowedFor,ALLOWED_NEW,ALLOWED_NEW_CURRENT,layer2,mapStep,context,makeDom,target,session,historicalFiles,BASE,UI_HIST,FILES};
if(require.main===module)(async()=>{
 const args=process.argv.slice(2),rootArg=args.find(a=>!a.startsWith('--')),root=path.resolve(rootArg||path.join(__dirname,'..'));
 const mode=args.includes('--historical')?'historical':'current';
 const baseDir=(args.find(a=>a.startsWith('--base-dir='))||'').slice(11)||null;
 const base=readBase(root,baseDir);
 if(args.includes('--controls'))return controls(root,base);
 let r;try{r=await check(mode==='historical'?(rootArg?root:null):root,base,mode);}catch(e){console.error('INTEGRITY FAIL: '+e.message);process.exit(2);}
 const how=mode==='historical'?`HISTORICAL MODE (UI_HIST ${UI_HIST.slice(0,7)}, raw)`:`CURRENT MODE (${root}; raw differing steps ${r.info.rawDiff}, authorised status fragments mapped: own ${r.info.mapped.own}, foe ${r.info.mapped.foe}, off ${r.info.mapped.off})`;
 if(r.fails.length){console.error(`FAIL [${how}]: Russian text differs from main ${BASE.slice(0,7)} (${r.fails.length}):\n- `+r.fails.join('\n- '));process.exit(1);}
 console.log(how);
 const seg=Object.entries(r.stats).map(([f,s])=>`${f} ${s.segments}/${s.distinct}`).join(', ');
 console.log(`PASS: Russian texts preserved against main ${BASE.slice(0,7)} (pinned SHA-256): layer 1 historical segments/distinct ${seg}, plus ${Object.values(allowedFor(mode)).reduce((a,l)=>a+l.reduce((x,e)=>x+e[1],0),0)} allowed new copies (${mode} allowance); layer 2 ${r.steps} rendered steps (3 heroes × 2 current configurations) identical to main${mode==='current'?(r.info.rawDiff?` after the authorised status mapping (${r.info.rawDiff} raw steps differ — not a historical PASS)`:' (raw identical)'):' (raw, historical mode)'}`);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
