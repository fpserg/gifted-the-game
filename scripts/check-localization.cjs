#!/usr/bin/env node
// #77 Localization RU/EN, package L1a. No dependencies; the real game.js, tutorial.js and locales/en.js.
//  1. Resources: every message key used in the code has an English template and every English key is used;
//     cards, locations, heroes, AI names and the lesson texts are complete by stable id; no Cyrillic in English.
//  2. Parameters: the {names} of every English template are exactly the parameters its call sites pass;
//     count messages have the plural categories of English (one, other).
//  3. Rules: the numbers of every card and location text are the same in Russian and English, and each of them
//     is in the rules that implement the card (its functions, its Astromancer choice step, or a listed source).
//  4. Language choice: saved manual choice > supported device language > English; no device language (Node, test
//     stubs) and no resource -> Russian; detection never writes to storage; the settings screen switches the
//     language, saves it, and the saved choice wins on the next start.
//  5. English screens: splash, settings, hero choice, library, matches of every hero to the result (the human
//     seat played by the AI, Astromancer choices answered on screen), hints, menu dialog, the whole lesson:
//     no Cyrillic outside the language names, no unfilled {parameter}; message coverage is reported.
//  6. Resource independence: on a Russian device every screen of the SAME code is identical with and without the
//     English resource. This does not prove that Russian is preserved against main: that is
//     scripts/check-ru-preservation.cjs (fixed historical main 7934730) together with the B0 baseline.
//  7. Invariance: Russian and English matches (Novice, Tactician, Strategist; every hero) and the lesson give
//     the same actions, states, random draws, AI decisions and outcomes; only the log language differs.
// Usage: node scripts/check-localization.cjs [root]   (exit 1 on failure)
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const ROOT=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const GAME=read('game.js'),TUT=read('tutorial.js');
assert(fs.existsSync(path.join(ROOT,'locales/en.js')),'locales/en.js is missing');
const EN_SRC=read('locales/en.js');
const CYR=/[А-Яа-яЁё]/;
let checks=0;const ok=(c,m)=>{checks++;assert(c,m);};

