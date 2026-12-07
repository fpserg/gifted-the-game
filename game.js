const HAS_DOM=typeof document!=='undefined';
/* ================= ЯЗЫК (i18n, #77 L1a) ================= */
// Russian is the source language: its strings stay in place next to stable ids and message keys, so the
// Russian game is byte-identical. Every other language is a separate resource (locales/<code>.js registers
// itself in GIFTED_LOCALES before this file); adding one needs no engine or screen change. Text never feeds
// the rules, the RNG or the AI: they work on ids, and the Russian choice titles the AI reads stay as they are.
// Language: the saved manual choice > the first supported device language > English; without any device
// language (Node, test stubs) the source language. Detection never writes to storage.
const LANG_KEY='gifted-lang';
const LOCALES=typeof GIFTED_LOCALES==='object'&&GIFTED_LOCALES?GIFTED_LOCALES:{};
const langSupported=code=>code==='ru'||(typeof code==='string'&&/^[a-z]{2,3}$/.test(code)&&!!LOCALES[code]&&typeof LOCALES[code].strings==='object');
let LANG='ru',LOCALE=null;
function detectLang(){
 let saved=null;try{saved=typeof localStorage==='object'&&localStorage?localStorage.getItem(LANG_KEY):null;}catch{}
 if(langSupported(saved))return saved;
 const nav=typeof navigator==='object'&&navigator?navigator:null;
 const device=nav?[...(Array.isArray(nav.languages)?nav.languages:[]),nav.language].filter(x=>typeof x==='string'&&x):[];
 if(!device.length)return 'ru';
 for(const tag of device){const code=tag.toLowerCase().split('-')[0];if(langSupported(code))return code;}
 return langSupported('en')?'en':'ru';
}
function setLang(code,save){
 if(!langSupported(code))return false;
 LANG=code;LOCALE=code==='ru'?null:LOCALES[code];
 if(save)try{localStorage.setItem(LANG_KEY,code);}catch{}
 return true;
}
setLang(detectLang(),false);
// tx(key, russian, params): the Russian text as written in place, or the current language's template with
// {name} parameters filled in. A missing translation falls back to Russian (the completeness check forbids it).
const fillText=(s,params)=>params?s.replace(/\{(\w+)\}/g,(m,k)=>params[k]===undefined?m:String(params[k])):s;
function tx(key,ru,params){const s=LOCALE&&LOCALE.strings[key];return typeof s==='string'?fillText(s,params):ru;}
// Names and texts of cards, locations and heroes by stable id.
const textOf=(group,id,field,ru)=>{const g=LOCALE&&LOCALE[group],e=g&&g[id];return e&&typeof e[field]==='string'?e[field]:ru;};
const cardName=d=>textOf('cards',d.id,'name',d.name);
const cardText=d=>textOf('cards',d.id,'text',d.text);
const locName=L=>textOf('locs',L.id,'name',L.name);
const locText=L=>textOf('locs',L.id,'text',L.text);
const facName=k=>textOf('factions',k,'name',FACTIONS[k].name);
const facDesc=k=>textOf('factions',k,'desc',FACTIONS[k].desc);
/* ================= ДАННЫЕ ================= */
const FACTIONS={
 eng:{name:'Инженер',icon:'👩‍🔧',color:'#f59e0b',desc:'Артефакты и усиления: строй лавину бонусов в одной локации.'},
 ast:{name:'Астромантка',icon:'🧙‍♀️',color:'#8b5cf6',desc:'Адаптация и манипуляция: меняй расположение карт и правила локаций.'},
 kee:{name:'Хранитель',icon:'🗝️',color:'#14b8a6',desc:'Контроль: ослабляй, кради и уничтожай карты врага.'}
};
const IMG={"e1": "assets/cards/e1.webp", "e2": "assets/cards/e2.webp", "e3": "assets/cards/e3.webp", "e4": "assets/cards/e4.webp", "e5": "assets/cards/e5.webp", "e6": "assets/cards/e6.webp", "e7": "assets/cards/e7.webp", "e8": "assets/cards/e8.webp", "e9": "assets/cards/e9.webp", "e10": "assets/cards/e10.webp", "e11": "assets/cards/e11.webp", "e12": "assets/cards/e12.webp", "a1": "assets/cards/a1.webp", "a2": "assets/cards/a2.webp", "a3": "assets/cards/a3.webp", "a4": "assets/cards/a4.webp", "a5": "assets/cards/a5.webp", "a6": "assets/cards/a6.webp", "a7": "assets/cards/a7.webp", "a8": "assets/cards/a8.webp", "a9": "assets/cards/a9.webp", "a10": "assets/cards/a10.webp", "a11": "assets/cards/a11.webp", "a12": "assets/cards/a12.webp", "k1": "assets/cards/k1.webp", "k2": "assets/cards/k2.webp", "k3": "assets/cards/k3.webp", "k4": "assets/cards/k4.webp", "k5": "assets/cards/k5.webp", "k6": "assets/cards/k6.webp", "k7": "assets/cards/k7.webp", "k8": "assets/cards/k8.webp", "k9": "assets/cards/k9.webp", "k10": "assets/cards/k10.webp", "k11": "assets/cards/k11.webp", "k12": "assets/cards/k12.webp", "loc_forge": "assets/locations/loc_forge.webp", "loc_waste": "assets/locations/loc_waste.webp", "loc_library": "assets/locations/loc_library.webp", "loc_tower": "assets/locations/loc_tower.webp", "loc_well": "assets/locations/loc_well.webp", "loc_fog": "assets/locations/loc_fog.webp", "loc_treasury": "assets/locations/loc_treasury.webp", "loc_arena": "assets/locations/loc_arena.webp", "loc_observatory": "assets/locations/loc_observatory.webp"};
const ART={e1:"e1",e2:"e2",e3:"e3",e4:"e4",e5:"e5",e6:"e6",e7:"e7",e8:"e8",e9:"e9",e10:"e10",e11:"e11",e12:"e12",a1:"a1",a2:"a2",a3:"a3",a4:"a4",a5:"a5",a6:"a6",a7:"a7",a8:"a8",a9:"a9",a10:"a10",a11:"a11",a12:"a12",k1:"k1",k2:"k2",k3:"k3",k4:"k4",k5:"k5",k6:"k6",k7:"k7",k8:"k8",k9:"k9",k10:"k10",k11:"k11",k12:"k12"};
const FBG={eng:'bg_eng',ast:'bg_ast',kee:'bg_kee'},AV={eng:'e10',ast:'a10',kee:'k10'};
const LOCIMG={forge:"loc_forge",waste:"loc_waste",library:"loc_library",tower:"loc_tower",well:"loc_well",fog:"loc_fog",treasury:"loc_treasury",arena:"loc_arena",observatory:"loc_observatory"};
function face(d){return ART[d.id]?`<div class="art" style="background-image:url(${IMG[ART[d.id]]})"></div>`:`<div class="art bg" style="background-image:url(${IMG[FBG[d.f]]})"></div><span class="ic">${d.icon}</span>`;}
const avImg=f=>`<img class="av" style="--fc:${FACTIONS[f].color}" src="${IMG[AV[f]]}" alt="">`;
const other=o=>o==='p'?'e':'p';
/* ================= СЛУЧАЙНОСТЬ (RNG) ================= */
// GIFTED-004E B3 (#48): explicit random streams. The real match draws from MATCH_RNG, the platform source
// Math.random (seeded by the tests), so the order, number and meaning of the draws are exactly as before.
// An AI sandbox installs its own seeded stream for a hypothetical world and restores the previous one
// afterwards (nested worlds, exceptions and early returns included); Math.random itself is never replaced.
// Rules, the initiative lot and the AI draw through rand(). A stream exposes only next(): nobody can read
// its state or the future draws of the match.
const MATCH_RNG=Object.freeze({next:()=>Math.random()});
function seededRng(seed){let n=seed>>>0;return Object.freeze({next:()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)});}
let rng=MATCH_RNG;
const rand=()=>rng.next();
const rndOf=a=>a.length?a[Math.floor(rand()*a.length)]:null;
const maxBy=a=>a.reduce((m,c)=>!m||power(c)>power(m)?c:m,null);
const minBy=a=>a.reduce((m,c)=>!m||power(c)<power(m)?c:m,null);
const others=c=>cardsIn(c.lane,c.owner).filter(x=>x!==c);
const foes=c=>cardsIn(c.lane,other(c.owner));

const CARDS=[
// ---- Инженер ----
{id:'e1',f:'eng',name:'Подарочный ящик',cost:1,power:3,icon:'🎁',text:'Без эффекта.'},
{id:'e2',f:'eng',name:'Заводной жук',cost:1,power:1,icon:'🐞',tag:'ally',text:'При раскрытии: +1 силы случайной другой твоей карте здесь.',onReveal:c=>{const t=rndOf(others(c));if(t)buff(t,1);}},
{id:'e3',f:'eng',name:'Песочные часы',cost:2,power:1,icon:'⏳',art:1,text:'Артефакт. В конце каждого хода: +1 силы себе.',endTurn:c=>buff(c,1)},
{id:'e4',f:'eng',name:'Механик',cost:2,power:2,icon:'🔧',tag:'ally',text:'При раскрытии: +1 силы всем твоим другим картам здесь.',onReveal:c=>others(c).forEach(t=>buff(t,1))},
{id:'e5',f:'eng',name:'Золотая утка',cost:3,power:3,icon:'🦆',art:1,text:'Артефакт. Постоянно: твои другие артефакты +1.',ongoing:(s,t)=>t!==s&&t.owner===s.owner&&t.def.art?1:0},
{id:'e6',f:'eng',name:'Кузнец',cost:3,power:3,icon:'🔨',tag:'ally',text:'При раскрытии: +3 силы, если здесь есть твой артефакт.',onReveal:c=>{if(others(c).some(t=>t.def.art))buff(c,3);}},
{id:'e7',f:'eng',name:'Дирижабль',cost:4,power:4,icon:'🎈',art:1,text:'Артефакт. При раскрытии: +1 силы всем твоим картам в других локациях.',onReveal:c=>allRev(c.owner).filter(t=>t.lane!==c.lane).forEach(t=>buff(t,1))},
{id:'e8',f:'eng',name:'Хрустальный купол',cost:4,power:7,icon:'💎',art:1,text:'Артефакт.'},
{id:'e9',f:'eng',name:'Огненная роза',cost:5,power:8,icon:'🌹',art:1,text:'Артефакт.'},
{id:'e10',f:'eng',name:'Инженер',cost:5,power:4,icon:'👩‍🔧',hero:1,text:'Герой. Постоянно: все твои артефакты +2.',ongoing:(s,t)=>t.owner===s.owner&&t.def.art?2:0},
{id:'e11',f:'eng',name:'Дерево-остров',cost:6,power:9,icon:'🌳',art:1,text:'Артефакт.'},
{id:'e12',f:'eng',name:'Великая машина',cost:6,power:5,icon:'🏭',tag:'ally',text:'При раскрытии: +2 силы за каждую твою другую карту здесь.',onReveal:c=>buff(c,2*others(c).length)},
// ---- Астромантка: адаптация, манипуляция + темп ----
{id:'a1',f:'ast',name:'Звёздная пыль',cost:1,power:2,icon:'✨',text:'Классовая карта. При раскрытии: возьми карту.',onReveal:c=>draw(c.owner)},
{id:'a2',f:'ast',name:'Чёрный кот',cost:1,power:2,icon:'🐈‍⬛',text:'Темповая карта. При раскрытии: следующая сыгранная тобой карта стоит на 1 меньше.',onReveal:c=>{G.discount[c.owner]=1;}},
{id:'a3',f:'ast',name:'Гадалка',cost:2,power:2,icon:'🔮',text:'Классовая карта. При раскрытии: первая карта, сыгранная соперником на следующем ходу, стоит на 1 энергию больше.',onReveal:c=>{const f=other(c.owner);G.surcharge[f]=1;G.surchargeTurn[f]=G.turn+1;say(tx('log.surcharge','⛓ Первая карта соперника на следующем ходу стоит на +1 энергию'));}},
{id:'a4',f:'ast',name:'Комета',cost:2,power:3,icon:'☄️',text:'Темповая карта. При раскрытии: +2 силы, если у тебя есть карта в другой локации.',onReveal:c=>{if(allRev(c.owner).some(t=>t!==c&&t.lane!==c.lane))buff(c,2);}},
{id:'a5',f:'ast',name:'Лунная сова',cost:3,power:2,icon:'🦉',text:'Классовая карта. Если это не финальный ход, выбери открытую локацию: соперник не сможет выкладывать туда карты на следующем ходу.'},
{id:'a6',f:'ast',name:'Астролябия',cost:3,power:3,icon:'🧭',text:'Темповая карта. В конце каждого хода: +1 силы себе.',endTurn:c=>buff(c,1)},
{id:'a7',f:'ast',name:'Галактика',cost:4,power:5,icon:'🌌',text:'Классовая карта. Если это не финальный ход, выбери локацию: её правило не действует на следующем ходу.'},
{id:'a8',f:'ast',name:'Звездопад',cost:4,power:6,icon:'🌠',text:'Темповая карта. При раскрытии: +2 силы, если ты проигрываешь эту локацию.',onReveal:c=>{if(laneTotal(c.lane,c.owner)<laneTotal(c.lane,other(c.owner)))buff(c,2);}},
{id:'a9',f:'ast',name:'Колесо судьбы',cost:5,power:5,icon:'🎡',text:'Классовая карта. При раскрытии: +2 силы одной своей раскрытой карте в каждой другой локации.'},
{id:'a10',f:'ast',name:'Астромантка',cost:5,power:4,icon:'🧙‍♀️',hero:1,text:'Классовая карта. При раскрытии: выбери одну из трёх верхних карт своей колоды. Затем посмотри руку соперника, сбрось выбранную карту; соперник добирает случайную.',},
{id:'a11',f:'ast',name:'Туманность',cost:6,power:10,icon:'🌫️',text:'Темповая карта. Без эффекта.'},
{id:'a12',f:'ast',name:'Сверхновая',cost:6,power:4,icon:'💥',text:'Классовая карта. При раскрытии: можешь переместить одну свою другую раскрытую карту в другую открытую локацию.'},
// ---- Хранитель ----
{id:'k1',f:'kee',name:'Карманник',cost:1,power:2,icon:'🤏',tag:'foe',text:'При раскрытии: −1 силы случайной вражеской карте здесь.',onReveal:c=>{const t=rndOf(foes(c));if(t)buff(t,-1);}},
{id:'k2',f:'kee',name:'Тень',cost:1,power:1,icon:'👤',tag:'foe',text:'В конце хода: +1 силы, если здесь у врага больше карт, чем у тебя.',endTurn:c=>{if(foes(c).length>cardsIn(c.lane,c.owner).length)buff(c,1);}},
{id:'k3',f:'kee',name:'Шпион',cost:2,power:2,icon:'🕵️',text:'При раскрытии: добавь в руку копию случайной карты из руки врага.',onReveal:c=>{const h=G.hand[other(c.owner)];if(h.length&&G.hand[c.owner].length<7){const s=rndOf(h);G.hand[c.owner].push(inst(s.def,c.owner));say(tx('log.spy',`Шпион скопировал «${c.owner==='p'?s.def.name:'?'}»`,{card:c.owner==='p'?cardName(s.def):'?'}));}}},
{id:'k4',f:'kee',name:'Ворон',cost:2,power:2,icon:'🪶',tag:'foe',text:'При раскрытии: −2 силы самой сильной вражеской карте здесь.',onReveal:c=>{const t=maxBy(foes(c));if(t)buff(t,-2);}},
{id:'k5',f:'kee',name:'Маска',cost:3,power:3,icon:'🎭',text:'Постоянно: вражеские карты здесь −1.',ongoing:(s,t)=>t.owner!==s.owner&&t.lane===s.lane?-1:0},
{id:'k6',f:'kee',name:'Капкан',cost:3,power:2,icon:'🪤',text:'При раскрытии: следующая вражеская карта, сыгранная здесь, получит −3.',onReveal:c=>{G.trap[c.lane][c.owner]=true;}},
{id:'k7',f:'kee',name:'Палач',cost:4,power:3,icon:'🪓',tag:'foe',text:'При раскрытии: уничтожь самую слабую вражескую карту здесь.',onReveal:c=>{const t=minBy(foes(c));if(t)destroy(t);}},
{id:'k8',f:'kee',name:'Похититель',cost:4,power:3,icon:'🦹',tag:'foe',text:'При раскрытии: забери 3 силы у самой сильной вражеской карты здесь.',onReveal:c=>{const t=maxBy(foes(c));if(t){buff(t,-3);buff(c,3);}}},
{id:'k9',f:'kee',name:'Тюремщик',cost:5,power:5,icon:'⛓️',tag:'foe',text:'При раскрытии: вражеские карты здесь теряют все бонусы.',onReveal:c=>foes(c).forEach(t=>{if(t.buff>0)buff(t,-t.buff);})},
{id:'k10',f:'kee',name:'Хранитель',cost:5,power:3,icon:'🗝️',hero:1,text:'Герой. Постоянно: все вражеские карты −1.',ongoing:(s,t)=>t.owner!==s.owner?-1:0},
{id:'k11',f:'kee',name:'Чёрный рынок',cost:6,power:5,icon:'⚖️',tag:'foe',text:'При раскрытии: уничтожь самую сильную вражескую карту здесь.',onReveal:c=>{const t=maxBy(foes(c));if(t)destroy(t);}},
{id:'k12',f:'kee',name:'Страж бездны',cost:6,power:9,icon:'👁️',text:'Без эффекта.'}
];

