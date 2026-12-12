// UI-A (#94), A (PO 7525770490, Architect 7525790375): the two UI-06 labels authorised by PO 7431361803 — their
// context, not only their count. The RU preservation check (layer 1) counts Russian segments per file; it cannot see
// two labels swapped between the buttons, or the English values swapped between the keys. This diagnostic checks:
//   1. game.js holds «Посмотреть игровой стол» and «Вернуться к выбору» exactly once each, and no other file
//      (tutorial.js, index.html, manifest.json, locales/en.js) holds either;
//   2. locales/en.js: 'choice.viewBoard' → 'View game board', 'choice.back' → 'Return to selection';
//   3. the live choiceToolsTexts (source of game.js, run in a sandbox with a stub document) writes
//      #viewBoardBtn = «Посмотреть игровой стол» / «View game board», #backToChoiceBtn = «Вернуться к выбору» /
//      «Return to selection» (RU without a locale, EN with locales/en.js);
//   4. the live installChoiceTools: a click on #viewBoardBtn opens the board view, a click on #backToChoiceBtn
//      ends it (endBoardView), not the other way round.
// Usage: node scripts/check-ui06-labels.cjs [root] [--controls]   Exit 0 PASS, 1 FAIL.
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),vm=require('vm');
const RU={view:'Посмотреть игровой стол',back:'Вернуться к выбору'},EN={view:'View game board',back:'Return to selection'};
const OTHER=['tutorial.js','index.html','manifest.json','locales/en.js'];
const count=(t,s)=>t.split(s).length-1;
function fnSource(src,name){const a=src.indexOf('function '+name+'(');if(a<0)return null;let i=src.indexOf('{',a),d=0;
 for(;i<src.length;i++){const c=src[i];if(c==='{')d++;else if(c==='}'){d--;if(!d)return src.slice(a,i+1);}}return null;}
function check(root){
 const bad=[];const read=f=>fs.readFileSync(path.join(root,f),'utf8');const game=read('game.js');
 for(const s of Object.values(RU)){const n=count(game,s);if(n!==1)bad.push(`game.js holds «${s}» ${n}× (want 1×)`);
  for(const f of OTHER)if(fs.existsSync(path.join(root,f))&&count(read(f),s))bad.push(`${f} holds «${s}» (only game.js may)`);}
 const box={};vm.runInNewContext(read('locales/en.js'),box);const en=box.GIFTED_LOCALES&&box.GIFTED_LOCALES.en;
 if(!en||!en.strings)bad.push('locales/en.js: no English strings');else{
  if(en.strings['choice.viewBoard']!==EN.view)bad.push(`en: choice.viewBoard = ${JSON.stringify(en.strings['choice.viewBoard'])} (want «${EN.view}»)`);
  if(en.strings['choice.back']!==EN.back)bad.push(`en: choice.back = ${JSON.stringify(en.strings['choice.back'])} (want «${EN.back}»)`);}
 const texts=fnSource(game,'choiceToolsTexts'),install=fnSource(game,'installChoiceTools');
 if(!texts||!install){bad.push('choiceToolsTexts / installChoiceTools not found');return bad;}
 const stubDoc=()=>{const el={};const mk=id=>el[id]=el[id]||{id,textContent:'',closest:s=>s==='#'+id?el[id]:null};const on=[];const cls=new Set();
  return {el,on,cls,doc:{querySelector:s=>s.startsWith('#')?mk(s.slice(1)):null,addEventListener:(t,f,c)=>on.push([t,f,c]),body:{classList:{contains:c=>cls.has(c),add:c=>cls.add(c),remove:c=>cls.delete(c)}}}};};
 for(const [lang,want] of [['ru',RU],['en',EN]]){const d=stubDoc();
  const ctx={HAS_DOM:true,document:d.doc,LOCALE:lang==='en'?en:null,fillText:s=>s};ctx.tx=(k,ru)=>{const s=ctx.LOCALE&&ctx.LOCALE.strings[k];return typeof s==='string'?s:ru;};
  vm.runInNewContext(texts+';choiceToolsTexts();',ctx);
  if(d.el.viewBoardBtn.textContent!==want.view)bad.push(`${lang}: #viewBoardBtn shows «${d.el.viewBoardBtn.textContent}» (want «${want.view}»)`);
  if(d.el.backToChoiceBtn.textContent!==want.back)bad.push(`${lang}: #backToChoiceBtn shows «${d.el.backToChoiceBtn.textContent}» (want «${want.back}»)`);}
 {const d=stubDoc();let ended=0;const ctx={HAS_DOM:true,document:d.doc,LOCALE:null,astroChoice:{},endBoardView:()=>{ended++;d.cls.delete('gg-view-board');},choiceToolsTexts:()=>{}};
  vm.runInNewContext(install+';installChoiceTools();',ctx);
  const click=id=>{const t=d.el[id]||{closest:()=>null};for(const [type,f] of d.on)if(type==='click'){try{f({type:'click',target:t,stopPropagation(){},preventDefault(){}});}catch(e){}}};
  d.doc.querySelector('#viewBoardBtn');d.doc.querySelector('#backToChoiceBtn');
  click('viewBoardBtn');if(!d.cls.has('gg-view-board'))bad.push('a click on #viewBoardBtn does not open the board view');
  const e0=ended;click('backToChoiceBtn');if(ended===e0)bad.push('a click on #backToChoiceBtn does not end the board view');}
 return bad;}