// ---------- a fake DOM (like the B0 harness), optionally with selector lookup ----------
function makeDom({selectors=false}={}){
 const all=[];let created=0;
 const element=key=>{const e={_key:key,_cls:new Set(),_attr:{},innerHTML:'',textContent:'',hidden:false,disabled:false,value:'',style:{},dataset:{},scrollTop:0,scrollLeft:0,
   children:[],addEventListener(){},removeEventListener(){},setAttribute(k,v){e._attr[k]=String(v);},removeAttribute(k){delete e._attr[k];},getAttribute:k=>e._attr[k]??null,
   querySelector:()=>element(`${key}>q${created++}`),querySelectorAll:()=>[],closest:()=>null,append(...c){e.children.push(...c);},appendChild(c){e.children.push(c);return c;},
   remove(){e._removed=true;},cloneNode:()=>element(`${key}>clone${created++}`),focus(){},scrollIntoView(){},scrollTo(){},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100,right:100,bottom:100}),
   setPointerCapture(){},releasePointerCapture(){},contains:()=>false,matches:()=>false};
  e.classList={add:(...x)=>x.forEach(c=>e._cls.add(c)),remove:(...x)=>x.forEach(c=>e._cls.delete(c)),contains:c=>e._cls.has(c),toggle:(c,f)=>{const on=f===undefined?!e._cls.has(c):!!f;on?e._cls.add(c):e._cls.delete(c);return on;}};
  all.push(e);return e;};
 const byId=new Map(),getElementById=id=>{if(!byId.has(id))byId.set(id,element('#'+id));return byId.get(id);};
 const listeners=[];
 const document={getElementById,querySelectorAll:()=>[],querySelector:()=>null,body:element('body'),createElement:t=>element(`<${t}>${created++}`),elementFromPoint:()=>null,addEventListener:(t,f)=>listeners.push([t,f])};
 if(selectors){// static page lookups (#id and "#id .class") for the language tests
  const sel=new Map();document.documentElement={lang:'ru'};
  document.querySelector=s=>{if(/^#[\w-]+$/.test(s))return getElementById(s.slice(1));if(!sel.has(s))sel.set(s,element('sel:'+s));return sel.get(s);};
  document._langButtons=[];
  document.querySelectorAll=s=>s==='.lang-option'?(document._langButtons=langOptions(getElementById('ovbox').innerHTML).map(code=>({dataset:{lang:code},onclick:null,_code:code}))):[];
 }
 const snapshot=()=>all.filter(e=>!e._removed).map(e=>[e._key,e.innerHTML,e.textContent,[...e._cls].sort().join(' '),e.hidden,e.disabled,JSON.stringify(e.style),JSON.stringify(e._attr)]);
 return {document,snapshot,all,listeners,getElementById};
}
const langOptions=html=>[...html.matchAll(/data-lang="([\w-]+)"/g)].map(m=>m[1]);
function context({seed=1,navigator={},storage={},withEn=true,dom=true,selectors=false,math}={}){
 const d=dom?makeDom({selectors}):null,timers=[];let x=seed>>>0,draws=0,clock=1764000000000;
 const m=math||Object.create(Math);if(!math)m.random=()=>{draws++;return (x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296;};
 const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[clock]));}static now(){return clock+=16;}};
 const g={console,Math:m,Date:FakeDate,performance:{now:()=>clock},Promise,setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},
  requestAnimationFrame:fn=>{timers.push(fn);return timers.length;},
  localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=String(v);},removeItem:k=>{delete storage[k];}},Intl};
 if(navigator!==null)g.navigator=navigator;
 if(dom)Object.assign(g,{document:d.document,location:{href:'about:blank'},window:{addEventListener(){},matchMedia:()=>({matches:false}),innerWidth:390,innerHeight:844}});
 const ctx=vm.createContext(g);
 vm.runInContext((withEn?EN_SRC+'\n':'')+TUT+'\n'+GAME,ctx);
 const run=s=>vm.runInContext(s,ctx);
 const flush=()=>{for(let i=0;i<50&&timers.length;i++)timers.splice(0).forEach(fn=>fn());};
 const settle=async(expr,onChoice)=>{let done=false,err=null;Promise.resolve(run(expr)).then(()=>{done=true;},e=>{err=e;done=true;});
  for(let i=0;i<20000&&!done;i++){await new Promise(r=>setImmediate(r));flush();
   if(!done&&dom&&run('!!astroChoice')){onChoice&&onChoice();run("finishAstroChoice(astroChoice.kind==='lane'?astroChoice.lanes[0]:astroChoice.cards[0])");}}
  if(err)throw err;if(!done)throw Error('game promise did not settle: '+expr);};
 return {run,flush,settle,dom:d,storage,draws:()=>draws,rng:()=>x};
}

// ---------- 1. resources ----------
const EN=(()=>{const c=vm.createContext({});vm.runInContext(EN_SRC,c);return vm.runInContext('GIFTED_LOCALES.en',c);})();
const probe=context({dom:false,navigator:null});
const ids=JSON.parse(probe.run(`JSON.stringify({cards:CARDS.map(c=>c.id),locs:LOCS.map(l=>l.id),factions:Object.keys(FACTIONS),
 ai:Object.keys(AI_STRATEGIES),tutorial:{titles:tutorialScenario.titles.length,lessons:tutorialScenario.lessons.length,reviews:tutorialScenario.reviews.length}})`));
const sameSet=(a,b,what)=>{const A=[...a].sort(),B=[...b].sort();ok(JSON.stringify(A)===JSON.stringify(B),`${what}: ${JSON.stringify(A.filter(x=>!B.includes(x)))} missing in English, ${JSON.stringify(B.filter(x=>!A.includes(x)))} unknown`);};
sameSet(ids.cards,Object.keys(EN.cards),'cards');sameSet(ids.locs,Object.keys(EN.locs),'locations');sameSet(ids.factions,Object.keys(EN.factions),'heroes');
ok(ids.ai.length===3,'three registered AI strategies');sameSet(ids.ai,Object.keys(EN.ai),'AI names');
for(const g of ['cards','locs'])for(const [id,e] of Object.entries(EN[g]))ok(typeof e.name==='string'&&e.name&&typeof e.text==='string'&&e.text,`${g}.${id}: name and text`);
for(const [id,e] of Object.entries(EN.factions))ok(e.name&&e.desc,`factions.${id}: name and desc`);
for(const [k,n] of Object.entries(ids.tutorial))ok(Array.isArray(EN.tutorial[k])&&EN.tutorial[k].length===n&&EN.tutorial[k].every(s=>typeof s==='string'&&s),`tutorial.${k}: ${n} texts`);
// Every string value of the resource, except the name of the language itself.
const enValues=[];(function walk(v,at){if(typeof v==='string'){if(at!=='label')enValues.push([at,v]);}else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))walk(x,at?at+'.'+k:k);})(EN,'');
for(const [at,v] of enValues)ok(!CYR.test(v),`Cyrillic in English ${at}: ${v}`);