const LOCS=[
 {id:'forge',name:'Кузня',icon:'🔥',text:'Сыгранная здесь карта получает +1 силы.',onPlay:c=>buff(c,1)},
 {id:'waste',name:'Пустошь',icon:'🏜️',text:'Карты здесь −1 силы.',mod:c=>-1},
 {id:'library',name:'Библиотека',icon:'📚',text:'Сыграв карту здесь, возьми карту.',onPlay:c=>draw(c.owner)},
 {id:'tower',name:'Башня',icon:'🗼',text:'Не больше 2 карт на сторону.',cap:2},
 {id:'well',name:'Колодец удачи',icon:'⛲',text:'Сыгранная здесь карта: удача (50%) — +3 силы.',onPlay:c=>{if(luck(c.owner))buff(c,3);}},
 {id:'fog',name:'Туманный рынок',icon:'🌁',text:'После 4-го хода сюда нельзя играть.',canPlay:turn=>turn<=4},
 {id:'treasury',name:'Сокровищница',icon:'💰',text:'В конце хода: +1 силы случайной карте каждой стороны здесь.',
  endTurn:l=>['p','e'].forEach(o=>{const t=rndOf(cardsIn(l,o));if(t)buff(t,1);})},
 {id:'arena',name:'Кривая арена',icon:'🙃',text:'Здесь побеждает тот, у кого меньше силы.',low:1},
 {id:'observatory',name:'Обсерватория',icon:'🔭',text:'Карты стоимостью 1–2 здесь +2 силы.',mod:c=>c.def.cost<=2?2:0}
];

/* ================= СОСТОЯНИЕ ================= */
let G=null,UID=1,FAST=false;
// Invalidate delayed result views whenever the player navigates to another screen.
let resultViewVersion=0;
function inst(def,owner){return{uid:UID++,def,owner,lane:-1,buff:0,revealed:false,pending:false,paid:0,usedDisc:false,usedSurcharge:false,flash:null,revAt:0};}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

// Match mode and scenario hooks (GIFTED-004E B1, #48). A scripted scenario (the tutorial) plugs into the match
// only through these optional hooks (scenario.hooks, installed by newGame); the engine never calls the scenario
// directly. A normal match has none.
//  beforePlace(o,c,l)→bool  placed()  canUnplace(c)→bool  undone()  opponentTurn()  endBlocked()→bool
//  afterReveal()  finish(winner,lanes)
let gameMode='normal';
const NO_MATCH_HOOKS=Object.freeze({});
let matchHooks=NO_MATCH_HOOKS;
// UI port (GIFTED-004E B2, #48). The engine never renders, opens dialogs or waits for clicks itself: it reports
// through matchView, which the UI installs in the browser (HAS_DOM). Without it (Node, AI sandboxes, simulations,
// tournaments) nothing is shown and the human seat's choices fall back to aiChoose, exactly as before.
//  changed()                                   the match state changed (the UI redraws)
//  result(outcome,session,version)             a normal match is over (the UI shows the result later)
//  chooseCard(kind,title,cards,optional)→Promise  chooseLane(title,lanes,optional)→Promise   the human seat chooses
const NO_MATCH_VIEW=Object.freeze({changed(){}});
let matchView=NO_MATCH_VIEW;
// Leave the current match (menu, result screen, end of the lesson): no match, normal mode, no scenario hooks.
function leaveMatch(){G=null;gameMode='normal';matchHooks=NO_MATCH_HOOKS;}
function newGame(pf,scenario=null){
 resultViewVersion++;
 gameMode=scenario?'tutorial':'normal';
 matchHooks=scenario&&scenario.hooks||NO_MATCH_HOOKS;
 const ef=scenario?scenario.opponentFaction:rndOf(Object.keys(FACTIONS).filter(f=>f!==pf));
 const locs=scenario?scenario.locations.map(id=>LOCS.find(l=>l.id===id)):shuffle([...LOCS]).slice(0,3);
 G={turn:0,fac:{p:pf,e:ef},deck:{p:[],e:[]},discard:{p:[],e:[]},hand:{p:[],e:[]},board:[[],[],[]],locs,locRev:[false,false,false],
  spent:{p:0,e:0},discount:{p:0,e:0},surcharge:{p:0,e:0},surchargeTurn:{p:0,e:0},blockedUntil:{p:[0,0,0],e:[0,0,0]},locDisabledUntil:[0,0,0],trap:[{p:false,e:false},{p:false,e:false},{p:false,e:false}],phase:'plan',sel:null,info:null,busy:false};
 for(const o of ['p','e']){G.deck[o]=scenario?scenario.decks[o].map(id=>inst(CARDS.find(d=>d.id===id),o)).reverse():shuffle(CARDS.filter(c=>c.f===G.fac[o]).map(d=>inst(d,o)));for(let i=0;i<3;i++)draw(o);}
 startTurn();
}
function draw(o){if(!G.deck[o].length||G.hand[o].length>=7)return;G.hand[o].push(G.deck[o].pop());}
function cardsIn(l,o){return G.board[l].filter(c=>c.owner===o&&c.revealed);}
function allRev(o){const r=[];G.board.forEach(l=>l.forEach(c=>{if(c.revealed&&(!o||c.owner===o))r.push(c);}));return r;}
function hasLuckHero(o){return allRev(o).some(c=>c.def.id==='a10');}
function luck(o){return hasLuckHero(o)||rand()<.5;}
function loc(l){return G.locRev[l]?G.locs[l]:null;}
function locationRuleDisabled(l,turn=G.turn){return G.locDisabledUntil[l]===turn;}
function power(c){
 if(!c.revealed)return c.def.power+c.buff;
 let p=c.def.power+c.buff;
 for(const s of allRev())if(s.def.ongoing)p+=s.def.ongoing(s,c);
 const L=loc(c.lane);if(L&&!locationRuleDisabled(c.lane)&&L.mod)p+=L.mod(c);
 return p;
}
function laneTotal(l,o){return cardsIn(l,o).reduce((s,c)=>s+power(c),0);}
function laneWinner(l){const p=laneTotal(l,'p'),e=laneTotal(l,'e');if(p===e)return null;const low=loc(l)&&!locationRuleDisabled(l)&&loc(l).low;return (p>e)!==!!low?'p':'e';}
function buff(c,n){if(!n||!c)return;c.buff+=n;c.flash={t:(n>0?'+':'')+n,up:n>0,at:now()};}
// Public match history kept outside G (G and its snapshots are unchanged): revealed cards that were
// destroyed. Keyed by the match state object, so every new match starts empty (GIFTED-004C).
const AI_PUBLIC_HISTORY=new WeakMap();
function publicHistory(){let h=AI_PUBLIC_HISTORY.get(G);if(!h){h={destroyed:{p:[],e:[]}};AI_PUBLIC_HISTORY.set(G,h);}return h;}
function destroy(c){if(c.revealed&&c.lane>=0)publicHistory().destroyed[c.owner].push({uid:c.uid,id:c.def.id});const a=G.board[c.lane];const i=a.indexOf(c);if(i>=0)a.splice(i,1);c.lane=-1;say(tx('log.destroyed',`💥 «${c.def.name}» уничтожена`,{card:cardName(c.def)}));}
const now=()=>typeof performance!=='undefined'?performance.now():Date.now();
let logLines=[];
function say(t){logLines.push(t);if(logLines.length>2)logLines.shift();}

// Gadalka's surcharge applies only on the turn recorded in surchargeTurn (the turn after its reveal).
function surchargeOf(o){return G.surchargeTurn[o]===G.turn?(G.surcharge[o]||0):0;}
function effCost(o,c){return Math.max(0,c.def.cost-(G.discount[o]?1:0)+surchargeOf(o));}
function capOf(l,turn=G.turn){const L=loc(l);return L&&!locationRuleDisabled(l,turn)&&L.cap?L.cap:4;}
function canPlay(o,l,turn=G.turn){if(G.blockedUntil[o][l]===turn)return false;const L=loc(l);if(L&&!locationRuleDisabled(l,turn)&&L.canPlay&&!L.canPlay(turn))return false;
 return G.board[l].filter(c=>c.owner===o).length<capOf(l,turn);}
function moveCard(c,l){if(!c||c.lane<0||c.lane===l||!canPlay(c.owner,l))return false;const from=G.board[c.lane],i=from.indexOf(c);if(i<0)return false;from.splice(i,1);G.board[l].push(c);c.lane=l;say(tx('log.moved',`↔️ «${c.def.name}» перемещена в ${loc(l).name}`,{card:cardName(c.def),loc:locName(loc(l))}));return true;}
function place(o,c,l){
 if(matchHooks.beforePlace&&!matchHooks.beforePlace(o,c,l))return false;
 const cost=effCost(o,c);c.paid=cost;c.usedDisc=!!G.discount[o]&&c.def.cost>0;c.usedSurcharge=surchargeOf(o)>0;if(c.usedDisc)G.discount[o]=0;if(c.usedSurcharge)G.surcharge[o]=0;
 G.spent[o]+=cost;G.hand[o].splice(G.hand[o].indexOf(c),1);c.lane=l;c.pending=true;G.board[l].push(c);
 if(o==='p'&&matchHooks.placed)matchHooks.placed();
 return true;
}
function unplace(c){if(matchHooks.canUnplace&&!matchHooks.canUnplace(c))return false;const o=c.owner;G.board[c.lane].splice(G.board[c.lane].indexOf(c),1);c.lane=-1;c.pending=false;
 G.spent[o]-=c.paid;if(c.usedDisc){G.discount[o]=1;c.usedDisc=false;}if(c.usedSurcharge){G.surcharge[o]=1;c.usedSurcharge=false;}G.hand[o].push(c);if(o==='p'&&matchHooks.undone)matchHooks.undone();}

// Turn-start state changes shared by the match and the AI sandbox (GIFTED-004C).
function beginTurnState(){
 G.turn++;G.spent={p:0,e:0};
 for(const o of ['p','e'])if(G.surchargeTurn[o]!==G.turn)G.surcharge[o]=0;
 if(G.turn<=3){G.locRev[G.turn-1]=true;}
 draw('p');draw('e');
}
function startTurn(){
 beginTurnState();
 // The planning phase starts before the opponent plans, so strategies observe phase 'plan'
 // and can act through aiContext().play() on every turn (GIFTED-004A). Novice ignores the phase.
 G.phase='plan';
 if(matchHooks.opponentTurn)matchHooks.opponentTurn();else aiPlan('e');
 G.sel=null;
 matchView.changed();
}

/* ================= ИИ ================= */
// GIFTED-004A (#40): planning and automatic target choice go through a strategy chosen per side.
// 'novice' is the unchanged legacy AI and the fixed reference (baseline main 2923eaf): it reads the
// engine state directly, so its calls, scores and Math.random order are exactly as before.
// Future strategies (004B Tactician, 004C Strategist) get only observe(side) and legal actions.
const AI_BASELINE={id:'novice',version:'novice-1',baseCommit:'2923eafca24d8b23ec0b3de71306ca555919b782'};
const AI_STRATEGIES={};
const aiSides={p:AI_BASELINE.id,e:AI_BASELINE.id};
function registerAiStrategy(s){
 if(!s||typeof s.id!=='string'||!s.id||typeof s.version!=='string'||typeof s.plan!=='function')throw Error('Invalid AI strategy');
 if(AI_STRATEGIES[s.id])throw Error('AI strategy already registered: '+s.id);
 AI_STRATEGIES[s.id]=Object.freeze({...s});return AI_STRATEGIES[s.id];
}
function setAiStrategy(side,id){if(side!=='p'&&side!=='e')throw Error('Invalid side');if(!AI_STRATEGIES[id])throw Error('Unknown AI strategy: '+id);aiSides[side]=id;}
function aiStrategy(o){return AI_STRATEGIES[aiSides[o]];}
function aiPlan(o){const s=aiStrategy(o);if(s.legacy)return s.plan(o);return s.plan(aiContext(o));}
// Information available to side o: its own hand, the public board and what the rules have revealed.
// Both heroes' factions are shown in the UI; discard piles hold cards discarded by Astromancer and
// `destroyed` lists revealed cards destroyed this match; both sides have seen them (GIFTED-004C).
// Never included: the opponent's hand or face-down cards (only their count), any deck order or
// content, unrevealed locations, card uids of hidden cards, or the random number state.
function observe(o){
 const foe=other(o),pub=c=>({uid:c.uid,owner:c.owner===o?'me':'foe',id:c.def.id,power:power(c),buff:c.buff});
 return JSON.parse(JSON.stringify({
  side:o,turn:G.turn,phase:G.phase,mode:gameMode,energy:G.turn-G.spent[o],
  me:{hand:G.hand[o].map(c=>({uid:c.uid,id:c.def.id,cost:effCost(o,c),baseCost:c.def.cost,power:c.def.power+c.buff})),
   deckCount:G.deck[o].length,discount:G.discount[o],surcharge:surchargeOf(o),faction:G.fac[o],discard:G.discard[o].map(c=>c.def.id),destroyed:publicHistory().destroyed[o].map(x=>({...x}))},
  foe:{handCount:G.hand[foe].length,deckCount:G.deck[foe].length,discount:G.discount[foe],surcharge:surchargeOf(foe),faction:G.fac[foe],discard:G.discard[foe].map(c=>c.def.id),destroyed:publicHistory().destroyed[foe].map(x=>({...x}))},
  lanes:[0,1,2].map(l=>({lane:l,location:G.locRev[l]?G.locs[l].id:null,ruleDisabled:G.locRev[l]&&locationRuleDisabled(l),
   canPlay:canPlay(o,l),foeCanPlay:canPlay(foe,l),blockedNextTurn:{me:G.blockedUntil[o][l]===G.turn+1,foe:G.blockedUntil[foe][l]===G.turn+1},
   trap:{me:G.trap[l][o],foe:G.trap[l][foe]},total:{me:laneTotal(l,o),foe:laneTotal(l,foe)},
   revealed:G.board[l].filter(c=>c.revealed).map(pub),
   myPending:G.board[l].filter(c=>c.owner===o&&c.pending).map(c=>({uid:c.uid,id:c.def.id,power:c.def.power+c.buff})),
   foePendingCount:G.board[l].filter(c=>c.owner===foe&&c.pending).length}))
 }));
}
// Legal actions for a non-legacy strategy. play() validates and refuses anything the player could not do.
function aiContext(o){
 return {side:o,observation:observe(o),
  play(uid,lane){
   if(G.phase!=='plan'||gameMode!=='normal'||![0,1,2].includes(lane))return false;
   const c=G.hand[o].find(x=>x.uid===uid);
   if(!c||!canPlay(o,lane)||effCost(o,c)>G.turn-G.spent[o])return false;
   return place(o,c,lane);
  },
  observe:()=>observe(o)};
}
// Automatic choices of card effects (no DOM or an AI side). The legacy strategy keeps the original
// score functions and first-best tie rule; others receive public option descriptors and return an index.
function aiChoose(owner,kind,title,options,score,optional,effect=null){
 const s=aiStrategy(owner);
 if(s.legacy)return kind==='lane'?options.reduce((best,l)=>best===null||score(l)>score(best)?l:best,null):options.reduce((best,c)=>!best||score(c)>score(best)?c:best,null);
 if(typeof s.choose!=='function')throw Error('AI strategy has no choose(): '+s.id);
 const desc=options.map(x=>kind==='lane'?{lane:x}:{uid:x.uid,id:x.def.id,cost:x.def.cost,power:x.revealed?power(x):x.def.power+x.buff,lane:x.lane});
 const i=s.choose(aiContext(owner),{kind,title,optional,options:desc,...(effect?{effect}:{})});
 if(i===null&&optional)return null;
 if(!Number.isInteger(i)||i<0||i>=options.length)throw Error('AI strategy returned an invalid choice: '+s.id);
 return options[i];
}
// The Novice body is frozen byte for byte at 2923eaf (check-novice-contract.cjs) and calls Math.random().
// Here that name is bound to NOVICE_MATH, whose random() is rand(): the Novice draws from the match stream
// in a real match and from the sandbox stream inside a hypothetical world, exactly as before B3.
const NOVICE_MATH=Object.freeze(Object.create(Math,{random:{value:()=>rand()}}));
const noviceAiPlan=(Math=>function noviceAiPlan(o){
 const foe=other(o);
 for(let guard=0;guard<10;guard++){
  const energy=G.turn-G.spent[o];const opts=[];
  for(const c of G.hand[o]){const cost=effCost(o,c);if(cost>energy)continue;
   for(let l=0;l<3;l++){if(!canPlay(o,l))continue;
    const mine=laneTotal(l,o)+G.board[l].filter(x=>x.owner===o&&x.pending).reduce((s,x)=>s+x.def.power,0);
    const diff=mine-laneTotal(l,foe);
    let s=c.def.power+cost*1.3+Math.random()*2.5;
    const L=loc(l);
    if(L&&!locationRuleDisabled(l)&&L.low)s-=6;
    if(diff<-12)s-=3;else if(diff<=3)s+=3;else if(diff>9)s-=3;
    const n=G.board[l].filter(x=>x.owner===o).length;
    if(c.def.tag==='ally')s+=n*1.6-1;
    if(c.def.tag==='foe')s+=cardsIn(l,foe).length?3:-4;
    if(c.def.art&&G.board[l].some(x=>x.owner===o&&(x.def.id==='e6'||x.def.id==='e5')))s+=1.5;
    if(L&&!locationRuleDisabled(l)&&L.mod)s+=L.mod(c);
    if(L&&!locationRuleDisabled(l)&&L.id==='forge')s+=1;
    opts.push({c,l,s});}}
  if(!opts.length)break;
  opts.sort((a,b)=>b.s-a.s);place(o,opts[0].c,opts[0].l);
 }
})(NOVICE_MATH);