const REPO=path.join(__dirname,'..');
const CONTROLS=[
 ['RU labels swapped between the buttons','game.js',"tx('choice.viewBoard','Посмотреть игровой стол');if(b)b.textContent=tx('choice.back','Вернуться к выбору')","tx('choice.viewBoard','Вернуться к выбору');if(b)b.textContent=tx('choice.back','Посмотреть игровой стол')",'#viewBoardBtn shows'],
 ['keys swapped between the buttons','game.js',"v.textContent=tx('choice.viewBoard'","v.textContent=tx('choice.back'",'en: #viewBoardBtn shows'],
 ['EN values swapped','locales/en.js',"'choice.viewBoard': 'View game board',\n  'choice.back': 'Return to selection',","'choice.viewBoard': 'Return to selection',\n  'choice.back': 'View game board',",'en: choice.viewBoard'],
 ['handlers swapped (view closes, back opens)','game.js',"if(t.closest('#viewBoardBtn')){if(astroChoice)document.body.classList.add('gg-view-board');}\n  else if(t.closest('#backToChoiceBtn'))endBoardView();","if(t.closest('#backToChoiceBtn')){if(astroChoice)document.body.classList.add('gg-view-board');}\n  else if(t.closest('#viewBoardBtn'))endBoardView();",'does not open the board view'],
 ['label moved to tutorial.js','tutorial.js',"'Последний ход!","'Последний ход! Посмотреть игровой стол",'tutorial.js holds'],
 ['label duplicated in game.js','game.js',"if(b)b.textContent=tx('choice.back','Вернуться к выбору');}","if(b)b.textContent=tx('choice.back','Вернуться к выбору');b.title='Вернуться к выбору';}",'game.js holds «Вернуться к выбору» 2×'],
 ['label missing','game.js',"tx('choice.viewBoard','Посмотреть игровой стол')","tx('choice.viewBoard','View game board')",'game.js holds «Посмотреть игровой стол» 0×'],
];
function controls(){const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ui06-'));const rows=[];
 const copy=d=>{fs.mkdirSync(path.join(d,'locales'),{recursive:true});for(const f of ['game.js',...OTHER])fs.copyFileSync(path.join(REPO,f),path.join(d,f));};
 try{const p=path.join(tmp,'p');copy(p);const pb=check(p);rows.push(['positive: unmodified copy',pb.length?'FAIL':'PASS',pb[0]||'labels, EN values, texts and handlers as authorised']);
  for(const [name,file,from,to,reason] of CONTROLS){const d=path.join(tmp,'c'+rows.length);copy(d);const fp=path.join(d,file),t=fs.readFileSync(fp,'utf8');
   if(count(t,from)!==1){rows.push([name,'FAIL',`anchor found ${count(t,from)}×`]);continue;}fs.writeFileSync(fp,t.replace(from,()=>to));
   const b=check(d);const hit=b.some(x=>x.includes(reason));rows.push([name,hit?'DETECTED':'FAIL',b.length?(hit?b.find(x=>x.includes(reason)):'missing reason «'+reason+'» — got: '+b[0]):'passed']);}}
 finally{fs.rmSync(tmp,{recursive:true,force:true});}
 console.log('| Control | Result | Reason |\n|---|---|---|');for(const r of rows)console.log(`| ${r[0]} | ${r[1]} | ${String(r[2]).replace(/\|/g,'\\|')} |`);
 const badN=rows.filter((r,i)=>i?r[1]!=='DETECTED':r[1]!=='PASS').length;
 if(badN){console.error(`FAIL: ${badN} control(s) not as expected`);process.exit(1);}
 console.log(`PASS: positive and ${rows.length-1}/${CONTROLS.length} negative controls detected for their stated reasons`);}
if(require.main===module){const args=process.argv.slice(2);if(args.includes('--controls'))controls();
 else{const root=path.resolve(args.find(a=>!a.startsWith('--'))||REPO);const b=check(root);
  if(b.length){console.error('FAIL: UI-06 labels\n- '+b.join('\n- '));process.exit(1);}
  console.log('PASS: UI-06 labels — «Посмотреть игровой стол» / «Вернуться к выбору» once each in game.js only; EN «View game board» / «Return to selection»; texts on #viewBoardBtn / #backToChoiceBtn in RU and EN; view opens, return ends the board view');}}
module.exports={check};