// Message keys at call sites: tx(key, russian, params) / txn(key, russian, n, params), parsed with a scanner
// that understands strings, template literals and nesting.
function callSites(src,fn){
 const out=[];const re=new RegExp(`(?<![\\w$.])${fn}\\(`,'g');let m;
 while((m=re.exec(src))){if(/function\s+$/.test(src.slice(Math.max(0,m.index-12),m.index)))continue;
  const args=[];let i=m.index+m[0].length,start=i,depth=0;const stack=[];
  for(;i<src.length;i++){const ch=src[i];
   if(stack.length&&stack[stack.length-1]!=='${'){const q=stack[stack.length-1];
    if(ch==='\\'){i++;continue;}
    if(q==='`'&&ch==='$'&&src[i+1]==='{'){stack.push('${');i++;continue;}
    if(ch===q)stack.pop();continue;}
   if(ch==="'"||ch==='"'||ch==='`'){stack.push(ch);continue;}
   if(ch==='('||ch==='['||ch==='{'){if(ch==='{'&&stack[stack.length-1]==='${')stack.push('{');else depth++;continue;}
   if(ch==='}'&&stack.length&&(stack[stack.length-1]==='${'||stack[stack.length-1]==='{')){stack.pop();continue;}
   if(ch===')'||ch===']'||ch==='}'){if(depth===0&&ch===')'){args.push(src.slice(start,i).trim());break;}depth--;continue;}
   if(ch===','&&depth===0&&!stack.length){args.push(src.slice(start,i).trim());start=i+1;}}
  out.push({args,at:m.index});}
 return out;
}
const paramKeys=obj=>{if(!obj)return [];assert(/^\{[\s\S]*\}$/.test(obj),'parameters must be an object literal: '+obj);
 const inner=obj.slice(1,-1),parts=callSites('f('+inner.replace(/\n/g,' ')+')','f')[0].args;
 return parts.filter(Boolean).map(p=>{const mm=/^([\w$]+)\s*(:|$)/.exec(p)||/^\.\.\.([\w$]+)$/.exec(p);assert(mm,'parameter '+p);return mm[1];}).sort();};