registerAiStrategy({...AI_BASELINE,name:'Новичок',legacy:true,plan:noviceAiPlan});

/* ================= ИИ: Тактик (GIFTED-004B) ================= */
// tactician-1 optimises the current turn only. It rebuilds the position from observe(side), tries
// every legal set of plays of this turn (budget TACTICIAN.maxPlans), reveals each in the engine
// sandbox with the real rules and scores the result. Unknown opponent cards are never filled in:
// the opponent's face-down cards of this turn are absent from the sandbox and only widen the
// uncertainty of their lane; its hand and both decks are placeholders of the right size.
// It does not forecast opponent moves or future turns (004C) and never reads hidden state or the RNG.
const TACTICIAN={id:'tactician',version:'tactician-1',maxPlans:2000,samples:2};
const AI_UNKNOWN_CARD=Object.freeze({id:'?',f:'?',name:'?',cost:99,power:0,icon:'?',text:''});
const AI_UNKNOWN_LOC=Object.freeze({id:'?',name:'?',icon:'?',text:''});
const tacticianStats={plans:0,truncated:0,calls:0};
function tacticianState(obs){
 const o=obs.side,f=other(o),T=obs.turn;let fake=-1;
 const card=(id,owner,x={})=>({uid:x.uid??fake--,def:id==='?'?AI_UNKNOWN_CARD:CARDS.find(d=>d.id===id),owner,lane:x.lane??-1,buff:x.buff||0,
  revealed:!!x.revealed,pending:!!x.pending,paid:0,usedDisc:false,usedSurcharge:false,flash:null});
 const ph=(n,owner)=>Array.from({length:n},()=>card('?',owner));
 // Buff of an own card from its observed power. In a Strategist world a modelled side may hold an unknown card
 // ('?', AI_UNKNOWN_CARD, power 0): its buff is 0 (#63; it used to throw and force the Strategist fallback).
 const buffOf=c=>c.id==='?'?0:c.power-CARDS.find(d=>d.id===c.id).power;
 const st={turn:T,fac:{p:null,e:null},phase:'plan',sel:null,info:null,busy:false,board:[[],[],[]],
  hand:{[o]:obs.me.hand.map(h=>card(h.id,o,{uid:h.uid,buff:buffOf(h)})),[f]:ph(obs.foe.handCount,f)},
  deck:{[o]:ph(obs.me.deckCount,o),[f]:ph(obs.foe.deckCount,f)},discard:{p:[],e:[]},
  locs:obs.lanes.map(l=>l.location?LOCS.find(x=>x.id===l.location):AI_UNKNOWN_LOC),locRev:obs.lanes.map(l=>!!l.location),
  spent:{[o]:T-obs.energy,[f]:0},discount:{[o]:obs.me.discount,[f]:obs.foe.discount},
  surcharge:{[o]:obs.me.surcharge,[f]:obs.foe.surcharge},surchargeTurn:{[o]:obs.me.surcharge?T:0,[f]:obs.foe.surcharge?T:0},
  blockedUntil:{[o]:obs.lanes.map(l=>l.canPlay?(l.blockedNextTurn.me?T+1:0):T),[f]:obs.lanes.map(l=>l.foeCanPlay?(l.blockedNextTurn.foe?T+1:0):T)},
  locDisabledUntil:obs.lanes.map(l=>l.ruleDisabled?T:0),trap:obs.lanes.map(l=>({[o]:l.trap.me,[f]:l.trap.foe}))};
 for(const l of obs.lanes){
  for(const c of l.revealed)st.board[l.lane].push(card(c.id,c.owner==='me'?o:f,{uid:c.uid,lane:l.lane,buff:c.buff,revealed:true}));
  for(const c of l.myPending)st.board[l.lane].push(card(c.id,o,{uid:c.uid,lane:l.lane,buff:buffOf(c),pending:true}));
 }
 return st;
}
function tacticianClone(st){
 const cc=c=>({...c}),side=x=>({p:x.p.map(cc),e:x.e.map(cc)});
 return {...st,board:st.board.map(l=>l.map(cc)),hand:side(st.hand),deck:side(st.deck),discard:{p:[],e:[]},
  locs:[...st.locs],locRev:[...st.locRev],spent:{...st.spent},discount:{...st.discount},surcharge:{...st.surcharge},
  surchargeTurn:{...st.surchargeTurn},blockedUntil:{p:[...st.blockedUntil.p],e:[...st.blockedUntil.e]},
  locDisabledUntil:[...st.locDisabledUntil],trap:st.trap.map(t=>({...t}))};
}
const tSig=x=>1/(1+Math.exp(-x));
// If the opponent has no face-down card yet but holds cards, it may still act this turn (the AI side
// plans before the player). Its possible cards are spread as uncertainty over lanes it can play in;
// no specific card or lane is predicted.
function tacticianFoeToAct(obs,l){
 if(obs.lanes.some(x=>x.foePendingCount)||!obs.foe.handCount||!obs.lanes[l].foeCanPlay)return 0;
 const open=obs.lanes.filter(x=>x.foeCanPlay).length;
 return Math.min(obs.foe.handCount,Math.ceil(obs.turn/2))/open;
}
// Lane outcome model: margin over an uncertainty that shrinks as the match approaches its end.
// World-only (aiWorldOnly): the lane model reads the state of the AI world it runs in.
function tacticianLane(obs,l,o){
 aiWorldOnly();
 const f=other(o),me=laneTotal(l,o),fo=laneTotal(l,f),low=loc(l)&&!locationRuleDisabled(l)&&loc(l).low;
 const m=low?fo-me:me-fo,left=6-obs.turn,hidden=obs.lanes[l].foePendingCount+tacticianFoeToAct(obs,l);
 const u=left?1.5+2.4*left+2.5*hidden+(G.locRev[l]?0:1):0.5+2.5*hidden;
 if(!left&&!hidden)return {m,raw:me-fo,win:m>0?1:0,tie:m===0?1:0,u:0};
 const win=tSig(1.7*m/u);return {m,raw:me-fo,win,tie:0,u};
}
// Probability-like value of the match result after this turn: two locations first, total power on a lane draw.
function tacticianValue(obs,o,first){
 aiWorldOnly();
 const lanes=[0,1,2].map(l=>tacticianLane(obs,l,o)),left=6-obs.turn;
 const raw=lanes.reduce((s,x)=>s+x.raw,0),spread=lanes.reduce((s,x)=>s+(x.u||0.5),0);
 const totalWin=left||lanes.some(x=>x.u)?tSig(1.7*raw/spread):(raw>0?1:raw<0?0:.5);
 let value=0;
 for(let k=0;k<27;k++){let pr=1,w=0,lo=0;
  for(let l=0,x=k;l<3;l++,x=Math.floor(x/3)){const L=lanes[l],r=x%3,lose=1-L.win-L.tie;
   pr*=r===0?L.win:r===1?lose:L.tie;if(r===0)w++;if(r===1)lo++;}
  if(pr)value+=pr*(w>lo?1:w<lo?0:totalWin);
 }
 const f=other(o),mine=allRev(o);
 const dev=[.04,.03,.02,.01,0,0][obs.turn-1]*mine.reduce((s,c)=>s+power(c),0)/10;
 const growth=left*.004*mine.filter(c=>c.def.endTurn).length;
 const cards=left*.006*(G.hand[o].filter(c=>c.def!==AI_UNKNOWN_CARD).reduce((s,c)=>s+Math.min(c.def.power,8),0)/8+G.hand[o].filter(c=>c.def===AI_UNKNOWN_CARD).length*.5);
 const foeCards=left*.006*G.hand[f].length*.5;
 // Space: a full capacity-limited location (Tower) cannot take cards on later turns.
 const slots=-left*.004*[0,1,2].filter(l=>G.locRev[l]&&loc(l).cap&&!locationRuleDisabled(l)&&G.board[l].filter(c=>c.owner===o).length>=capOf(l)).length;
 // Initiative: revealing second lets this turn's effects also see the opponent's new cards.
 const hidden=obs.lanes.reduce((s,l)=>s+l.foePendingCount+tacticianFoeToAct(obs,l.lane),0),init=hidden?(first===o?-.004:.004)*hidden:0;
 return value+dev+growth+cards-foeCards+slots+init;
}
// `samples` sandbox samples per plan: TACTICIAN.samples, or 1 when the Strategist models an opponent answer.
function tacticianEvaluate(obs,base,plan,samples=TACTICIAN.samples){
 const o=obs.side,f=other(o);let total=0,n=0;
 for(let s=1;s<=samples;s++){
  const st=tacticianClone(base);
  total+=runAiSandbox(st,0x9e3779b1*s+plan.length,()=>{
   for(const [uid,l] of plan){const c=G.hand[o].find(x=>x.uid===uid);place(o,c,l);}
   G.phase='reveal';
   let tp=0,te=0;for(let l=0;l<3;l++){tp+=laneTotal(l,'p');te+=laneTotal(l,'e');}
   const orders=tp!==te?[tp>te?'p':'e']:['p','e'];let v=0;
   for(const first of orders){const branch=orders.length>1?tacticianClone(G):G;const keep=G;G=branch;
    sandboxReveal(first,q=>tacticianWorldPick(q.owner,q));v+=tacticianValue(obs,o,first);G=keep;}
   return v/orders.length;
  });n++;
 }
 return total/n;
}
function tacticianPlans(obs,base){
 const o=obs.side,plans=[[]];let truncated=false;
 runAiSandbox(tacticianClone(base),1,()=>{
  const ids=G.hand[o].map(c=>c.uid).sort((a,b)=>a-b);
  const dfs=(i,plan)=>{
   if(i===ids.length)return;
   for(let j=i;j<ids.length;j++){
    const c=G.hand[o].find(x=>x.uid===ids[j]);
    if(!c||effCost(o,c)>G.turn-G.spent[o])continue;
    for(let l=0;l<3;l++){
     if(!canPlay(o,l))continue;
     if(plans.length>=TACTICIAN.maxPlans){truncated=true;return;}
     place(o,c,l);const next=[...plan,[c.uid,l]];plans.push(next);dfs(j+1,next);unplace(c);
     if(truncated)return;
    }
   }
  };
  dfs(0,[]);
 });
 tacticianStats.plans+=plans.length;if(truncated)tacticianStats.truncated++;
 return plans;
}
// The registered plan of the Tactician (real match): its normal number of samples.
function tacticianPlan(ctx){return tacticianPlanWith(ctx,TACTICIAN.samples);}
function tacticianPlanWith(ctx,samples){
 tacticianStats.calls++;
 const obs=ctx.observation;if(obs.phase!=='plan')return;
 const base=tacticianState(obs);let best=null,bestV=-Infinity;
 for(const plan of tacticianPlans(obs,base)){const v=tacticianEvaluate(obs,base,plan,samples);if(v>bestV+1e-9){bestV=v;best=plan;}}
 for(const [uid,l] of best||[])if(!ctx.play(uid,l))break;
}
// Target-choice policy (GIFTED-004E B4): the chooser's observation and public option descriptors in, an option
// index (or null) out; it never sees engine objects. The only state kept between two calls is the move chosen
// for Supernova (a12: a card, then its new lane), held in this closure and shared by the real match and the AI
// worlds exactly as the former global tacticianMove was.
const tacticianPolicy=(()=>{let tacticianMove=null;return function tacticianPolicy(obs,req,d){
 const lanes=obs.lanes,margin=l=>lanes[l].total.me-lanes[l].total.foe;
 const argmax=f=>{let b=0,bv=-Infinity;d.forEach((x,i)=>{const v=f(x);if(v>bv){bv=v;b=i;}});return b;};
 const pick=i=>i;
 switch(req.effect){
  case 'a5':return pick(argmax(x=>-Math.abs(margin(x.lane))));
  case 'a7':return pick(argmax(x=>{const L=lanes[x.lane],id=L.location,mine=L.revealed.filter(c=>c.owner==='me').length,theirs=L.revealed.length-mine;
   return id==='arena'?(L.total.me>L.total.foe?3:-1):id==='waste'?(mine>theirs?1:0):id==='tower'?(mine>=2?1:0):id==='fog'?(obs.turn===4?1:0):id==='observatory'?(theirs>mine?.5:0):0;}));
  case 'a9':return pick(argmax(x=>-Math.abs(margin(x.lane)+1)));
  case 'a10':return req.title.includes('соперника')?pick(argmax(x=>x.cost+x.power*.5)):pick(argmax(x=>x.power-x.cost*.3+(x.cost<=obs.turn+1?2:0)));
  case 'a12':{
   if(req.kind==='card'){let best=null,bv=0;
    d.forEach((x,i)=>{for(const l of [0,1,2]){if(l===x.lane||!lanes[l].location||!lanes[l].canPlay)continue;
     const g=[0,1,2].reduce((s,k)=>{const m=margin(k)+(k===l?x.power:k===x.lane?-x.power:0),m0=margin(k);return s+tSig(m/2)-tSig(m0/2);},0);
     if(g>bv){bv=g;best=i;tacticianMove={uid:x.uid,lane:l};}}});
    if(best===null)tacticianMove=null;return pick(best);}
   const i=tacticianMove?d.findIndex(x=>x.lane===tacticianMove.lane):-1;tacticianMove=null;return pick(i<0?null:i);
  }
 }
 return req.optional?null:pick(0);
};})();
// Real match: descriptors from aiChoose; the policy answers from the context's observation only.
function tacticianChoose(ctx,req){return tacticianPolicy(ctx.observation,req,req.options);}
// World-only: engine options of the hypothetical state become the same descriptors; the answer is the option.
function tacticianWorldPick(owner,q){
 aiWorldOnly();
 const d=q.options.map(x=>q.kind==='lane'?{lane:x}:{uid:x.uid,id:x.def.id,cost:x.def.cost,power:x.revealed?power(x):x.def.power+x.buff,lane:x.lane});
 const i=tacticianPolicy(observe(owner),q,d);return i===null?null:q.options[i];
}
// The Tactician as the Strategist sees it (GIFTED-004E B4): the Strategist uses only these entries. Each resolves
// the Tactician function at call time, so tests and the attestation can still wrap them by name.
const TACTICIAN_API=Object.freeze({
 state:obs=>tacticianState(obs),clone:st=>tacticianClone(st),plans:(obs,base)=>tacticianPlans(obs,base),
 evaluate:(obs,base,plan)=>tacticianEvaluate(obs,base,plan),value:(obs,o,first)=>tacticianValue(obs,o,first),
 answer:ctx=>tacticianPlanWith(ctx,1),choose:(ctx,req)=>tacticianChoose(ctx,req)});
