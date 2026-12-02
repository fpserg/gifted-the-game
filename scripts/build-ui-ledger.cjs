#!/usr/bin/env node
// UI 2.0 P0 (#89): builds the assertion ledger (UI-00 §6.4) AUTOMATICALLY from the test files at UI_HIST
// (81e3413, read from git objects, not from the working tree). One entry per historical assertion:
//   check-ui, check-first-battle-ui, check-menu-remediation   assert(…) calls
//   check-menu-assets-smoke                                    assert.equal(…) calls
//   check-medallion-assets                                     assert(…) calls
//   check-medallion-upgrade-browser                            measure(b,…) calls (one browser screen assertion each)
//   check-localization §5–6                                    ok(…) calls between the §5 and §7 markers
//   check-ru-preservation layer 2                              step(…)/steps.push(…) sites of session() and the REACH list
//   B0 v1 tutorial / ui DOM steps                              every snapshot step, expanded (lots, turns, heroes)
//   B0 controls ui-render, ui-library, tutorial-text           the three presentation controls
// Entry id = <file>#<n>:<SHA-256 of the whitespace-normalised assertion text, 12 hex>. The STATUS of an entry is
// chosen by the explicit rules in classify() below (no hand edits); --write writes docs/ui-2.0/assertion-ledger.json,
// default prints the ledger to stdout. The ledger check (scripts/check-ui-ledger.cjs) rebuilds it and compares.
// Status in P0 (no UI change, nothing removed): KEEP (the historical assertion stays where it is, in force) with an
// optional `covers` pointer to the new contract that will carry it, or MOVE-UI / MOVE-S where the new contract
// already proves the same meaning on UI_HIST (the historical assertion still stays until package PZ). REPLACE and
// RETIRE are never produced here: they need a #53 decision, READY and a PR (UI-00 §6.4).
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process');
const REPO=path.join(__dirname,'..');
const UI_HIST='81e3413110d6fe7ba5def69cf3ea8c97e549d89f';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const show=(ref,f)=>execFileSync('git',['show',`${ref}:${f}`],{cwd:REPO,encoding:'utf8',maxBuffer:1<<26});
const norm=s=>s.replace(/\s+/g,' ').trim();
// Balanced call text from `start` (index of the opening parenthesis); skips strings, templates and regexes.
function callText(src,open){
 let i=open,depth=0;const stack=[];
 const regexOk=j=>{let k=j-1;while(k>=0&&/\s/.test(src[k]))k--;return k<0||/[(,=:!&|?{};\[+]/.test(src[k]);};
 for(;i<src.length;i++){const ch=src[i];
  if(ch==='\''||ch==='"'){const q=ch;for(i++;i<src.length&&src[i]!==q;i++)if(src[i]==='\\')i++;continue;}
  if(ch==='`'){for(i++;i<src.length&&src[i]!=='`';i++){if(src[i]==='\\'){i++;continue;}if(src[i]==='$'&&src[i+1]==='{'){let d=1;i+=2;for(;i<src.length&&d;i++){if(src[i]==='{')d++;else if(src[i]==='}')d--;else if(src[i]==='\''||src[i]==='"'){const q=src[i];for(i++;i<src.length&&src[i]!==q;i++)if(src[i]==='\\')i++;}}i--;}}continue;}
  if(ch==='/'&&src[i+1]==='/'){while(i<src.length&&src[i]!=='\n')i++;continue;}
  if(ch==='/'&&src[i+1]==='*'){i=src.indexOf('*/',i+2)+1;continue;}
  if(ch==='/'&&regexOk(i)){let cls=false;for(i++;i<src.length;i++){if(src[i]==='\\'){i++;continue;}if(src[i]==='[')cls=true;else if(src[i]===']')cls=false;else if(src[i]==='/'&&!cls)break;else if(src[i]==='\n')break;}continue;}
  if(ch==='(')depth++;else if(ch===')'){depth--;if(!depth)return src.slice(open,i+1);}
 }
 throw Error('unbalanced call at '+open);
}
// Calls of `name(` that are not definitions (`function name(`, `name=(`, `.name(` unless dotted name).
function calls(src,name,from=0,to=src.length){
 const out=[],re=new RegExp(`(^|[^\\w.$])${name.replace(/\./g,'\\.')}\\(`,'g');let m;
 while((m=re.exec(src))){const at=m.index+m[1].length;if(at<from||at>=to)continue;
  const before=src.slice(Math.max(0,at-9),at);if(/function\s*$/.test(before)||/async\s*$/.test(before)&&/function/.test(src.slice(at-20,at)))continue;
  const open=at+name.length;out.push({line:src.slice(0,at).split('\n').length,text:name+callText(src,open).slice(0)});}
 return out;
}
const msgOf=t=>{const m=/,\s*(['"`])((?:\\.|(?!\1).)*)\1\s*\)$/.exec(t)||/,\s*((?:'[^']*'|`[^`]*`)\s*\+[^)]*)\)$/.exec(t);return m?(m[2]||m[1]).slice(0,160):'';};

// ---------- extraction ----------
function extract(ref=UI_HIST){
 const E=[];
 const add=(file,n,text,meaning,extra={})=>E.push({id:`${file}#${n}:${sha(norm(text)).slice(0,12)}`,file,n,line:extra.line||null,text:norm(text).slice(0,400),meaning:meaning||msgOf(norm(text))||'',...extra});
 for(const f of ['check-ui','check-first-battle-ui','check-menu-remediation','check-medallion-assets']){
  const src=show(ref,`scripts/${f}.cjs`);calls(src,'assert').forEach((c,i)=>add(f,i+1,c.text,'',{line:c.line}));}
 {const src=show(ref,'scripts/check-menu-assets-smoke.cjs');calls(src,'assert.equal').forEach((c,i)=>add('check-menu-assets-smoke',i+1,c.text,'',{line:c.line}));}
 {const src=show(ref,'scripts/check-medallion-upgrade-browser.cjs');const from=src.indexOf('async cold(');
  calls(src,'measure',from).forEach((c,i)=>add('check-medallion-upgrade-browser',i+1,c.text,'exactly one visible caption on each menu medallion, no unknown layer'+(/'L1[ab]-[\w-]+'\)$/.test(c.text)?', expected art '+/'(L1[ab]-[\w-]+)'\)$/.exec(c.text)[1]:''),{line:c.line}));}
 {const src=show(ref,'scripts/check-localization.cjs');const a=src.indexOf('// 5. English screens'),b=src.indexOf('// 7. Invariance');
  if(a<0||b<0)throw Error('check-localization: §5/§7 markers not found');
  calls(src,'ok',a,b).forEach((c,i)=>add('check-localization§5-6',i+1,c.text,'',{line:c.line}));}
 {const src=show(ref,'scripts/check-ru-preservation.cjs');const a=src.indexOf('async function session('),b=src.indexOf('function firstDiff(');
  const st=[...calls(src,'step',a,b),...calls(src,'steps.push',a,b)].sort((x,y)=>x.line-y.line||0);
  st.forEach((c,i)=>add('check-ru-preservation-L2',i+1,c.text,'Russian DOM/log/state/storage at this step equal to main 7934730',{line:c.line}));
  const r=/const REACH=\[([\s\S]*?)\];/.exec(src);const reach=[...r[1].matchAll(/'((?:\\.|[^'])*)'/g)].map(m=>m[1]);
  if(reach.length!==50)throw Error('REACH: '+reach.length+' messages instead of 50');
  reach.forEach((m,i)=>add('check-ru-preservation-REACH',i+1,`REACH ${m}`,`the session on main reaches the Russian message «${m}»`));}
 {// B0 v1 DOM steps (tutorial 56, ui per hero; choice steps are dynamic and recorded as one entry per hero)
  let n=0;for(const lot of ['.1','.9']){const tags=['intro','start'];for(let t=1;t<=6;t++){tags.push(`t${t}-select`,`t${t}-place`);if(t===1)tags.push('t1-undo','t1-replace');tags.push(`t${t}-reveal`,`t${t}-next`);}
   for(const tag of tags)add('B0-tutorial',++n,`lot ${lot} ${tag}`,'G, tutorialState, coach/lesson DOM and storage at this lesson step (B0 v1)');}
  if(n!==56)throw Error('B0 tutorial steps '+n);
  n=0;for(const hero of ['eng','ast','kee']){for(const tag of ['splash','pick','lib-loc','lib-eng','lib-ast','lib-kee','match','menu','menu-closed',...[1,2,3,4,5,6].flatMap(t=>[`t${t}-planned`,`t${t}-turn`]),'result','choice (dynamic)'])
   add('B0-ui',++n,`${hero} ${tag}`,'G, DOM, storage and RNG at this normal-match step (B0 v1)');}}
 for(const [id,m] of [['ui-render','lane score leader mark of the enemy side (class win) is part of the screen'],['ui-library','library text «Они открываются на ходах 1–3.»'],['tutorial-text','lesson text «Выбери Подарочный ящик.»']])
  add('B0-controls',id,`control ${id}`,m);
 return E;
}

// ---------- classification (explicit rules, first match wins) ----------
// Each rule: [test on file/text, class, status, target/covers]. MOVE-* only where the new contract proves the same
// meaning on UI_HIST today (see check-ui-ledger: target must exist and pass).
const UIC=[
 [/card-back|opponent-fan|hand\.e\[0\]\.def\.name|hidden|enemy hidden|aria-label|\.def\.name\)\)/,'UIC-HIDDEN-HAND'],
 [/class="sc|\.sc\b| win\b|laneWinner|win'/,'UIC-LEADER'],
 [/\$\('end'\)|'end'\)|#end|\bend\b.*disabled|Раскрытие|Завершить ход|Финальный ход/,'UIC-END'],
 [/G\.sel|' sel'|\bsel\b|hand: select/,'UIC-SELECT'],
 [/returned|unplace|back to hand|undo/,'UIC-UNDO'],
 [/astro|choice/i,'UIC-CHOICE'],
 [/coach|teach|tutorialStep|hints/,'UIC-HINTS'],
 [/energy|Энергия/,'UIC-NUMBERS'],
 [/result|Победа|Поражение|Ничья/,'UIC-RESULT'],
];
function classify(e){
 const t=e.text,f=e.file;
 const uic=()=>{for(const [re,id] of UIC)if(re.test(t))return id;return null;};
 if(f==='check-menu-assets-smoke'||f==='check-medallion-assets')return {class:'asset',status:'KEEP',target:`scripts/${f}.cjs`,risky:/menuBtn|onclick/.test(t)};
 if(f==='check-medallion-upgrade-browser')return {class:'asset',status:'KEEP',target:'scripts/check-medallion-upgrade-browser.cjs',covers:'tools/ui-2.0/label-pixel-oracle.cjs (UI-C level 2)',risky:true};
 if(f==='check-localization§5-6')return {class:'text',status:'KEEP',target:'scripts/check-localization.cjs §5–6',covers:/CYR/.test(t)?'UIC-LANG':null,risky:false};
 if(f==='check-ru-preservation-REACH')return {class:'text',status:'KEEP',target:'scripts/check-ru-preservation.cjs layer 2 REACH',risky:false};
 if(f==='check-ru-preservation-L2'){const u=uic();return {class:'text',status:'KEEP',target:'scripts/check-ru-preservation.cjs layer 2 (historical evidence on UI_HIST)',covers:u||'UIC-LANG',risky:true};}
 if(f==='B0-tutorial')return {class:'semantics',status:'MOVE-S',target:'tutorial-S',also:'B0 v1 tutorial stays frozen (historical evidence)',covers:/select|place|undo|replace/.test(t)?'UIC-HINTS':null,risky:true};
 if(f==='B0-ui'){const s=/splash|pick|lib-|menu/.test(t);return s?{class:'DOM',status:'KEEP',target:'B0 v1 ui (frozen historical evidence)',covers:/menu/.test(t)?'UIC-END':null,risky:true}
  :{class:'semantics',status:'MOVE-S',target:'ui-S',also:'B0 v1 ui stays frozen',covers:/choice/.test(t)?'UIC-CHOICE':/result/.test(t)?'UIC-RESULT':'UIC-NUMBERS',risky:true};}
 if(f==='B0-controls')return e.n==='ui-render'?{class:'DOM',status:'MOVE-UI',target:'UIC-LEADER',also:'control ui-render in scripts/check-semantic-controls.cjs',risky:true}
  :{class:'text',status:'KEEP',target:'scripts/check-ru-preservation.cjs layer 1',also:`control ${e.n} in scripts/check-semantic-controls.cjs`,risky:true};
 // check-ui, check-first-battle-ui, check-menu-remediation
 const hasDom=/innerHTML|classes|textContent|getAttribute|\bel\(|\$\(|aria|dataset|DOM/.test(t);
 const u=uic();
 if(/[А-Яа-яЁё]/.test(t)&&!u)return {class:'text',status:'KEEP',target:`scripts/${f}.cjs`,covers:'scripts/check-ru-preservation.cjs',risky:hasDom};
 // G.sel is excluded from the B0-S projection (UI selection state), so selection assertions go to UI-C, never MOVE-S
 if(u&&(hasDom||u==='UIC-SELECT'))return {class:'UI-state',status:'MOVE-UI',target:u,also:`stays in scripts/${f}.cjs until PZ`,risky:true};
 // Engine state read by a scenario of these tests: B0-S does not replay that scenario, so it is NOT a move; the
 // assertion stays (KEEP) and only points at the component whose projection holds the same state. MOVE-S is used
 // only for the B0 v1 steps, which B0-S replays step by step (port-only run = dual run on UI_HIST).
 if(!hasDom&&/\bG\.|run\('G|tutorialState|laneTotal|power\(|effCost/.test(t))return {class:'semantics',status:'KEEP',target:`scripts/${f}.cjs`,covers:f==='check-first-battle-ui'?'tutorial-S':'ui-S',risky:false};
 return {class:hasDom?'DOM':'UI-state',status:'KEEP',target:`scripts/${f}.cjs`,covers:u,risky:hasDom};
}
function build(ref=UI_HIST){
 const E=extract(ref).map(e=>({...e,...classify(e)}));
 const ids=new Set();for(const e of E){if(ids.has(e.id))e.id+='~'+e.line;ids.add(e.id);}
 const count=k=>E.filter(e=>e.status===k).length;
 return {kind:'gifted-ui-assertion-ledger',issue:'#89',uiHist:ref,rules:'scripts/build-ui-ledger.cjs classify()',
  summary:{entries:E.length,KEEP:count('KEEP'),'MOVE-S':count('MOVE-S'),'MOVE-UI':count('MOVE-UI'),REPLACE:count('REPLACE'),RETIRE:count('RETIRE'),risky:E.filter(e=>e.risky).length,
   byFile:Object.fromEntries([...new Set(E.map(e=>e.file))].map(f=>[f,E.filter(e=>e.file===f).length]))},entries:E};
}
module.exports={extract,classify,build,calls,UI_HIST};
if(require.main===module){const L=build();const out=JSON.stringify(L,null,1)+'\n';
 if(process.argv.includes('--write')){fs.writeFileSync(path.join(REPO,'docs','ui-2.0','assertion-ledger.json'),out);console.log('written docs/ui-2.0/assertion-ledger.json');}
 else if(process.argv.includes('--table')){console.log('| id | класс | статус | цель | покрывает | риск | смысл |\n|---|---|---|---|---|---|---|');
  for(const e of L.entries)console.log(`| ${e.id} | ${e.class} | ${e.status} | ${e.target} | ${e.covers||'—'} | ${e.risky?'да':'—'} | ${(e.meaning||'').replace(/\|/g,'¦').slice(0,90)} |`);}
 console.log(JSON.stringify(L.summary));}