const sites=[];
const noComments=t=>t.replace(/^\s*\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'');
for(const [file,src] of [['game.js',noComments(GAME)],['tutorial.js',noComments(TUT)]]){
 for(const s of callSites(src,'tx')){const keys=[...s.args[0].replace(/[!=]==\s*'[^']*'/g,'').matchAll(/'([\w.]+)'/g)].map(m=>m[1]);
  if(/^CHOICE_TITLES\[c\.title\]$/.test(s.args[0]))continue;// the choice-title table, checked below
  ok(keys.length&&/^(?:'[\w.]+'|[\w.'=?:\s]+)$/.test(s.args[0]),`${file}: tx key must be literal(s): ${s.args[0]}`);
  ok(s.args.length>=2&&s.args.length<=3,`${file}: tx(${s.args[0]}) arguments`);
  for(const k of keys)sites.push({file,key:k,params:paramKeys(s.args[2]),plural:false,ru:s.args[1]});}
 for(const s of callSites(src,'txn')){const k=/^'([\w.]+)'$/.exec(s.args[0]);ok(k,`${file}: txn key literal`);
  sites.push({file,key:k[1],params:[...paramKeys(s.args[3]),'n'].sort(),plural:true,ru:s.args[1]});}
}
// Choice titles map the engine's Russian titles to keys (game.js CHOICE_TITLES and the Wheel of Fortune step).
const titles=/const CHOICE_TITLES=\{([\s\S]*?)\};/.exec(GAME);ok(titles,'CHOICE_TITLES table');
for(const m of titles[1].matchAll(/'([^']+)':'([\w.]+)'/g)){ok(GAME.includes(`title:'${m[1]}'`),`choice title used by the engine: ${m[1]}`);sites.push({file:'game.js',key:m[2],params:[],plural:false});}
ok(GAME.includes("tx('choice.a9',c.title,{loc:locName(L)})")&&GAME.includes('title:`Колесо судьбы: выбери карту в локации «${loc(lane).name}»`'),'Wheel of Fortune choice title');
const engineTitles=[...GAME.matchAll(/yield \{kind:'\w+',effect:id,title:('[^']+'|`[^`]+`)/g)].length;
ok(engineTitles===7,`7 Astromancer choice titles in the engine (found ${engineTitles})`);
const usedKeys=new Set(sites.map(s=>s.key)),enKeys=Object.keys(EN.strings);
sameSet([...usedKeys],enKeys,'message keys');
const holes=s=>[...new Set([...s.matchAll(/\{(\w+)\}/g)].map(m=>m[1]))].sort();
for(const s of sites){const t=EN.strings[s.key];
 if(s.plural){ok(t&&typeof t==='object'&&typeof t.one==='string'&&typeof t.other==='string',`${s.key}: plural forms one/other`);
  for(const f of Object.values(t))ok(JSON.stringify(holes(f))===JSON.stringify(s.params),`${s.key}: parameters ${JSON.stringify(holes(f))} vs call ${JSON.stringify(s.params)}`);}
 else{ok(typeof t==='string',`${s.key}: a string template`);ok(JSON.stringify(holes(t))===JSON.stringify(s.params),`${s.key} (${s.file}): parameters ${JSON.stringify(holes(t))} vs call ${JSON.stringify(s.params)}`);}
 if(s.ru&&/^'/.test(s.ru))ok(CYR.test(s.ru)||/^'[^']*'$/.test(s.ru),`${s.key}: Russian source`);}
// The same key always gets the same parameters.
for(const k of usedKeys){const ps=new Set(sites.filter(s=>s.key===k).map(s=>JSON.stringify(s.params)));ok(ps.size===1,`${k}: different parameters at call sites`);}

// ---------- 3. numbers of card and location texts vs the rules ----------
const RU_DATA=JSON.parse(probe.run('JSON.stringify({cards:CARDS.map(c=>({id:c.id,text:c.text,src:[c.onReveal,c.endTurn,c.ongoing].filter(Boolean).map(String).join("\\n")})),locs:LOCS.map(l=>({id:l.id,text:l.text,src:[l.onPlay,l.endTurn,l.mod,l.canPlay].filter(Boolean).map(String).join("\\n")+(l.cap?"\\ncap:"+l.cap:"")}))})'));
const WORDS={one:1,two:2,three:3,'одну':1,'одной':1,'трёх':3};
const numbersOf=t=>[...t.matchAll(/\d+|\b(one|two|three)\b|(?<![А-Яа-яЁё])(одну|одной|трёх)(?![А-Яа-яЁё])/gi)].map(m=>m[1]||m[2]?WORDS[(m[1]||m[2]).toLowerCase()]:+m[0]).sort((a,b)=>a-b);
const astroStep=id=>{const i=GAME.indexOf(`if(id==='${id}'`);if(i<0)return '';const j=GAME.indexOf('\n if(id===',i+5);return GAME.slice(i,j<0?GAME.indexOf('\n}',i):j);};
const LUCK=/function luck\(o\)\{[^}]*\}/.exec(GAME)[0];
// Numbers that are not literals of the card's own functions, with their source in the rules.
const RULE_SOURCES={k6:/const tr=G\.trap\[c\.lane\];[^\n]*/.exec(GAME)[0],a2:'G.discount[c.owner]=1',a3:'G.surcharge[f]=1',well:LUCK.replace('.5','50'),observatory:'cost<=2 (the lowest card cost is 1): c.def.cost<=2?2:0',a10:'const n=3',fog:'turn<=4',
 a9:'one card per other location: a single yield of 1 target per lane',a12:'one card: a single optional yield of 1 source'};
for(const [group,list] of [['cards',RU_DATA.cards],['locs',RU_DATA.locs]])for(const d of list){
 const ru=numbersOf(d.text),en=numbersOf(EN[group][d.id].text);
 ok(JSON.stringify(ru)===JSON.stringify(en),`${d.id}: numbers RU ${JSON.stringify(ru)} vs EN ${JSON.stringify(en)}`);
 const rules=d.src+'\n'+astroStep(d.id)+'\n'+(RULE_SOURCES[d.id]||'');
 for(const n of ru)ok(new RegExp(`(?<![\\w.])-?${n}(?![\\w])`).test(rules)||(d.id==='observatory'&&n===1),`${d.id}: ${n} in the text is not in its rules: ${rules.slice(0,160)}`);
}
// The library hides the leading type tag in both languages.
ok(new RegExp(EN.tagPrefix).test(EN.cards.e5.text)&&new RegExp(EN.tagPrefix).test(EN.cards.e10.text)&&!new RegExp(EN.tagPrefix).test(EN.cards.a10.text),'English type tag prefix');

// ---------- 4. language choice ----------
const langOf=(o)=>context({dom:false,...o}).run('LANG');
const cases=[
 [{navigator:null},'ru','no navigator (Node)'],[{navigator:{}},'ru','navigator without languages (B0 stub)'],
 [{navigator:{language:'ru-RU',languages:['ru-RU','en-US']}},'ru','Russian device'],
 [{navigator:{language:'en-US',languages:['en-US']}},'en','English device'],
 [{navigator:{language:'de-DE',languages:['de-DE','en-GB']}},'en','first supported device language'],
 [{navigator:{language:'uk-UA',languages:['uk-UA','ru-RU']}},'ru','unsupported first, Russian second'],
 [{navigator:{language:'de-DE',languages:['de-DE','fr-FR']}},'en','no supported device language: English'],
 [{navigator:{language:'en-US'},storage:{'gifted-lang':'ru'}},'ru','saved Russian beats an English device'],
 [{navigator:{language:'ru-RU'},storage:{'gifted-lang':'en'}},'en','saved English beats a Russian device'],
 [{navigator:{language:'ru-RU'},storage:{'gifted-lang':'xx'}},'ru','unknown saved value ignored'],
 [{navigator:{language:'en-US'},storage:{'gifted-lang':'toString'}},'en','prototype key as saved value ignored'],
 [{navigator:{language:'en-US'},withEn:false},'ru','English device without the resource: Russian'],
];
for(const [o,want,what] of cases){const storage=o.storage?{...o.storage}:{};const before=JSON.stringify(storage);
 ok(langOf({...o,storage})===want,`language choice: ${what} -> ${want}`);ok(JSON.stringify(storage)===before,`detection never writes to storage: ${what}`);}
{const c=context({navigator:{language:'ru-RU'},selectors:true});
 ok(c.run('LANG')==='ru'&&c.dom.document.documentElement.lang==='ru','Russian start');
 ok(c.dom.listeners.some(([t])=>t==='click'),'language button handler (delegated)');
 const click=c.dom.listeners.find(([t])=>t==='click')[1];
 click({target:{closest:s=>s==='#langBtn'?{}:null}});
 const html=c.dom.getElementById('ovbox').innerHTML;ok(/class="settings"/.test(html)&&langOptions(html).join()==='ru,en','settings screen lists the languages');
 ok(/Настройки/.test(html)&&/English/.test(html)&&/Русский/.test(html),'settings in Russian, language names in their own language');
 const pressLang=(cc,code)=>{const b=cc.dom.document._langButtons.find(x=>x._code===code);ok(b&&typeof b.onclick==='function','language option '+code);b.onclick();};
 pressLang(c,'en');
 ok(c.run('LANG')==='en'&&c.storage['gifted-lang']==='en','manual choice switches and saves the language');
 ok(c.dom.document.documentElement.lang==='en'&&c.dom.getElementById('menuBtn').textContent==='Menu'&&c.dom.getElementById('libBtn').textContent==='Cards'&&c.dom.getElementById('helpBtn')._attr['aria-label']==='Tutorial'&&c.dom.getElementById('end').textContent==='End turn','static page texts follow the language');
 ok(/Settings/.test(c.dom.getElementById('ovbox').innerHTML)&&!CYR.test(c.dom.getElementById('ovbox').innerHTML.replace('Русский','')),'settings re-rendered in English');
 c.run("$('settingsBack').onclick()");ok(c.dom.getElementById('ov')._cls.has('splash-overlay'),'back to the main menu');
 const again=context({navigator:{language:'ru-RU'},storage:c.storage,selectors:true});ok(again.run('LANG')==='en','the saved choice wins on the next start');
 again.run("heroPick()");again.dom.listeners.find(([t])=>t==='click')[1]({target:{closest:s=>s==='#langBtn'?{}:null}});
 pressLang(again,'ru');again.run("$('settingsBack').onclick()");
 ok(again.storage['gifted-lang']==='ru'&&/Выбери своего героя/.test(again.dom.getElementById('ovbox').innerHTML)&&again.dom.getElementById('menuBtn').textContent==='Меню','switch back to Russian from the hero choice');}
ok(/#ov\.splash-overlay #langBtn,#ovbox\.hero-box~#langBtn\{display:inline-flex\}/.test(read('styles.css')),'language button shown on the main menu and the hero choice only');
{const html=read('index.html');ok(/<script src="locales\/en\.js\?v=[\w-]+" defer><\/script>\s*<script src="tutorial\.js/.test(html),'English resource loads before the game');
 ok(/id="langBtn"/.test(html),'language button in the page');
 const sw=read('service-worker.js');const v=/src="(locales\/en\.js\?v=[\w-]+)"/.exec(html)[1];ok(sw.includes(`'./${v}'`),'English resource in the offline shell');}

// ---------- 5/6/7. screens and matches ----------
const visible=c=>c.dom.snapshot().map(([k,h,t,,, ,,a])=>[k,h,t,a].join('\u0001'));
const cyrillicOn=(c,where)=>{for(const line of visible(c)){const s=line.replace(/Русский/g,'');ok(!CYR.test(s),`${where}: Cyrillic on an English screen: ${line.slice(0,200)}`);ok(!/\{\w+\}/.test(s.replace(/\{[^{}]*:[^{}]*\}/g,'')),`${where}: unfilled parameter: ${line.slice(0,200)}`);}};
async function screens(c,{collect,hero,lesson=true}){
 const step=tag=>collect(tag);
 c.run('FAST=true');c.flush();step('splash');
 c.run('openSettings()');step('settings');c.run('splashScreen()');
 c.run(`pickedHero=${JSON.stringify(hero)};heroPick()`);step('pick');
 for(const tab of ['loc','eng','ast','kee']){c.run(`library(${JSON.stringify(tab)},'pick')`);step('lib-'+tab);}
 c.run('heroPick();startMatch(true);render()');c.flush();step('match');
 c.run("$('menuBtn').onclick&&$('menuBtn').onclick()");step('menu');c.run('closeOv();render()');
 c.run(`globalThis.__seen=globalThis.__seen||[];for(const d of CARDS){G.info=cardInfo(inst(d,'p'));render();__seen.push(JSON.stringify(document.getElementById('info').innerHTML));}`);
 for(let t=1;t<=6;t++){
  c.run("G.sel=G.hand.p[0]?G.hand.p[0].uid:null;render()");step('select');
  c.run("G.sel=null;setAiStrategy('p','tactician');aiPlan('p');render()");step('planned');
  await c.settle('endTurn()',()=>step('choice'));c.flush();step('turn');
  if(c.run("G.phase==='over'"))break;}
 c.flush();step('result');
 if(lesson){c.run('Tutorial.intro()');step('intro');c.run('Tutorial.start()');c.flush();step('lesson');
  for(let turn=1;turn<=6;turn++){
   c.run("globalThis.__t=G.hand.p.find(c=>c.def.id===Tutorial.round()[0]);G.sel=__t.uid;render()");step('l-select');
   c.run("place('p',__t,(Tutorial.round()[1]+1)%3);render()");step('l-wrong');
   c.run("place('p',__t,Tutorial.round()[1]);render()");step('l-place');
   if(turn===1){c.run('unplace(__t);render()');step('l-undo');c.run("place('p',__t,Tutorial.round()[1]);render()");}
   await c.settle('endTurn()');step('l-reveal');
   if(turn===6){c.run('Tutorial.exit()');step('l-exit');}
   c.run('Tutorial.next()');c.flush();step('l-next');}}
}
(async()=>{
 // 5. English screens (each hero), with message coverage.
 const hit=new Set();
 const track=c=>c.run('globalThis.__seen=[];globalThis.__hits=new Set();const __tx=tx;tx=(k,ru,p)=>{__hits.add(k);return __tx(k,ru,p);};const __txn=txn;txn=(k,ru,n,p)=>{__hits.add(k);return __txn(k,ru,n,p);};');
 const collectHits=c=>{for(const k of JSON.parse(c.run('JSON.stringify([...__hits])')))hit.add(k);};
 for(const [i,hero] of ['eng','ast','kee'].entries()){
  const c=context({seed:7100+i,navigator:{language:'en-US',languages:['en-US']}});ok(c.run('LANG')==='en','English device');
  track(c);
  await screens(c,{hero,collect:tag=>cyrillicOn(c,hero+' '+tag)});
  for(const s of JSON.parse(c.run('JSON.stringify(__seen)')))ok(!CYR.test(s),'card info in English: '+s.slice(0,120));
  ok(!CYR.test(c.run("logLines.join(' ')")),'English log');
  collectHits(c);
 }
 // Rare messages driven directly: every log line, lane state, choice title and hint in English.
 {const c=context({seed:3,navigator:{language:'en-US'}});
  track(c);c.run("FAST=true;newGame('ast');G.locs=LOCS.slice(0,3);G.locRev=[true,true,true];G.turn=3;render();globalThis.__s=[];globalThis.__log=[];const __say=say;say=t=>{__log.push(t);__say(t);};");
  c.run(`const mk=(id,o,l)=>{const x=inst(CARDS.find(d=>d.id===id),o);x.lane=l;x.revealed=true;G.board[l].push(x);return x;};
   const a=mk('a1','p',0),b=mk('k12','e',0);moveCard(a,1);destroy(b);
   G.trap[1].e=true;const t=mk('e1','p',1);t.revealed=false;revealCard(t);
   G.hand.e.push(inst(CARDS[0],'e'));const sp=mk('k3','p',2);sp.revealed=false;revealCard(sp);
   const gd=mk('a3','e',2);gd.revealed=false;revealCard(gd);mk('e2','p',0);
   for(const [id,l] of [['a5',0],['a7',0],['a9',2],['a12',2]]){const g=astroSteps({def:{id},owner:'p',lane:l});let r=g.next();while(!r.done)r=g.next(r.value.options[0]);}
   say(initiative()==='p'?'':'');revealOrder('p');`);
  c.run("say(tx('log.first.p','Твои карты раскрываются первыми'));say(tx('log.first.e','Карты врага раскрываются первыми'));");
  for(const l of JSON.parse(c.run('JSON.stringify(__log)')))ok(!CYR.test(l),'English log line: '+l);
  c.run("G.blockedUntil.p[0]=G.turn;G.blockedUntil.e[1]=G.turn;G.locDisabledUntil[2]=G.turn;G.surcharge.p=1;G.surchargeTurn.p=G.turn;render()");cyrillicOn(c,'lane states');
  c.run("G.locs[1]=null;G.locRev[1]=false;G.hand.p=[];render()");cyrillicOn(c,'unknown lane, empty hand');
  c.run(`const card=inst(CARDS.find(d=>d.id==='e1'),'p');card.lane=0;card.revealed=true;G.board[0].push(card);
   for(const [k,titles] of [['lane',['Лунная сова: выбери локацию для блока','Галактика: выбери правило для отключения','Сверхновая: выбери новую локацию']],['list-card',['Астромантка: выбери карту','Астромантка: выбери карту соперника для сброса']],['board-card',['Сверхновая: выбери свою карту для перемещения','Колесо судьбы: выбери карту в локации «'+G.locs[0].name+'»']]])
    for(const title of titles){astroChoice={kind:k,title,cards:[card],lanes:[0],optional:true,resolve(){}};render();__s.push(document.getElementById('info').innerHTML);}
   astroChoice=null;`);
  c.run(`tutorialActive=true;G.hand.p=[inst(CARDS[0],'p')];for(const [ph,st,sel] of [['over',0,0],['reveal',0,0],['plan',4,0],['plan',2,0],['plan',3,0],['plan',0,1],['plan',0,0]]){G.phase=ph;tutorialStep=st;G.sel=sel?G.hand.p[0].uid:null;renderCoach();__s.push(document.getElementById('coach').innerHTML);}
   G.hand.p=[];renderCoach();__s.push(document.getElementById('coach').innerHTML);`);
  for(const s of JSON.parse(c.run('JSON.stringify(__s)')))ok(!CYR.test(s)&&!/\{\w+\}/.test(s),'English choice/hint: '+s.slice(0,160));
  collectHits(c);}
 const notHit=enKeys.filter(k=>!hit.has(k));
 // 6. Resource independence (same code with and without the English resource; preservation vs main: check-ru-preservation).
 for(const [i,hero] of ['eng','ast','kee'].entries()){
  const snaps=[];
  for(const withEn of [true,false]){const c=context({seed:8100+i,navigator:{language:'ru-RU',languages:['ru-RU']},withEn});const out=[];
   await screens(c,{hero,collect:tag=>tag==='settings'||out.push(tag+'|'+JSON.stringify([c.run('JSON.stringify(G)'),c.dom.snapshot(),c.storage,c.rng()]))});snaps.push(out);}
  ok(snaps[0].length>20&&JSON.stringify(snaps[0])===JSON.stringify(snaps[1]),`${hero}: Russian screens identical with and without the English resource`);
 }
 // 7. Invariance: the same seeded matches in Russian and English (no DOM, as in the simulations).
 const match=async(lang,seed,hero,pAi,eAi)=>{const c=context({seed,dom:false,navigator:lang==='en'?{language:'en-US'}:null});ok(c.run('LANG')===lang,'match language '+lang);
  const states=[];const res=await c.run(`(async()=>{FAST=true;setAiStrategy('p',${JSON.stringify(pAi)});setAiStrategy('e',${JSON.stringify(eAi)});newGame(${JSON.stringify(hero)});const st=[];
   while(G.phase!=='over'){aiPlan('p');st.push(JSON.stringify(G));await endTurn();st.push(JSON.stringify(G));}
   return JSON.stringify({st,result:G.result,log:logLines.length});})()`);
  const r=JSON.parse(res);return {states:r.st,result:r.result,log:r.log,draws:c.draws(),rng:c.rng()};};
 let games=0;
 for(const [pAi,eAi,n] of [['novice','novice',6],['tactician','novice',6],['tactician','tactician',3],['strategist','tactician',2]])
  for(let i=0;i<n;i++){const hero=['eng','ast','kee'][i%3],seed=9000+games*31;
   const ru=await match('ru',seed,hero,pAi,eAi),en=await match('en',seed,hero,pAi,eAi);games++;
   ok(ru.states.length>0&&JSON.stringify(ru.states)===JSON.stringify(en.states),`${pAi} vs ${eAi} (${hero}, seed ${seed}): states differ RU/EN`);
   ok(ru.result===en.result&&ru.draws===en.draws&&ru.rng===en.rng&&ru.log===en.log,`${pAi} vs ${eAi} (${hero}): outcome, draws or RNG differ RU/EN`);}
 {const lessons=[];for(const lang of ['ru','en']){const c=context({seed:5,navigator:lang==='en'?{language:'en-US'}:{language:'ru-RU'}});const st=[];
   c.run('FAST=true;Tutorial.start()');c.flush();
   for(let t=1;t<=6;t++){c.run("globalThis.__t=G.hand.p.find(c=>c.def.id===Tutorial.round()[0]);place('p',__t,Tutorial.round()[1])");if(t===1)c.run("unplace(__t);place('p',__t,Tutorial.round()[1])");await c.settle('endTurn()');st.push(c.run('JSON.stringify([G,tutorialState.history,tutorialState.step])'));c.run('Tutorial.next()');c.flush();}
   lessons.push(JSON.stringify([st,c.run('G.result'),c.draws(),c.storage.tutorialCompleted]));}
  ok(lessons[0]===lessons[1],'lesson identical in Russian and English');}
 console.log(`PASS: localization L1a (${checks} checks): ${usedKeys.size} message keys at ${sites.length} call sites = English keys, parameters match; ${ids.cards.length} cards, ${ids.locs.length} locations, ${ids.factions.length} heroes, ${ids.ai.length} AI names, ${Object.values(ids.tutorial).reduce((a,b)=>a+b)} lesson texts complete; card/location numbers RU = EN = rules; ${cases.length} language-choice cases, manual switch saved and restored; English screens of 3 heroes, matches, choices, hints and the lesson without Cyrillic (runtime coverage ${enKeys.length-notHit.length}/${enKeys.length} keys${notHit.length?'; driven only statically: '+notHit.join(', '):''}); Russian screens of this code identical with and without the English resource (preservation vs main: check-ru-preservation); ${games} seeded matches and the lesson identical RU/EN (states, RNG draws, AI, outcomes)`);
})().catch(e=>{console.error('FAIL: '+(e&&e.stack||e));process.exit(1);});