registerAiStrategy({id:TACTICIAN.id,version:TACTICIAN.version,name:'Тактик',plan:tacticianPlan,choose:(ctx,req)=>tacticianChoose(ctx,req)});

/* ================= ИИ: Стратег (GIFTED-004C) ================= */
// strategist-1 = Tactician candidates + Monte Carlo over sampled worlds. A world fills the unknown
// (opponent hand and face-down cards, both deck orders, unrevealed locations) only from public
// rules: the faction deck lists, cards seen so far and the observation; it never reads the real
// hidden state or the match RNG. In each world the opponent answers this turn if it has not acted,
// and the match is played on with the shared engine rules (Novice-style play for both sides) up to
// the horizon: two turns ahead on turns 1-3, the end of the match from turn 4. The candidate with
// the best mean result is played; anything unexpected falls back to the Tactician plan.
const STRATEGIST={id:'strategist',version:'strategist-1',candidates:6,worlds:12,finalists:3,finalWorlds:24,horizonEarly:2,modelAnswer:true};
// Counters only (GIFTED-004D): no decision reads them. fallbackCauses counts plan exceptions by message;
// fallbacksWithoutPlan counts exceptions raised before any candidate existed (nothing is played then).
const strategistStats={calls:0,fallbacks:0,rollouts:0,fallbackCauses:{},fallbacksWithoutPlan:0};
// Per side: the first observation of each turn of the current match (for the opponent's discount and
// surcharge at the start of a turn). Reset when a new match starts.
const strategistMemory={p:{turn:0,byTurn:{}},e:{turn:0,byTurn:{}}};
// Instances of one side that `obs` shows (multiset of ids): revealed on the board, revealed and destroyed
// this match, discarded; for the observing side also its hand and placed cards. Revealed cards never
// return to a hand or deck (only one's own face-down cards can be taken back while planning).
function strategistSeen(obs,who){
 const ids=[];
 for(const l of obs.lanes){for(const c of l.revealed)if(c.owner===who)ids.push(c.id);if(who==='me')for(const c of l.myPending)ids.push(c.id);}
 if(who==='me')for(const h of obs.me.hand)ids.push(h.id);
 for(const x of obs[who].destroyed)ids.push(x.id);for(const id of obs[who].discard)ids.push(id);
 return ids;
}
// Count-only fallback for one side (used when this side's history of the match is incomplete): a deck
// holds the faction's 12 originals, Spy copies add instances; copies = unknown slots + seen instances - 12.
// A seen instance with an id of the side's own faction may be a copy when such copies are possible; `j` of
// them are then treated as copies. Returns the unknown originals and the number of unknown copies.
function strategistUnknown(obs,who,slots,deckSlots){
 const fac=obs[who].faction,F=CARDS.filter(d=>d.f===fac),seen=strategistSeen(obs,who),cnt={};
 for(const id of seen)cnt[id]=(cnt[id]||0)+1;
 const A=F.filter(d=>cnt[d.id]),certain=seen.length-A.length,copies=Math.max(0,slots+seen.length-F.length);
 const otherWho=who==='me'?'foe':'me',otherFac=obs[otherWho].faction;
 const mayOwn=copies>certain&&(otherFac===fac||strategistSeen(obs,otherWho).some(id=>F.some(d=>d.id===id)));
 const amb=mayOwn?A.length:0,jMax=Math.min(amb,Math.max(0,copies-certain)),jMin=Math.min(jMax,Math.max(0,deckSlots-(F.length-A.length)));
 const j=who==='me'?Math.min(jMax,Math.max(jMin,copies-certain)):jMin+Math.floor(rand()*(jMax-jMin+1));
 const asCopy=new Set(sShuffle([...A]).slice(0,j).map(d=>d.id));
 return {originals:sShuffle(F.filter(d=>!cnt[d.id]||asCopy.has(d.id))),copies:Math.max(0,copies-certain-j)};
}
const strategistRevealedUids=(obs,who)=>new Set([...obs.lanes.flatMap(l=>l.revealed.filter(c=>c.owner===who).map(c=>c.uid)),...obs[who].destroyed.map(x=>x.uid)]);
// Energy the opponent could spend on this turn's face-down cards: turn + discount - surcharge at the start
// of the turn (both apply to its first card; every card costs at least 1). Exact when this side observed the
// previous turn: the discount it then had, or a Black Cat it revealed since; the surcharge from our Fortune
// Teller revealed since. Otherwise the most permissive possible values (discount if it ever revealed a Cat).
function strategistFoeBudget(obs,prev){
 const T=obs.turn,foeNow=strategistRevealedUids(obs,'foe'),meNow=strategistRevealedUids(obs,'me');
 const ids=(who,uids)=>[...uids].map(u=>[...obs.lanes.flatMap(l=>l.revealed),...obs[who].destroyed].find(c=>c.uid===u)?.id);
 if(prev&&prev.turn===T-1){
  const newFoe=[...foeNow].filter(u=>!prev.foe.has(u)),newMe=[...meNow].filter(u=>!prev.me.has(u));
  const d0=prev.foeDiscount||ids('foe',newFoe).includes('a2')?1:0,s0=ids('me',newMe).includes('a3')?1:0;
  return {budget:T+d0-s0,exact:true};
 }
 const d0=obs.foe.discount||ids('foe',foeNow).includes('a2')?1:0;
 return {budget:T+d0,exact:false};
}
// What this side saw at the start of a turn's planning (nothing hidden): its hand and placed cards with uids,
// its deck size and discard, the revealed and destroyed cards of both sides.
function strategistSnap(obs){
 const rev=who=>new Map([...obs.lanes.flatMap(l=>l.revealed.filter(c=>c.owner===who)),...obs[who].destroyed].map(c=>[c.uid,c.id]));
 return {turn:obs.turn,foeDiscount:obs.foe.discount,foe:strategistRevealedUids(obs,'foe'),me:strategistRevealedUids(obs,'me'),
  hand:[...obs.me.hand.map(h=>({uid:h.uid,id:h.id})),...obs.lanes.flatMap(l=>l.myPending.map(c=>({uid:c.uid,id:c.id})))],
  handCount:obs.me.hand.length,deck:obs.me.deckCount,discard:[...obs.me.discard],meRev:rev('me'),foeRev:rev('foe')};
}
const sRemove=(a,x)=>{const i=a.indexOf(x);if(i>=0)a.splice(i,1);return i>=0;};
// The match history from consecutive snapshots of this side.
// Own instances: cards in the first hand of the match are originals. Between turns t and t+1 the cards that
// arrived in our hand (or arrived and were discarded) number deck decrease + copies added by our Spies, so
// `c` = arrivals - deck decrease of them are copies: other-faction ids and ids of known originals certainly,
// other own-faction ids are ambiguous only when both kinds arrived (a group with exactly the remaining copies).
// Opponent Spy events: every opponent Spy revealed during turn t copied at most one card of our hand at that
// moment: a card of the turn-t hand we did not place, or a card that arrived during that reveal (the start
// draw of turn t+1 cannot be one when no other card can have arrived). Revealed copies of a Spy are Spies too.
function strategistHistory(m,obs){
 const fac=obs.me.faction,own=id=>CARDS.find(d=>d.id===id)?.f===fac,turns=Object.keys(m.byTurn).map(Number).sort((a,b)=>a-b);
 const inst=new Map(),noUid=[],groups=[],events=[],held=new Set(),foeTurn=new Map();let complete=turns[0]===1;
 if(turns.length)for(const h of m.byTurn[turns[0]].hand)inst.set(h.uid,{uid:h.uid,id:h.id,kind:complete?'orig':'?'});
 const seenSpies=new Set();
 for(const t of turns){
  const a=m.byTurn[t],b=m.byTurn[t+1];for(const h of a.hand)held.add(h.id);
  if(!b){if(t<obs.turn)complete=false;continue;}
  const prev=new Set(a.hand.map(h=>h.uid)),next=new Set(b.hand.map(h=>h.uid));
  const lost=a.hand.filter(h=>!next.has(h.uid)&&!b.meRev.has(h.uid));
  const arrivals=b.hand.filter(h=>!prev.has(h.uid)).map(h=>{const x={uid:h.uid,id:h.id,kind:'?'};inst.set(h.uid,x);return x;});
  const disc=[...b.discard];for(const id of a.discard)sRemove(disc,id);for(const h of lost)sRemove(disc,h.id);
  for(const id of disc){const x={uid:null,id,kind:'?'};noUid.push(x);arrivals.push(x);}
  // An own-faction arrival is certainly a copy if its id is already a known original (or repeats in the arrivals).
  const origIds=new Set([...inst.values(),...noUid].filter(x=>x.kind==='orig').map(x=>x.id)),firstOwn=new Set();
  const d=a.deck-b.deck,c=arrivals.length-d,forced=[],mine=[];
  for(const x of arrivals){if(!own(x.id)||origIds.has(x.id)||firstOwn.has(x.id))forced.push(x);else{firstOwn.add(x.id);mine.push(x);}}
  if(c<forced.length||c>arrivals.length)complete=false;
  else{
   for(const x of forced)x.kind='copy';const k=c-forced.length;
   if(!k)for(const x of mine)x.kind='orig';else if(k===mine.length)for(const x of mine)x.kind='copy';
   else{const g={inst:mine,c:k};groups.push(g);for(const x of mine)x.kind=g;}
  }
  for(const [u] of b.foeRev)if(!a.foeRev.has(u))foeTurn.set(u,t);
  const spies=[...b.foeRev].filter(([u,id])=>id==='k3'&&!a.foeRev.has(u));
  if(spies.length){
   const revealDraw=d>=2||(d===1&&(b.handCount>=7||b.deck===0));
   const ids=[...new Set([...a.hand.filter(h=>!b.meRev.has(h.uid)).map(h=>h.id),...arrivals.filter(x=>revealDraw||x.kind!=='orig').map(x=>x.id)])];
   for(const [u] of spies){seenSpies.add(u);events.push({uid:u,turn:t,ids});}
  }
 }
 // Opponent Spies revealed outside the observed history: the copied card is one we are known to have held.
 for(const h of obs.me.hand)held.add(h.id);
 for(const c of [...obs.lanes.flatMap(l=>l.revealed.filter(x=>x.owner==='foe')),...obs.foe.destroyed])
  if(c.id==='k3'&&!seenSpies.has(c.uid))events.push({uid:c.uid,turn:0,ids:[...held]});
 return {complete,inst,noUid,groups,events,held:[...held],foeTurn};
}
function strategistRemember(obs){
 const m=strategistMemory[obs.side];
 if(obs.turn<m.turn||obs.turn===1)m.byTurn={}; // a new match
 m.turn=obs.turn;
 const budget=strategistFoeBudget(obs,m.byTurn[obs.turn-1]);
 if(!m.byTurn[obs.turn])m.byTurn[obs.turn]=strategistSnap(obs);
 const hist=strategistHistory(m,obs);
 return {budget,held:hist.held,hist};
}
// All sets of `k` unseen opponent cards whose total cost fits the budget (k <= 6, pool <= 12 cards).
function strategistHiddenSets(pool,k,budget,maxOriginals=Infinity){
 const out=[],cur=[];
 const rec=(i,sum,orig)=>{if(cur.length===k){out.push([...cur]);return;}
  for(let j=i;j<pool.length;j++){const x=pool[j],o=orig+(x.copy?0:1);if(sum+(x.def||x).cost>budget||o>maxOriginals)continue;cur.push(x);rec(j+1,sum+(x.def||x).cost,o);cur.pop();}};
 if(k)rec(0,0,0);return out;
}
const sShuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
// Our own unknown deck: the faction's originals not among our seen instances. Instances are classified by
// the history; ambiguous groups and unknown instances are resolved at random so that exactly 12 - deck
// originals were seen, each id at most once. Without a usable history: the count-only fallback.
function strategistOwnDeck(obs,hist){
 const F=CARDS.filter(d=>d.f===obs.me.faction),need=F.length-obs.me.deckCount;
 if(hist&&hist.complete){
  const list=[],used=new Set(),byUid=u=>hist.inst.get(u);
  const add=(u,id)=>{const x=u!=null&&byUid(u);list.push(x&&x.id===id?x:{id,kind:'?'});if(x)used.add(x);};
  for(const h of obs.me.hand)add(h.uid,h.id);
  for(const l of obs.lanes){for(const c of l.myPending)add(c.uid,c.id);for(const c of l.revealed)if(c.owner==='me')add(c.uid,c.id);}
  for(const x of obs.me.destroyed)add(x.uid,x.id);
  const pool=[...hist.inst.values()].filter(x=>!used.has(x)),free=[...hist.noUid];
  for(const id of obs.me.discard){let x=pool.find(y=>y.id===id);if(x)sRemove(pool,x);else{x=free.find(y=>y.id===id);if(x)sRemove(free,x);}list.push(x||{id,kind:'?'});}
  for(let attempt=0;attempt<30;attempt++){
   const copy=new Set();
   for(const g of hist.groups)for(const x of sShuffle([...g.inst]).slice(0,g.c))copy.add(x);
   const orig=[],ids=new Set();let ok=true;
   for(const x of sShuffle([...list])){
    const isOrig=x.kind==='orig'||(typeof x.kind==='object'&&!copy.has(x))||(x.kind==='?'&&F.some(d=>d.id===x.id)&&!ids.has(x.id)&&rand()<.5);
    if(!isOrig)continue;if(ids.has(x.id)||!F.some(d=>d.id===x.id)){ok=false;break;}ids.add(x.id);orig.push(x);
   }
   if(ok&&orig.length===need)return sShuffle(F.filter(d=>!ids.has(d.id)));
  }
 }
 strategistStats.ownFallbacks=(strategistStats.ownFallbacks||0)+1;
 return strategistUnknown(obs,'me',obs.me.deckCount,obs.me.deckCount).originals;
}
// Matching of seen opponent copies to distinct Spy events that could have produced them (Kuhn): the event
// copied a card with that id, is not the copy itself, and happened on an earlier turn than the copy's reveal.
function strategistMatch(copies,events){
 const owner=events.map(()=>-1);
 const can=(i,k)=>{const c=copies[i],e=events[k];return e.ids.includes(c.id)&&(c.uid==null||c.uid!==e.uid)&&(!c.turn||!e.turn||e.turn<c.turn);};
 const tryAssign=(i,vis)=>{for(const e of sShuffle(events.map((_,k)=>k)))if(can(i,e)&&!vis[e]){vis[e]=true;if(owner[e]<0||tryAssign(owner[e],vis)){owner[e]=i;return true;}}return false;};
 for(let i=0;i<copies.length;i++)if(!tryAssign(i,[]))return null;
 return owner;
}
// One sample of the opponent's unknown cards: its seen instances are split into originals and copies, copies
// are matched to distinct Spy events; the remaining copies come from unmatched events (a card of our hand at
// that moment). Face-down cards are a uniform legal set (energy, discount, surcharge) of unknown originals
// *and* unknown copies, leaving enough originals for the deck; the deck holds only originals, the hand the
// rest. Every count equals the public count; nothing is trimmed. Returns null when no legal sample is found.
function strategistFoeSample(obs,info,hiddenCount){
 const fac=obs.foe.faction,F=CARDS.filter(d=>d.f===fac),hist=info.hist;
 const foeTurn=hist?hist.foeTurn:new Map();
 const seen=[...obs.lanes.flatMap(l=>l.revealed.filter(c=>c.owner==='foe')),...obs.foe.destroyed].map(c=>({id:c.id,uid:c.uid,turn:foeTurn.get(c.uid)||0})).concat(obs.foe.discard.map(id=>({id,uid:null,turn:0})));
 const H=obs.foe.handCount,D=obs.foe.deckCount,C=H+D+hiddenCount+seen.length-F.length;
 const events=hist?hist.events:[];
 if(C<0)return null;
 for(let attempt=0;attempt<40;attempt++){
  const origIds=new Set(),copyIds=[];
  for(const x of sShuffle([...seen])){
   const own=F.some(d=>d.id===x.id)&&!origIds.has(x.id),copyOk=events.some(e=>e.ids.includes(x.id)&&e.uid!==x.uid);
   if(own&&(!copyOk||rand()<.5))origIds.add(x.id);else copyIds.push(x);
  }
  const K=C-copyIds.length,U=F.filter(d=>!origIds.has(d.id));
  if(K<0||U.length<D||U.length+K!==H+D+hiddenCount)continue;
  const own=strategistMatch(copyIds,events);if(!own)continue;
  const free=events.filter((e,k)=>own[k]<0&&e.ids.length);if(free.length<K)continue;
  const copies=sShuffle([...free]).slice(0,K).map(e=>{const r=rand();return {def:CARDS.find(d=>d.id===e.ids[Math.floor(r*e.ids.length)]),copy:true};});
  const pool=[...U.map(def=>({def,copy:false})),...copies];
  const sets=strategistHiddenSets(pool,hiddenCount,info.budget.budget,U.length-D);
  if(hiddenCount&&!sets.length)continue;
  const pick=hiddenCount?sets[Math.floor(rand()*sets.length)]:[];
  const rest=pool.filter(x=>!pick.includes(x)),origRest=sShuffle(rest.filter(x=>!x.copy));
  const deck=origRest.slice(0,D),hand=sShuffle([...origRest.slice(D),...rest.filter(x=>x.copy)]);
  if(hand.length!==H||deck.length!==D)continue;
  return {hidden:pick,deck,hand};
 }
 return null;
}
// Samples one world into the sandbox state st (built by TACTICIAN_API.state); world-only: runs inside runAiSandbox.
// The opponent's unknown cards come from strategistFoeSample; if no legal sample exists, its face-down cards
// are effect-free unknown cards and the hand and deck keep their public sizes. Our deck from strategistOwnDeck.
function strategistWorld(obs,st,info){
 aiWorldOnly();
 const o=obs.side,f=other(o);
 const card=(def,owner)=>({uid:-(++strategistStats.rollouts)-1e6,def,owner,lane:-1,buff:0,revealed:false,pending:false,paid:0,usedDisc:false,usedSurcharge:false,flash:null});
 const hidden=sShuffle(obs.lanes.flatMap(l=>Array(l.foePendingCount).fill(l.lane)));
 let s=strategistFoeSample(obs,info,hidden.length);
 if(!s){
  strategistStats.foeFallbacks=(strategistStats.foeFallbacks||0)+1;
  const u=strategistUnknown(obs,'foe',obs.foe.handCount+obs.foe.deckCount+hidden.length,obs.foe.deckCount),fill=(a,n)=>a.slice(0,n).concat(Array(Math.max(0,n-a.length)).fill(AI_UNKNOWN_CARD));
  const orig=[...u.originals],deck=fill(orig.splice(0,obs.foe.deckCount),obs.foe.deckCount);
  s={hidden:hidden.map(()=>({def:AI_UNKNOWN_CARD})),deck:deck.map(def=>({def})),hand:fill(orig,obs.foe.handCount).map(def=>({def}))};
 }
 hidden.forEach((l,i)=>{const c=card(s.hidden[i].def,f);c.lane=l;c.pending=true;c.copy=!!s.hidden[i].copy;st.board[l].push(c);});
 st.deck[f]=s.deck.map(x=>card(x.def,f));
 st.hand[f]=s.hand.map(x=>Object.assign(card(x.def,f),{copy:!!x.copy}));
 const mine=strategistOwnDeck(obs,info.hist),fill=(a,n)=>a.slice(0,n).concat(Array(Math.max(0,n-a.length)).fill(AI_UNKNOWN_CARD));
 st.deck[o]=fill(mine,obs.me.deckCount).map(d=>card(d,o));
 const known=new Set(obs.lanes.filter(l=>l.location).map(l=>l.location)),locs=sShuffle(LOCS.filter(L=>!known.has(L.id)));
 st.locs=st.locs.map((L,i)=>st.locRev[i]?L:locs.pop());
 return st;
}
// Engine-rule playout in the sandbox from the current reveal to the horizon; returns the value for o. World-only.
function strategistPlayout(obs,o,horizon){
 aiWorldOnly();
 const choose=q=>{const sc=q.score||((c)=>c.def.power+c.def.cost*.75);return q.options.reduce((b,x)=>b===null||sc(x)>sc(b)?x:b,null);};
 for(;;){
  G.phase='reveal';sandboxReveal(initiative(),choose);
  if(G.turn>=6){const r=matchOutcome().res;return r===o?1:r===null?.5:0;}
  if(G.turn>=horizon)return TACTICIAN_API.value({...observe(o),turn:G.turn},o,null);
  beginTurnState();G.phase='plan';noviceAiPlan('e');noviceAiPlan('p');
 }
}
function strategistPlan(ctx){
 strategistStats.calls++;
 const obs=ctx.observation;if(obs.phase!=='plan')return;
 const base=TACTICIAN_API.state(obs);let fallback=null;
 try{
  const info=strategistRemember(obs);
  const plans=TACTICIAN_API.plans(obs,base),scored=plans.map(p=>({p,v:TACTICIAN_API.evaluate(obs,base,p)}));
  const order=[...scored].sort((a,b)=>b.v-a.v);fallback=order[0].p;
  const cands=order.slice(0,STRATEGIST.candidates);if(!cands.some(c=>!c.p.length))cands.push(scored[0]);
  const o=obs.side,f=other(o),foeToAct=o==='e'&&!obs.lanes.some(l=>l.foePendingCount);
  const horizon=obs.turn>=4?6:Math.min(6,obs.turn+STRATEGIST.horizonEarly);
  const total=cands.map(()=>0),runs=cands.map(()=>0);
  const evalWorld=(w,ids)=>{
   const seed=(0x51ed27*(w+1)+obs.turn*977+(o==='p'?13:29))>>>0;
   const world=runAiSandbox(TACTICIAN_API.clone(base),seed,()=>strategistWorld(obs,TACTICIAN_API.clone(base),info));
   // The opponent sees only how many cards we placed per location, so its likely answer (the
   // Tactician's choice from its view of this sampled world) is shared by candidates with the same counts.
   const answers=new Map();
   for(const i of ids){const c=cands[i];runs[i]++;total[i]+=runAiSandbox(TACTICIAN_API.clone(world),seed^0x9e37,()=>{
    for(const [uid,l] of c.p)place(o,G.hand[o].find(x=>x.uid===uid),l);
    if(foeToAct&&STRATEGIST.modelAnswer){
     const sig=[0,1,2].map(l=>c.p.filter(x=>x[1]===l).length).join();
     if(!answers.has(sig)){answers.set(sig,runAiSandbox(TACTICIAN_API.clone(G),seed^0x5bd1,()=>{
      TACTICIAN_API.answer(aiContext(f));
      return G.board.flatMap(l=>l.filter(x=>x.owner===f&&x.pending).map(x=>[x.uid,x.lane]));}));}
     for(const [uid,l] of answers.get(sig)){const x=G.hand[f].find(y=>y.uid===uid);if(x&&canPlay(f,l))place(f,x,l);}
    }
    return strategistPlayout(obs,o,horizon);});}
  };
  // Successive halving: every candidate on the first worlds, the best few on more worlds
  // (the same worlds and seeds for all candidates, so differences come from the plans).
  const all=cands.map((_,i)=>i),mean=i=>total[i]/runs[i]+cands[i].v*1e-3;
  for(let w=0;w<STRATEGIST.worlds;w++)evalWorld(w,all);
  const finalists=[...all].sort((a,b)=>mean(b)-mean(a)||a-b).slice(0,STRATEGIST.finalists);
  for(let w=STRATEGIST.worlds;w<STRATEGIST.worlds+STRATEGIST.finalWorlds;w++)evalWorld(w,finalists);
  let best=finalists[0];for(const i of finalists)if(mean(i)>mean(best)+1e-9)best=i;
  for(const [uid,l] of cands[best].p)if(!ctx.play(uid,l))break;
 }catch(err){
  strategistStats.fallbacks++;
  for(const [uid,l] of fallback||[])if(!ctx.play(uid,l))break;
  const why=String(err&&err.message||err).slice(0,160);strategistStats.fallbackCauses[why]=(strategistStats.fallbackCauses[why]||0)+1;
  if(!fallback)strategistStats.fallbacksWithoutPlan++;
 }
}
registerAiStrategy({id:STRATEGIST.id,version:STRATEGIST.version,name:'Стратег',plan:strategistPlan,choose:(ctx,req)=>TACTICIAN_API.choose(ctx,req)});

/* ================= ПРОКРУТКА КОЛОДЫ АСТРОМАНТКИ ================= */
function chooseAstroCard(title,cards,owner,scoreFn,optional=false,effect=null){
 if(!cards.length)return Promise.resolve(null);
 const score=scoreFn||((c)=>c.def.power+c.def.cost*.75);
 if(owner!=='p'||!matchView.chooseCard)return Promise.resolve(aiChoose(owner,'card',title,cards,score,optional,effect));
 const boardCards=cards.every(c=>c.revealed&&c.lane>=0);
 return matchView.chooseCard(boardCards?'board-card':'list-card',title,cards,optional);
}
function takeTopOptions(owner,count,chosen,restToBottom=true){
 const deck=G.deck[owner],opts=deck.splice(Math.max(0,deck.length-count));
 if(!opts.length)return null;
 const c=chosen?chosen(opts,owner):opts.reduce((best,x)=>!best||x.def.power+x.def.cost*.75>best.def.power+best.def.cost*.75?x:best,null);
 if(c){if(G.hand[owner].length<7)G.hand[owner].push(c);else deck.push(c);}
 const rest=opts.filter(x=>x!==c);
 if(restToBottom)deck.unshift(...rest);else deck.push(...rest);
 return c;
}
function chooseAstroLane(title,lanes,owner,scoreFn,optional=false,effect=null){
 if(!lanes.length)return Promise.resolve(null);
 const score=scoreFn||(()=>0);
 if(owner!=='p'||!matchView.chooseLane)return Promise.resolve(aiChoose(owner,'lane',title,lanes,score,optional,effect));
 return matchView.chooseLane(title,lanes,optional);
}
function astroLaneScore(l,owner,mode){
 const foe=other(owner),diff=laneTotal(l,owner)-laneTotal(l,foe),L=loc(l);
 if(mode==='block')return cardsIn(l,foe).length*2+(Math.abs(diff)<=6?4:0)+laneTotal(l,foe)*.05;
 if(mode==='suppress'){const w={arena:8,tower:7,fog:6,well:5,forge:4,observatory:4,treasury:3,library:2,waste:2};return (w[L.id]||0)+(Math.abs(diff)<=8?2:0);}
 return -Math.abs(diff)+(laneWinner(l)===owner?1:0);
}
function openMoveLanes(owner,from){return [0,1,2].filter(l=>G.locRev[l]&&l!==from&&canPlay(owner,l));}
// GIFTED-004B (#42): Astromancer effects are one generator of choice requests, so the same rules run
// in the real match (resolveAstroCard waits for the UI/AI choice) and synchronously in the AI sandbox.
function* astroSteps(c){
 const o=c.owner,foe=other(o),id=c.def.id;
 if(id==='a5'&&G.turn<6){
  const lanes=[0,1,2].filter(l=>G.locRev[l]&&canPlay(foe,l,G.turn+1));
  const target=yield {kind:'lane',effect:id,title:'Лунная сова: выбери локацию для блока',options:lanes,owner:o,score:l=>astroLaneScore(l,o,'block')};
  if(target!==null){G.blockedUntil[foe][target]=G.turn+1;say(tx('log.blocked',`⛔ Соперник не сможет играть в ${loc(target).name} на следующем ходу`,{loc:locName(loc(target))}));}
 }
 if(id==='a7'&&G.turn<6){
  const lanes=[0,1,2].filter(l=>G.locRev[l]);
  const target=yield {kind:'lane',effect:id,title:'Галактика: выбери правило для отключения',options:lanes,owner:o,score:l=>astroLaneScore(l,o,'suppress')};
  if(target!==null){G.locDisabledUntil[target]=G.turn+1;say(tx('log.suppressed',`⏸ Правило локации «${loc(target).name}» отключено на следующем ходу`,{loc:locName(loc(target))}));}
 }
 if(id==='a9'){
  for(const lane of [0,1,2].filter(l=>l!==c.lane)){
   const targets=cardsIn(lane,o);
   if(!targets.length)continue;
   const target=yield {kind:'card',effect:id,title:`Колесо судьбы: выбери карту в локации «${loc(lane).name}»`,options:targets,owner:o,score:t=>{
    const diff=laneTotal(lane,o)-laneTotal(lane,foe);
    return -Math.abs(diff)+(diff<0?1:0)+(laneWinner(lane)===o?0.25:0);
   }};
   if(target){buff(target,2);say(tx('log.wheel',`🎡 «${target.def.name}» получила +2 силы`,{card:cardName(target.def)}));}
  }
 }
 if(id==='a10'){
  const n=3,opts=G.deck[o].slice(-n);
  if(opts.length){const choice=yield {kind:'card',effect:id,title:'Астромантка: выбери карту',options:opts,owner:o};takeTopOptions(o,n,()=>choice);}
  if(G.hand[foe].length){
   const target=yield {kind:'card',effect:id,title:'Астромантка: выбери карту соперника для сброса',options:G.hand[foe],owner:o,score:x=>x.def.cost+power(x)*.5};
   if(target){G.hand[foe].splice(G.hand[foe].indexOf(target),1);G.discard[foe].push(target);draw(foe);}
  }
 }
 if(id==='a12'){
  const sources=allRev(o).filter(t=>t!==c&&openMoveLanes(o,t.lane).length);
  if(sources.length){
   const source=yield {kind:'card',effect:id,title:'Сверхновая: выбери свою карту для перемещения',options:sources,owner:o,optional:true,score:t=>{
    const lanes=openMoveLanes(o,t.lane);
    const best=lanes.reduce((score,l)=>Math.max(score,astroLaneScore(l,o,'move')),0);
    return power(t)+best*.15;
   }};
   if(source){
    const lanes=openMoveLanes(o,source.lane);
    const target=yield {kind:'lane',effect:id,title:'Сверхновая: выбери новую локацию',options:lanes,owner:o,optional:true,score:l=>astroLaneScore(l,o,'move')};
    if(target!==null)moveCard(source,target);
   }
  }
 }
}
async function resolveAstroCard(c){if(aiWorldRefusesAsync())return;
 const it=astroSteps(c);let r=it.next();
 while(!r.done){const q=r.value;
  r=it.next(await (q.kind==='lane'?chooseAstroLane(q.title,q.options,q.owner,q.score,q.optional,q.effect):chooseAstroCard(q.title,q.options,q.owner,q.score,q.optional,q.effect)));}
}
/* ================= РАСКРЫТИЕ ================= */
// GIFTED-003 (#38): the side with more total power of already revealed cards (same values as the
// lane scores) reveals all its cards first; an exact tie is decided once per turn, 50/50.
function initiative(){
 let p=0,e=0;for(let l=0;l<3;l++){p+=laneTotal(l,'p');e+=laneTotal(l,'e');}
 return p!==e?(p>e?'p':'e'):(rand()<.5?'p':'e');
}
// Reveal steps shared by the real match (endTurn) and the synchronous AI sandbox (GIFTED-004B).
function revealOrder(first){
 const pend=o=>{const r=[];G.board.forEach(l=>l.forEach(c=>{if(c.pending&&c.owner===o)r.push(c);}));return r.sort((a,b)=>a.uid-b.uid);};
 return [...pend(first),...pend(other(first))];
}
function revealCard(c){
 c.revealed=true;c.pending=false;c.revAt=now();
 say(tx(c.owner==='p'?'log.reveal.p':'log.reveal.e',`${c.owner==='p'?'Ты':'Враг'}: «${c.def.name}»`,{card:cardName(c.def)}));
 const tr=G.trap[c.lane];if(tr[other(c.owner)]){tr[other(c.owner)]=false;buff(c,-3);say(tx('log.trap',`🪤 Капкан! «${c.def.name}» −3`,{card:cardName(c.def)}));}
 const L=loc(c.lane);if(L&&!locationRuleDisabled(c.lane)&&L.onPlay)L.onPlay(c);
 if(c.def.onReveal&&c.lane>=0)c.def.onReveal(c);
}
const hasAstroChoice=c=>c.def.f==='ast'&&['a3','a5','a7','a9','a10','a12'].includes(c.def.id);
function endOfTurnEffects(){
 let any=false;
 for(const c of allRev())if(c.def.endTurn){c.def.endTurn(c);any=true;}
 for(let l=0;l<3;l++){const L=loc(l);if(L&&!locationRuleDisabled(l)&&L.endTurn){L.endTurn(l);any=true;}}
 return any;
}
// AI worlds (GIFTED-004E B4). runAiSandbox(state,seed,fn) runs fn on a hypothetical state with its own random
// stream seededRng(seed); the real G, uid counter, log and the previous stream are restored afterwards, so a
// world cannot change the match or its RNG. The supported contract is synchronous only:
//  - fn must be a plain synchronous function: async functions, generators and async generators are refused
//    before the world is installed;
//  - while any world is active, explicitly scheduled work is refused: timers, microtasks and promise reactions
//    (then/catch/finally) throw. This does NOT stop a native `await`: its continuation is not scheduled through
//    any of these APIs;
//  - a thenable result is refused (after the restore);
//  - a world is a plain hypothetical match: no tutorial hooks (NO_MATCH_HOOKS) and no view (NO_MATCH_VIEW);
//  - no async function of the game can run inside a world: every async function starts with
//    `if(aiWorldRefusesAsync())return;`, so when it is called inside a world (in any way: directly, through an alias,
//    a data property, a callback...) it returns before its body and before any await, and the world fails
//    synchronously after the restore. No promise is rejected, nothing is left unhandled. The rule is checked by
//    scripts/check-ai-boundary.cjs (scope: the trusted code of this repository, not isolation against foreign scripts).
//    See docs/audit-004e/b4-ai-boundary.md.
// aiWorldDepth counts the active worlds; functions that read the world state or draw from its stream start
// with aiWorldOnly() and cannot run against the real match.
let aiWorldDepth=0;
const AI_WORLD_REFUSED=[async function(){},function*(){},async function*(){}].map(f=>Object.getPrototypeOf(f));
function aiWorldOnly(){if(!aiWorldDepth)throw Error('AI world function called outside runAiSandbox');}
// First statement of every async function of the game: outside a world it does nothing; inside one it counts the
// refusal (the world then fails) and tells the async function to return at once, before any effect or await.
let aiWorldAsyncRefused=0;
function aiWorldRefusesAsync(){if(!aiWorldDepth)return false;aiWorldAsyncRefused++;return true;}
function aiWorldDeferred(){throw Error('asynchronous work inside an AI world');}
function runAiSandbox(state,seed,fn){
 if(typeof fn!=='function'||AI_WORLD_REFUSED.includes(Object.getPrototypeOf(fn)))throw TypeError('runAiSandbox: the world callback must be a plain synchronous function');
 const blocked=[];
 if(!aiWorldDepth)for(const [o,k] of [[globalThis,'setTimeout'],[globalThis,'setInterval'],[globalThis,'setImmediate'],[globalThis,'queueMicrotask'],
  [globalThis,'requestAnimationFrame'],[globalThis,'requestIdleCallback'],[Promise.prototype,'then']])if(typeof o[k]==='function'){blocked.push([o,k,o[k]]);o[k]=aiWorldDeferred;}
 aiWorldDepth++;const view=matchView,hooks=matchHooks,refused=aiWorldAsyncRefused;matchView=NO_MATCH_VIEW;matchHooks=NO_MATCH_HOOKS;let r;
 try{r=aiWorldEnter(state,seed,fn);}finally{aiWorldDepth--;matchView=view;matchHooks=hooks;for(const [o,k,f] of blocked)o[k]=f;}
 if(aiWorldAsyncRefused!==refused)throw Error('runAiSandbox: an async function was started inside the world (refused before its body)');
 if(r!==null&&(typeof r==='object'||typeof r==='function')&&typeof r.then==='function')throw TypeError('runAiSandbox: the world returned a thenable (asynchronous work)');
 return r;
}
function aiWorldEnter(state,seed,fn){
 const saved={G,UID,logLines,rng};
 G=state;logLines=[];rng=seededRng(seed);
 try{return fn();}finally{G=saved.G;UID=saved.UID;logLines=saved.logLines;rng=saved.rng;}
}
// Synchronous reveal of the sandbox state in the given order, with the same rules as endTurn.
function sandboxReveal(first,choose){
 for(const c of revealOrder(first)){
  if(c.lane<0)continue;
  revealCard(c);
  if(hasAstroChoice(c)){const it=astroSteps(c);let r=it.next();while(!r.done)r=it.next(r.value.options.length?choose(r.value):null);}
 }
 endOfTurnEffects();
}
const sleep=ms=>FAST?Promise.resolve():new Promise(r=>setTimeout(r,ms));
async function endTurn(){if(aiWorldRefusesAsync())return;
 if(G.phase!=='plan')return;
 if(matchHooks.endBlocked&&matchHooks.endBlocked()){matchView.changed();return;}
 const session=G;
 G.phase='reveal';G.sel=null;matchView.changed();
 const first=initiative();
 say(first==='p'?tx('log.first.p','Твои карты раскрываются первыми'):tx('log.first.e','Карты врага раскрываются первыми'));
 for(const c of revealOrder(first)){
  if(c.lane<0)continue;
  revealCard(c);
  if(hasAstroChoice(c))await resolveAstroCard(c);
  matchView.changed();await sleep(650);if(G!==session)return;
 }
 const any=endOfTurnEffects();
 if(any){matchView.changed();await sleep(500);if(G!==session)return;}
 if(matchHooks.afterReveal){matchHooks.afterReveal();return;}
 if(G.turn>=6)finish();else startTurn();
}

// Match result by the rules: more locations won; on equal locations, more total power; else a draw.
function matchOutcome(){
 let w={p:0,e:0};const lanes=[];
 for(let l=0;l<3;l++){const x=laneWinner(l);if(x)w[x]++;lanes.push({p:laneTotal(l,'p'),e:laneTotal(l,'e'),w:x,L:G.locs[l]});}
 let res;
 if(w.p!==w.e)res=w.p>w.e?'p':'e';
 else{const tp=lanes.reduce((s,x)=>s+x.p,0),te=lanes.reduce((s,x)=>s+x.e,0);res=tp===te?null:(tp>te?'p':'e');}
 return {w,lanes,res};
}
function finish(){
 const finishedSession=G;
 const resultVersion=resultViewVersion;
 G.phase='over';matchView.changed();
 const {w,lanes,res}=matchOutcome();
 G.result=res;
 if(matchHooks.finish){matchHooks.finish(w,lanes);return;}
 if(matchView.result)matchView.result({w,lanes,res},finishedSession,resultVersion);
}

/* ================= ОТРИСОВКА ================= */
const $=id=>HAS_DOM?document.getElementById(id):null;
// Display-only language helpers (never reached from rules or AI worlds).
function pluralForm(n){try{return new Intl.PluralRules(LANG).select(n);}catch{return n===1?'one':'other';}}
function fmtNum(n){try{return new Intl.NumberFormat(LANG).format(n);}catch{return String(n);}}
// txn(key, russian, n, params): a count message; the translation gives one template per plural category.
function txn(key,ru,n,params){
 const forms=LOCALE&&LOCALE.strings[key];
 if(!forms||typeof forms!=='object')return ru;
 const form=forms[pluralForm(n)];
 return fillText(typeof form==='string'?form:forms.other,{...params,n:fmtNum(n)});
}
// Library text without the leading type tag ("Артефакт."/"Герой.", shown as a badge instead).
function libraryText(d){const re=LOCALE&&LOCALE.tagPrefix?new RegExp(LOCALE.tagPrefix):/^(Артефакт|Герой)\.\s*/;return cardText(d).replace(re,'');}
// Titles of the Astromancer choices: the engine keeps its Russian titles (the AI reads them), the screen
// shows the current language. Keyed by the card effect; Wheel of Fortune names the location of its options.
const CHOICE_TITLES={'Лунная сова: выбери локацию для блока':'choice.a5','Галактика: выбери правило для отключения':'choice.a7',
 'Астромантка: выбери карту':'choice.a10.pick','Астромантка: выбери карту соперника для сброса':'choice.a10.discard',
 'Сверхновая: выбери свою карту для перемещения':'choice.a12.card','Сверхновая: выбери новую локацию':'choice.a12.lane'};
function choiceTitle(c){
 if(!LOCALE)return c.title;
 if(c.title.startsWith('Колесо судьбы: ')){const card=c.cards&&c.cards[0],L=card&&card.lane>=0?loc(card.lane):null;return L?tx('choice.a9',c.title,{loc:locName(L)}):c.title;}
 return CHOICE_TITLES[c.title]?tx(CHOICE_TITLES[c.title],c.title):c.title;
}
function cardInfo(c){const F=FACTIONS[c.def.f];
 return `<b>${c.def.icon} ${cardName(c.def)}</b><span class="tag" style="background:${F.color}33;color:${F.color}">${facName(c.def.f)}</span>
 <span class="tag" style="background:#2563eb33;color:#93b4ff">⚡${c.def.cost}</span><span class="tag" style="background:#ffffff1a">⚔ ${c.revealed?power(c):c.def.power}</span><br>${cardText(c.def)}`;}
function miniCard(c){
 if(c.owner==='e'&&!c.revealed)return `<div class="mc back" data-uid="${c.uid}" aria-label="${tx('aria.hiddenCard','Закрытая карта')}"></div>`;
 const p=power(c),d=p-c.def.power;
 const fl=c.flash&&now()-c.flash.at<800?`<span class="fl ${c.flash.up?'up':'dn'}">${c.flash.t}</span>`:'';
 const pop=c.revAt&&now()-c.revAt<500?' pop':'';
 const astroTarget=astroChoice&&astroChoice.kind==='board-card'&&astroChoice.cards.some(x=>x.uid===c.uid);
 return `<div class="mc f-${c.def.f}${c.pending?' pending':''}${pop}${astroTarget?' astro-card-target':''}" data-uid="${c.uid}">${face(c.def)}<span class="cost">${c.def.cost}</span><span class="pw ${d>0?'up':d<0?'dn':''}">${p}</span>${fl}</div>`;
}
function slots(l,o){const cs=G.board[l].filter(c=>c.owner===o);const cap=capOf(l);let h='';
 for(let i=0;i<4;i++){if(cs[i])h+=miniCard(cs[i]);else h+=i<cap?'<div class="slot"></div>':'<div class="slot" style="border:none"></div>';}
 return `<div class="slots">${h}</div>`;}
function tableDeck(owner){
 const n=G.deck[owner].length;
 return '<div class="table-deck'+(n?'':' empty')+'" role="img" aria-label="'+txn('aria.deck','Колода: '+n+' карт',n)+'"><span>'+n+'</span></div>';
}
function tableReserves(){
 return '<div class="opponent-fan" role="img" aria-label="'+txn('aria.oppHand','Рука соперника: '+G.hand.e.length+' карт',G.hand.e.length)+'">'+G.hand.e.map((_,i)=>'<i class="card-back" style="--i:'+i+';--n:'+G.hand.e.length+'"></i>').join('')+'</div>'+tableDeck('e');
}
/* ================= ПОРТ ОТОБРАЖЕНИЯ (UI) ================= */
// The browser implementation of matchView (GIFTED-004E B2): redraw, result dialog, the human seat's choices.
let astroChoice=null,cancelDrag=()=>{};
function finishAstroChoice(value){
 if(!astroChoice)return;
 const resolve=astroChoice.resolve;astroChoice=null;G.info=null;endBoardView();render();resolve(value);
}
// UI-A (#94): the minimum of UI-06 (#53), moved into A by Architect 7430221987 / 7430308795 and PO 7431361803.
// While a choice of the human seat is open, «View game board» shows the board, the location rules and the own hand;
// «Return to selection» brings back the same panel. Pure view state (a class on <body>): astroChoice and its promise
// are not touched, nothing is drawn or executed again; while viewing every other tap, press and drag on the table is
// swallowed, so no game action can happen. UI adapter only: no engine, rule, RNG or hidden-information change.
function endBoardView(){if(HAS_DOM&&document.body&&document.body.classList)document.body.classList.remove('gg-view-board');}
function choiceToolsTexts(){if(!HAS_DOM||typeof document.querySelector!=='function')return;
 const v=document.querySelector('#viewBoardBtn'),b=document.querySelector('#backToChoiceBtn');
 if(v)v.textContent=tx('choice.viewBoard','Посмотреть игровой стол');if(b)b.textContent=tx('choice.back','Вернуться к выбору');}
function installChoiceTools(){if(!HAS_DOM||typeof document.addEventListener!=='function'||typeof document.querySelector!=='function'||!document.querySelector('#viewBoardBtn'))return;
 const viewing=()=>document.body.classList.contains('gg-view-board');
 const swallow=e=>{if(!viewing())return;if(!astroChoice){endBoardView();return;}
  const t=e.target;if(t&&t.closest&&t.closest('#backToChoiceBtn'))return;
  if(t&&t.closest&&t.closest('#app')){e.stopPropagation();if(e.type==='click')e.preventDefault();}};
 for(const type of ['click','pointerdown','mousedown','touchstart','dragstart'])document.addEventListener(type,swallow,true);
 document.addEventListener('click',e=>{const t=e.target;if(!t||!t.closest)return;
  if(t.closest('#viewBoardBtn')){if(astroChoice)document.body.classList.add('gg-view-board');}
  else if(t.closest('#backToChoiceBtn'))endBoardView();},true);
 choiceToolsTexts();}
function astroChoiceHtml(){
 if(!astroChoice)return '';
 const c=astroChoice,title=escapeHtml(choiceTitle(c));
 let options='';
 if(c.kind==='list-card')options=`<div class="astro-inline-options">${c.cards.map((card,i)=>`<button class="astro-inline-option" data-i="${i}" type="button"><b>${card.def.icon||'✦'} ${escapeHtml(cardName(card.def))}</b><span>⚡ ${card.def.cost} · ⚔ ${card.def.power}</span><small>${escapeHtml(cardText(card.def)||tx('card.noEffect','Без эффекта.'))}</small></button>`).join('')}</div>`;
 const prompt=c.kind==='board-card'?tx('choice.prompt.board','Нажми на подсвеченную карту на столе.'):c.kind==='lane'?tx('choice.prompt.lane','Нажми на одну из подсвеченных локаций.'):tx('choice.prompt.list','Выбери карту из списка.');
 return `<section class="astro-inline"><header><b>${title}</b><span>${prompt}</span></header>${options}${c.optional?'<button class="astro-skip" type="button">'+tx('choice.skip','Оставить как есть')+'</button>':''}</section>`;
}
function escapeHtml(value){return String(value).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));}
function showMatchResult({w,lanes,res},finishedSession,resultVersion){
 setTimeout(()=>{
  if(G!==finishedSession||resultViewVersion!==resultVersion||G.phase!=='over'||gameMode!=='normal')return;
  const t=res==='p'?tx('result.win','Победа! 🏆'):res==='e'?tx('result.loss','Поражение'):tx('result.draw','Ничья');
  openOv(`<h2>${t}</h2><p>${tx('result.locs',`Локации: ты ${w.p} — враг ${w.e}`,{p:w.p,e:w.e})}${w.p===w.e?tx('result.tiebreak',' (решила общая сила)'):''}</p>
  <div class="res">${lanes.map(x=>`<div>${x.L.icon} ${locName(x.L)}<b style="color:${x.w==='p'?'var(--good)':x.w==='e'?'var(--bad)':'var(--mut)'}">${x.p} : ${x.e}</b></div>`).join('')}</div>
  <div class="row"><button class="btn" id="again">${tx('result.again','Ещё партию')}</button><button class="btn sec" id="pick">${tx('result.pick','Сменить героя')}</button><button class="btn sec" id="resultHome">${tx('result.home','Главное меню')}</button></div>`);
  document.getElementById('again').onclick=()=>{closeOv();newGame(G.fac.p);};
  document.getElementById('pick').onclick=()=>heroPick();
  document.getElementById('resultHome').onclick=()=>{leaveMatch();tutorialActive=false;splashScreen();};
 },700);
}
const UI_VIEW=Object.freeze({
 changed:()=>render(),
 result:showMatchResult,
 chooseCard:(kind,title,cards,optional)=>new Promise(resolve=>{
  astroChoice={kind,title,cards,resolve,optional};
  cancelDrag();G.info=null;render();
 }),
 chooseLane:(title,lanes,optional)=>new Promise(resolve=>{
  astroChoice={kind:'lane',title,lanes,resolve,optional};
  cancelDrag();G.info=null;render();
 }),
});
if(HAS_DOM)matchView=UI_VIEW;
function render(){
 if(!HAS_DOM||!G)return;
 $('menuBtn').hidden=gameMode!=='normal';
 $('menuBtn').disabled=G.phase!=='plan';
 const PF=FACTIONS[G.fac.p],EF=FACTIONS[G.fac.e];
 $('opponentReserve').innerHTML=tableReserves();
 $('playerDeck').innerHTML=tableDeck('p');
 $('eWho').innerHTML=`${avImg(G.fac.e)}<b>${facName(G.fac.e)}</b><span class="muted">${tx('who.enemy',`рука ${G.hand.e.length} · колода ${G.deck.e.length}`,{hand:G.hand.e.length,deck:G.deck.e.length})}</span>`;
 $('pWho').innerHTML=`${avImg(G.fac.p)}<b>${facName(G.fac.p)}</b><span class="muted">${tx('who.player',`колода ${G.deck.p.length}`,{deck:G.deck.p.length})}</span>`;
 $('turn').textContent=tx('turn',`Ход ${G.turn}/6`,{turn:G.turn});
 const sel=G.sel&&G.hand.p.find(c=>c.uid===G.sel);
 let b='';
 for(let l=0;l<3;l++){
  const L=loc(l),wp=laneWinner(l),blocked=G.blockedUntil.p[l]===G.turn,foeBlocked=G.blockedUntil.e[l]===G.turn,suppressed=L&&locationRuleDisabled(l);
  const astroLaneTarget=astroChoice&&astroChoice.kind==='lane'&&astroChoice.lanes.includes(l);
  const can=sel&&G.phase==='plan'&&canPlay('p',l)&&effCost('p',sel)<=G.turn-G.spent.p;
  const status=laneStatusText(l);
  b+=`<div class="lane${can?' can':''}${blocked?' locked':''}${astroLaneTarget?' astro-lane-target':''}" data-l="${l}">${slots(l,'e')}
   <div class="loc${L?'':' hidden'}${blocked?' blocked':''}${suppressed?' suppressed':''}" data-l="${l}" style="${L?`background:linear-gradient(#160f0950,#160f09bb),url(${IMG[LOCIMG[L.id]]}) center/cover`:''}"><div class="sc${wp==='e'?' win':''}">${laneTotal(l,'e')}</div>
   ${status?`<span class="st-mark loc-status ${blocked?'st-own':foeBlocked?'st-foe':'st-off'}" data-l="${l}" aria-hidden="true">${blocked?'⛔▾':foeBlocked?'⛔▴':'⏸'}</span><button type="button" class="ln loc-status ${blocked?'st-own':foeBlocked?'st-foe':'st-off'}" data-l="${l}" aria-label="${locName(L)}. ${status}">${locName(L)}</button>`:`<div class="ln">${L?locName(L):tx('lane.unknown','Неизведанная земля')}</div>`}<div class="lt">${L?locText(L):tx('lane.opensOn','Откроется на ходу '+(l+1),{turn:l+1})}</div>
   <div class="sc${wp==='p'?' win':''}">${laneTotal(l,'p')}</div></div>${slots(l,'p')}</div>`;}
 $('board').innerHTML=b;
 {const lg=$('log');if(typeof lg.replaceChildren==='function'&&typeof document.createElement==='function'){lg.replaceChildren(...logLines.map((t,i)=>{const s=document.createElement('span');s.className='log-line';s.textContent=(i?' · ':'')+t;return s;}));}else lg.textContent=logLines.join(' · ');}
 const left=G.turn-G.spent.p;
 $('energy').textContent=tx('energy',`Энергия ${left}/${G.turn}`,{left,turn:G.turn})+(surchargeOf('p')?tx('energy.surcharge',' · +1 к следующей карте'):'');
 $('end').disabled=G.phase!=='plan';
 $('end').textContent=G.phase==='plan'?(G.turn===6?tx('end.final','Финальный ход'):tx('end.turn','Завершить ход')):tx('end.reveal','Раскрытие…');
 $('hand').innerHTML=G.hand.p.map(c=>{const ec=effCost('p',c);
  return `<div role="button" tabindex="0" aria-label="${tx('hand.aria',`${c.def.name}, энергия ${ec}, сила ${c.def.power}`,{name:cardName(c.def),cost:ec,power:c.def.power})}" class="hc f-${c.def.f}${G.sel===c.uid?' sel':''}${ec>left?' dim':''}" data-uid="${c.uid}">${face(c.def)}<span class="cost${ec<c.def.cost?' cheap':ec>c.def.cost?' taxed':''}">${ec}</span><div class="nm">${cardName(c.def)}</div><span class="pw">${c.def.power}</span></div>`;}).join('')||'<div style="color:var(--mut);font-size:12px;padding:30px 6px">'+tx('hand.empty','Рука пуста')+'</div>';
 const ic=G.info;
 $('info').innerHTML=astroChoice?astroChoiceHtml():ic?ic:(G.phase==='plan'?tx('info.plan','Выбери карту в руке, затем нажми на локацию. Нажми на свою выложенную карту, чтобы вернуть её в руку. Карты раскрываются в конце хода.'):tx('info.reveal','Карты раскрываются…'));
 renderCoach();
 infoScrollState(true);logScrollState(true);
}
// Architect 7463242425 (variant B): on short screens a long card description scrolls inside the info panel; the panel
// draws a persistent scroll track and thumb (CSS variables) whenever its text is taller than the panel
let infoLastHtml='';
function logScrollState(fromRender){if(!HAS_DOM||typeof document.querySelector!=='function')return;const g=document.querySelector('#log');if(!g||!g.classList)return;
 const last=g.lastElementChild;if(fromRender&&last){g.scrollTop=0;g.scrollTop=Math.max(0,last.getBoundingClientRect().top-g.getBoundingClientRect().top-(g.clientTop||0));}
 const can=g.scrollHeight>g.clientHeight+1;g.classList.toggle('gg-log-scroll',can);
 if(can){const h=g.clientHeight/g.scrollHeight,range=g.scrollHeight-g.clientHeight,t=range>0?g.scrollTop/range:0;g.style.setProperty('--gg-info-th-n',h.toFixed(4));g.style.setProperty('--gg-info-tt-n',(t*(1-h)).toFixed(4));}}
function infoScrollState(fromRender){if(!HAS_DOM||typeof document.querySelector!=='function')return;const i=document.querySelector('#info');if(!i||!i.classList)return;
 if(fromRender&&i.innerHTML!==infoLastHtml){infoLastHtml=i.innerHTML;i.scrollTop=0;}
 const can=!astroChoice&&i.scrollHeight>i.clientHeight+1;i.classList.toggle('gg-info-scroll',can);
 if(can){const h=i.clientHeight/i.scrollHeight,range=i.scrollHeight-i.clientHeight,t=range>0?i.scrollTop/range:0;
  i.style.setProperty('--gg-info-th-n',h.toFixed(4));i.style.setProperty('--gg-info-tt-n',(t*(1-h)).toFixed(4));
  i.classList.toggle('gg-info-more',t<0.999);}else i.classList.remove('gg-info-more');}
function laneStatusText(l){const L=loc(l);if(!L||!G)return '';const blocked=G.blockedUntil.p[l]===G.turn,foeBlocked=G.blockedUntil.e[l]===G.turn,suppressed=locationRuleDisabled(l);
 return blocked?tx('lane.blocked.p','⛔ Ты не можешь играть здесь в этом ходу.'):foeBlocked?tx('lane.blocked.e','⛔ Соперник не может играть здесь в этом ходу.'):suppressed?tx('lane.suppressed','⏸ Правило отключено на этот ход.'):'';}
function locInspect(l){const L=loc(l);if(!L)return tx('info.locLater','Локация откроется позже.');const st=laneStatusText(l);return `<b>${L.icon} ${locName(L)}</b><br>${locText(L)}${st?'<br>'+st:''}`;}
function findCard(uid){for(const l of G.board)for(const c of l)if(c.uid===uid)return c;return G.hand.p.find(c=>c.uid===uid);}

if(HAS_DOM){
 $('hand').addEventListener('click',e=>{const el=e.target.closest('.hc');if(!el||!G||G.phase!=='plan'||Date.now()<suppressClickUntil)return;const uid=+el.dataset.uid;
  const c=G.hand.p.find(x=>x.uid===uid);G.sel=G.sel===uid?null:uid;G.info=cardInfo(c);render();});
 $('board').addEventListener('click',e=>{if(!G||Date.now()<suppressClickUntil)return;
  const mc=e.target.closest('.mc');const lane=e.target.closest('.lane');const l=lane?+lane.dataset.l:-1;
  if(astroChoice){
   if(astroChoice.kind==='board-card'&&mc){const card=findCard(+mc.dataset.uid);if(astroChoice.cards.includes(card)){finishAstroChoice(card);return;}}
   if(astroChoice.kind==='lane'&&lane&&astroChoice.lanes.includes(l)){finishAstroChoice(l);return;}
   return;
  }
  // #53 UI-04 (compact status): the status indicator is an inspection control — it shows the location with its
  // full status text and never plays a card, changes the selection, energy, a pending choice or the RNG
  const st=e.target.closest('.loc-status');if(st){G.info=locInspect(+st.dataset.l);render();return;}
  const sel=G.sel&&G.hand.p.find(c=>c.uid===G.sel);
  if(sel&&l>=0&&G.phase==='plan'){
   if(!canPlay('p',l)){G.info=tx('info.cantPlay','Сюда сейчас нельзя сыграть карту.');render();return;}
   if(effCost('p',sel)>G.turn-G.spent.p){G.info=tx('info.noEnergy','Не хватает энергии ⚡');render();return;}
   place('p',sel,l);tutorialEvent('place');G.sel=null;G.info=cardInfo(sel);render();return;}
  if(mc){const c=findCard(+mc.dataset.uid);if(!c)return;
   if(c.owner==='p'&&c.pending&&G.phase==='plan'){unplace(c);tutorialEvent('undo');G.info=tx('info.returned',`«${c.def.name}» возвращена в руку.`,{card:cardName(c.def)});render();return;}
   G.info=(c.owner==='e'&&!c.revealed)?tx('info.enemyHidden','Карта врага ещё не раскрыта.'):cardInfo(c);render();return;}
  const lc=e.target.closest('.loc');if(lc){G.info=locInspect(+lc.dataset.l);render();}
 });
 $('info').addEventListener('click',e=>{if(!astroChoice)return;const skip=e.target.closest('.astro-skip');if(skip&&astroChoice.optional){finishAstroChoice(null);return;}const option=e.target.closest('.astro-inline-option');if(option&&astroChoice.kind==='list-card'){const card=astroChoice.cards[+option.dataset.i];if(card)finishAstroChoice(card);}});
 $('end').onclick=()=>{tutorialEvent('end');G.info=null;endTurn();};
 $('menuBtn').onclick=()=>{if(!G||gameMode!=='normal'||G.phase!=='plan')return;openOv('<h2>'+tx('menu.title','Выйти в главное меню?')+'</h2><p>'+tx('menu.body','Текущая партия будет прервана.')+'</p><div class="row"><button class="btn" id="confirmGameHome">'+tx('menu.leave','Выйти в меню')+'</button><button class="btn sec" id="cancelGameHome">'+tx('menu.stay','Продолжить игру')+'</button></div>');$('confirmGameHome').onclick=()=>{if(!G||gameMode!=='normal'||G.phase!=='plan')return;leaveMatch();tutorialActive=false;tutorialStep=0;logLines=[];splashScreen();};$('cancelGameHome').onclick=closeOv;};
 $('helpBtn').onclick=()=>{tutorialActive=true;tutorialStep=G&&G.board.some(l=>l.some(c=>c.owner==='p'&&c.pending))?2:0;render();};
 $('hand').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.closest('.hc')){e.preventDefault();e.target.closest('.hc').click();}});
 $('libBtn').onclick=()=>library(G?G.fac.p:'eng','game');
}
function openOv(h){$('ov').classList.remove('splash-overlay');$('ovbox').classList.remove('hero-box','splash-box');$('ovbox').innerHTML=h;$('ov').classList.remove('hide');}
function closeOv(){$('ov').classList.add('hide');}
let libFrom='game';
function library(tab,from){if(from)libFrom=from;
 const tabs=[...Object.entries(FACTIONS).map(([k,F])=>[k,F.icon+' '+facName(k)]),['loc',tx('lib.locTab','🗺️ Локации')]];
 let body;
 if(tab==='loc')body=LOCS.map(L=>`<div class="lc"><div class="li" style="background-image:url(${IMG[LOCIMG[L.id]]})"></div><div class="tx"><b>${locName(L)}</b><br>${locText(L)}</div></div>`).join('');
 else body=CARDS.filter(c=>c.f===tab).map(d=>`<div class="lc"><div class="hc f-${d.f}">${face(d)}<span class="cost">${d.cost}</span><span class="pw">${d.power}</span></div>
  <div class="tx"><b>${d.icon} ${cardName(d)}</b>${d.hero?'<span class="tg">'+tx('lib.tag.hero','герой')+'</span>':''}${d.art?'<span class="tg">'+tx('lib.tag.art','артефакт')+'</span>':''}<br><span class="mu">${tx('lib.stats',`⚡ ${d.cost} энергии · ⚔ ${d.power} силы`,{cost:d.cost,power:d.power})}</span><br>${libraryText(d)||tx('card.noEffect','Без эффекта.')}</div></div>`).join('');
 openOv(`<div class="lhead"><h2>${tx('lib.title','📖 Библиотека карт')}</h2><button class="x" id="libx">✕</button></div>
 <div class="tabs">${tabs.map(([k,n])=>`<button class="tab${k===tab?' on':''}" data-t="${k}">${n}</button>`).join('')}</div>
 <p>${tab==='loc'?tx('lib.locIntro','В каждой партии выпадают три случайные локации из девяти. Они открываются на ходах 1–3.'):facDesc(tab)}</p>
 <div class="lib">${body}</div>`);
 $('ov').scrollTop=0;
 document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>library(b.dataset.t));
 $('libx').onclick=()=>{if(libFrom==='pick')heroPick();else closeOv();};
}
// Presentation and guidance state never participates in card effects or scoring.
let pickedHero='eng',tutorialActive=false,tutorialStep=0,suppressClickUntil=0;
const tutorialSeen=()=>{try{return localStorage.getItem('gifted-tutorial-v1')==='done';}catch{return false;}};
function finishTutorial(){tutorialActive=false;try{localStorage.setItem('gifted-tutorial-v1','done');}catch{}renderCoach();}
function tutorialEvent(event){
 if(!tutorialActive)return;
 if(event==='place'&&tutorialStep<2)tutorialStep=2;
 else if(event==='undo'&&tutorialStep===2)tutorialStep=3;
 else if(event==='end'&&tutorialStep>=2)tutorialStep=4;
}
function renderCoach(){
 if(gameMode==='tutorial'&&HAS_DOM&&G){Tutorial.render();return;}
 if(!HAS_DOM)return;const el=$('coach');if(!el)return;
 el.classList.toggle('hide',!tutorialActive||!G);
 document.querySelectorAll('.teach').forEach(e=>e.classList.remove('teach'));
 if(!tutorialActive||!G)return;
 let title,body,target;
 if(G.phase==='over'){title=tx('coach.over.t','Матч завершён');body=tx('coach.over.b','Сравни силу в трёх локациях. При равенстве числа выигранных локаций решает общая сила.');}
 else if(G.phase==='reveal'){title=tx('coach.reveal.t','Карты раскрываются');body=tx('coach.reveal.b','Первой раскрывает карты сторона с большей общей силой на поле, при равенстве — случайно. Срабатывают эффекты карт и локаций.');}
 else if(tutorialStep>=4){title=tx('coach.turn.t',`Ход ${G.turn} из 6`,{turn:G.turn});body=tx('coach.turn.b','Энергия обновилась. Локации открываются на ходах 1–3. Забери большинство; на Кривой арене выигрывает меньшая сила.');target='board';}
 else if(!G.hand.p.some(c=>effCost('p',c)<=G.turn-G.spent.p)&&!G.board.some(l=>l.some(c=>c.owner==='p'&&c.pending))){title=tx('coach.noEnergy.t','Сейчас не хватает энергии');body=tx('coach.noEnergy.b','Можно пропустить ход. На следующем ходу энергии станет больше, и ты возьмёшь ещё карту.');target='end';}
 else if(tutorialStep===2){title=tx('coach.undo.t','Попробуй вернуть карту');body=tx('coach.undo.b','До раскрытия нажми на свою выложенную карту или потяни её вниз в руку. Энергия вернётся.');target='board';}
 else if(tutorialStep===3){title=tx('coach.ready.t','Заверши подготовку');body=tx('coach.ready.b','Сыграй карту снова. Когда всё готово, нажми «Завершить ход». Враг тоже готовит карты скрытно.');target='end';}
 else if(G.sel){title=tx('coach.lane.t','Выбери локацию');body=tx('coach.lane.b','Нажми на подсвеченную локацию. Можно также потянуть карту из руки вверх и отпустить над нужной локацией.');target='board';}
 else{title=tx('coach.card.t','Выбери карту');body=tx('coach.card.b','Синее число — стоимость, светлое — сила. Нажми на доступную карту в руке. Цель — выиграть больше локаций, чем соперник.');target='hand';}
 if(target)$(target).classList.add('teach');
 el.innerHTML=`<div><small>${tx('coach.label','ОБУЧЕНИЕ')}</small><b>${title}</b><p>${body}</p></div><button class="coach-close" aria-label="${tx('coach.closeAria','Завершить обучение')}">${G.phase==='over'?tx('coach.ok','Понятно'):tx('coach.skip','Пропустить')}</button>`;
 el.querySelector('button').onclick=finishTutorial;
}
function startMatch(training){gameMode='normal';if(HAS_DOM)document.body.classList.remove('first-battle');closeOv();logLines=[];tutorialActive=training;tutorialStep=0;newGame(pickedHero);}
function splashScreen(){
 resultViewVersion++;
 const splash=`<section class="splash splash-poster" aria-label="${tx('splash.aria','Постер Game of Gifts')}">
 <img class="splash-poster-art" src="assets/ui/splash-poster-v2.webp" alt="${tx('splash.alt','Инженер заносит карту, Астромантка сидит за столом с колодой, Хранитель закрывает лицо веером карт')}">
 <nav class="splash-actions" aria-label="${tx('splash.nav','Главное меню')}">
 <button class="menu-action" id="splashPlay" type="button" aria-label="${tx('splash.play','Игра')}"><span class="menu-action-fallback">ИГРА</span><img src="assets/ui/menu-game-v2.webp?v=approved-medallions-1" alt="" width="1254" height="1254"></button>
 <button class="menu-action" id="firstBattle" type="button" aria-label="${tx('splash.tutorial','Обучение')}"><span class="menu-action-fallback">ОБУЧЕНИЕ</span><img src="assets/ui/menu-tutorial-v2.webp?v=approved-medallions-1" alt="" width="1254" height="1254"></button>
 ${Tutorial.completed()?'':'<small class="menu-recommendation">'+tx('splash.recommend','Впервые здесь? Начни с обучения «Первая битва»')+'</small>'}
 </nav>
 </section>`;
 // The medallions keep their approved art (L1b); in another language only their text fallback is translated.
 openOv(LOCALE?splash.replace('<span class="menu-action-fallback">ИГРА</span>','<span class="menu-action-fallback">'+tx('splash.playFallback','ИГРА')+'</span>').replace('<span class="menu-action-fallback">ОБУЧЕНИЕ</span>','<span class="menu-action-fallback">'+tx('splash.tutorialFallback','ОБУЧЕНИЕ')+'</span>'):splash);
 $('ovbox').classList.add('splash-box');
 $('ov').classList.add('splash-overlay');
 document.querySelectorAll('.menu-action img').forEach(img=>{const btn=img.closest('.menu-action');const check=()=>btn.classList.toggle('art-loaded',img.complete&&img.naturalWidth>0);img.addEventListener('load',check);img.addEventListener('error',check);check();});
 // #77 L1b: the approved art is named only by the versioned stylesheet (--menu-art) and shown once that exact file
 // has loaded; the L1a <img> above stays in the DOM (B0 contract) and is hidden by that stylesheet.
 document.querySelectorAll('.menu-action').forEach(btn=>{const m=/url\(\s*(["']?)(.+?)\1\s*\)/.exec(getComputedStyle(btn).getPropertyValue('--menu-art'));if(!m)return;const art=new Image();art.onload=()=>btn.classList.toggle('art-ready',art.naturalWidth>0);art.src=m[2];});
 $('splashPlay').onclick=heroPick;
 $('firstBattle').onclick=()=>Tutorial.intro();
}
function heroPick(){
 resultViewVersion++;
 openOv(`<div class="pick-heading"><small>GAME OF GIFTS</small><h2>${tx('pick.title','Выбери своего героя')}</h2><p>${tx('pick.sub','Три стиля игры. Шесть ходов. Одна победа.')}</p></div>
 <div class="heroes">${Object.entries(FACTIONS).map(([k,F])=>`<button class="hero hero-card" data-f="${k}" aria-pressed="${k===pickedHero}" style="--hero-color:${F.color}"><img src="${IMG[AV[k]]}" alt=""><div class="hero-copy"><small>${k==='eng'?tx('pick.style.eng','СОЗИДАНИЕ'):k==='ast'?tx('pick.style.ast','ЗВЁЗДНАЯ МАГИЯ'):tx('pick.style.kee','ТЕНЕВОЙ КОНТРОЛЬ')}</small><b>${facName(k)}</b><span>${facDesc(k)}</span><em>${k===pickedHero?tx('pick.selected','Выбран'):tx('pick.choose','Выбрать')}</em></div></button>`).join('')}</div>
 <div class="pick-actions"><button class="btn" id="startMatch">${tx('pick.start',`В бой · ${FACTIONS[pickedHero].name}`,{hero:facName(pickedHero)})}</button><button class="btn sec" id="pickLib">${tx('pick.lib','Все карты')}</button><button class="btn sec" id="pickHome">${tx('pick.home','Главное меню')}</button></div><p class="pick-rule">${tx('pick.rule','Выиграй большинство локаций. При равенстве решает общая сила.')}</p>`);
 $('ovbox').classList.add('hero-box');
 document.querySelectorAll('.hero').forEach(b=>b.onclick=()=>{pickedHero=b.dataset.f;heroPick();});
 $('startMatch').onclick=()=>startMatch(false);
 $('pickLib').onclick=()=>library(pickedHero,'pick');
 $('pickHome').onclick=()=>{G=null;splashScreen();};
}
// An upward drag plays a hand card; horizontal swipes remain native hand scrolling.
function installGestures(){
 let drag=null;
 function clear(){if(drag&&drag.ghost)drag.ghost.remove();drag=null;document.querySelectorAll('.drop-target').forEach(e=>e.classList.remove('drop-target'));}
 // a pending player choice (#53 UI-06) is modal: no ordinary drag starts, moves or commits while it is open
 cancelDrag=()=>{if(drag&&drag.ghost)suppressClickUntil=Date.now()+500;clear();};
 $('app').addEventListener('pointerdown',e=>{
  if(astroChoice)return;
  if(!G||G.phase!=='plan'||!e.isPrimary||e.button!==0||!$('ov').classList.contains('hide'))return;
  const card=e.target.closest('#hand .hc, #board .mc');if(!card)return;
  const c=findCard(+card.dataset.uid);if(!c||c.owner!=='p'||(c.lane>=0&&!c.pending))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,c,source:card,ghost:null};
 });
 window.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(astroChoice){cancelDrag();return;}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.ghost){
   if(Math.abs(dx)>18&&Math.abs(dx)>Math.abs(dy)){clear();return;}
   if(Math.abs(dy)<14)return;
   if(drag.c.lane<0&&dy>0){clear();return;}
   drag.ghost=drag.source.cloneNode(true);drag.ghost.classList.add('drag-ghost');drag.ghost.removeAttribute('tabindex');drag.ghost.setAttribute('aria-hidden','true');document.body.append(drag.ghost);
   suppressClickUntil=Date.now()+500;
  }
  drag.ghost.style.left=(e.clientX-32)+'px';drag.ghost.style.top=(e.clientY-45)+'px';
  document.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));
  const target=document.elementFromPoint(e.clientX,e.clientY);
  const lane=target&&target.closest('.lane');
  if(drag.c.lane<0&&lane&&canPlay('p',+lane.dataset.l)&&effCost('p',drag.c)<=G.turn-G.spent.p)lane.classList.add('drop-target');
  if(drag.c.pending&&target&&target.closest('#hand'))$('hand').classList.add('drop-target');
 },{passive:true});
 window.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(astroChoice){cancelDrag();return;}
  if(drag.ghost){
   suppressClickUntil=Date.now()+500;
   const c=drag.c,target=document.elementFromPoint(e.clientX,e.clientY),lane=target&&target.closest('.lane');
   if(G.phase==='plan'&&c.lane<0&&lane){const l=+lane.dataset.l;if(canPlay('p',l)&&effCost('p',c)<=G.turn-G.spent.p){place('p',c,l);tutorialEvent('place');G.sel=null;G.info=cardInfo(c);}else G.info=tx('info.dropFail','Сюда нельзя сыграть карту: проверь энергию и свободные места.');}
   else if(G.phase==='plan'&&c.pending&&target&&target.closest('#hand')){unplace(c);tutorialEvent('undo');G.info=tx('info.dropReturned','Карта возвращена в руку.');}
   clear();render();
  }else clear();
 });
 window.addEventListener('pointercancel',clear);window.addEventListener('blur',clear);
}
/* ================= НАСТРОЙКИ: ЯЗЫК ================= */
// index.html is written in Russian; in another language its static texts follow. In Russian nothing is touched.
function applyStaticTexts(){
 if(!HAS_DOM||typeof document.querySelector!=='function')return;
 const q=sel=>document.querySelector(sel),set=(sel,text)=>{const e=q(sel);if(e)e.textContent=text;};
 if(document.documentElement)document.documentElement.lang=LANG;
 set('#menuBtn',tx('static.menu','Меню'));set('#libBtn',tx('static.cards','Карты'));
 const help=q('#helpBtn');if(help)help.setAttribute('aria-label',tx('static.helpAria','Обучение'));
 if(!G)set('#end',tx('end.turn','Завершить ход'));
 const lb=q('#langBtn');if(lb){lb.setAttribute('aria-label',tx('settings.btnAria','Настройки и язык'));set('#langBtn .lang-code',LANG.toUpperCase());}
 choiceToolsTexts();
}
// A minimal settings screen with the language choice, reachable before the match (splash and hero choice).
let settingsFrom='splash';
function openSettings(){settingsFrom=$('ovbox').classList.contains('hero-box')?'pick':'splash';renderSettings();}
function renderSettings(){
 resultViewVersion++;
 const langs=['ru',...Object.keys(LOCALES).filter(c=>c!=='ru'&&langSupported(c))];
 const label=c=>c==='ru'?'Русский':String(LOCALES[c].label||c);
 const name=tx('settings.lang','Язык');
 openOv(`<div class="settings"><h2>${tx('settings.title','⚙️ Настройки')}</h2><p class="settings-label">${name}${name==='Language'?'':' · Language'}</p>
 <div class="lang-options" role="group" aria-label="${name}">${langs.map(c=>`<button class="btn lang-option${c===LANG?' on':''}" type="button" data-lang="${c}" lang="${c}" aria-pressed="${c===LANG}">${escapeHtml(label(c))}</button>`).join('')}</div>
 <button class="btn sec" id="settingsBack" type="button">${tx('settings.back','Назад')}</button></div>`);
 document.querySelectorAll('.lang-option').forEach(b=>b.onclick=()=>{if(setLang(b.dataset.lang,true)){applyStaticTexts();renderSettings();}});
 $('settingsBack').onclick=()=>{if(settingsFrom==='pick')heroPick();else splashScreen();};
}
if(HAS_DOM&&typeof document.addEventListener==='function')document.addEventListener('click',e=>{const t=e.target;if(t&&typeof t.closest==='function'&&t.closest('#langBtn'))openSettings();});
if(HAS_DOM&&LOCALE)applyStaticTexts();
if(HAS_DOM)installChoiceTools();
if(HAS_DOM&&typeof document.querySelector==='function'&&document.querySelector('#info')){document.querySelector('#info').addEventListener('scroll',()=>infoScrollState(false),{passive:true});if(document.querySelector('#log'))document.querySelector('#log').addEventListener('scroll',()=>logScrollState(false),{passive:true});if(typeof addEventListener==='function')addEventListener('resize',()=>infoScrollState(false));}
if(HAS_DOM){installGestures();splashScreen();}

