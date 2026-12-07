// SI independent derivation (own code; uses only the protected main f07b0d2 harness functions, not PR code).
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto'),{execFileSync}=require('child_process');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const GIT='/home/claude/gifted-the-game';
const gshow=(rev,f)=>execFileSync('git',['-C',GIT,'show',`${rev}:${f}`],{encoding:'utf8',maxBuffer:64<<20});
// --- RU harness from main
let ru=fs.readFileSync(__dirname+'/ru-main.src','utf8');ru=ru.replace(/^#!.*\n/,'');ru=ru.slice(0,ru.indexOf('function firstDiff'))+'\nmodule.exports={context,session,BASE,BASE_SHA256};';
const RUM={exports:{}};new Function('module','exports','require','__dirname',ru)(RUM,RUM.exports,require,__dirname);const RU=RUM.exports;
// --- B0 harness from main
const b0=fs.readFileSync(__dirname+'/b0-main.src','utf8');const s0=b0.indexOf('function makeDom'),s1=b0.indexOf('// ---------- components');
const b0Factory=root=>{const read=f=>fs.readFileSync(path.join(root,f),'utf8');return new Function('fs','path','vm','read',b0.slice(s0,s1)+'\nreturn {uiContext};')(fs,path,vm,read);};
async function b0ui(root){const {uiContext}=b0Factory(root);const recs=[];
 for(const [i,hero] of ['eng','ast','kee'].entries()){const u=uiContext(4800+i);let n=0;
  const snap=tag=>{const r={id:`${hero}|${tag}|${n++}`,G:u.run('JSON.stringify(G)'),dom:u.snapshot(),st:JSON.parse(JSON.stringify(u.storage)),rng:u.rng()};r.h=r.id+'|'+sha(JSON.stringify([r.G,r.dom,r.st,r.rng]));recs.push(r);};
  u.run('FAST=true');u.flush();snap('splash');u.run(`pickedHero=${JSON.stringify(hero)};heroPick()`);snap('pick');
  for(const tab of ['loc','eng','ast','kee']){u.run(`library(${JSON.stringify(tab)},'pick')`);snap('lib-'+tab);}
  u.run('heroPick();startMatch(false);render()');u.flush();snap('match');
  u.run("$('menuBtn').onclick&&$('menuBtn').onclick()");snap('menu');u.run('closeOv();render()');snap('menu-closed');
  for(let t=1;t<=6;t++){u.run("setAiStrategy('p','novice');aiPlan('p');render()");snap('planned');await u.settle('endTurn()',()=>snap('choice'));snap('turn'+t);}
  u.flush();snap('result');}
 return {recs,v1:sha(recs.map(r=>r.h).join('\n'))};}
const F=['','innerHTML','textContent','class','hidden','disabled','style','attr'];
function domDiff(A,B){const f=[];const bm=new Map(B.map(x=>[x[0],x]));if(A.map(x=>x[0]).join()!==B.map(x=>x[0]).join())f.push('dom-element-list');
 for(const x of A){const y=bm.get(x[0]);if(!y){f.push(x[0]+':missing');continue;}for(let i=1;i<8;i++)if(JSON.stringify(x[i])!==JSON.stringify(y[i]))f.push(x[0]+'.'+F[i]);}return f;}
// ledger mapping (own rules)
function b0Ledger(stepId,recsOfHero){const [hero,tag,n]=stepId.split('|');if(tag==='choice')return `${hero} choice (dynamic)`;
 if(/^turn\d$/.test(tag))return `${hero} t${tag.slice(4)}-turn`;if(tag==='planned'){const k=recsOfHero.filter(r=>r.id.split('|')[1]==='planned'&&+r.id.split('|')[2]<=+n).length;return `${hero} t${k}-planned`;}return `${hero} ${tag}`;}
const RU_T=[[/^splash$/,"step('splash')"],[/^hero choice$/,"step('hero choice')"],[/^library /,"step('library '+tab)"],[/^match with hints$/,"step('match with hints')"],[/^menu dialog$/,"step('menu dialog')"],[/^card info /,"step('card info '+id)"],
 [/^hand: select$/,"step('hand: select')"],[/^board: /,null],[/^drag: /,null],[/^turn \d planned$/,"step('turn '+t+' planned')"],[/^turn \d choice$/,"step('turn '+t+' choice')"],[/^turn \d revealed$/,"step('turn '+t+' revealed')"],[/^result$/,"step('result')"],
 [/^rare log lines$/,"steps.push(['rare log lines',JSON.stringify(c.run('JSON.stringify(__log)'))])"],[/^rare: board$/,"step('rare: board')"],[/^lane states$/,"step('lane states')"],[/^unknown lane, empty hand$/,"step('unknown lane, empty hand')"],
 [/^choice /,"step('choice '+title)"],[/^coach no card$/,"step('coach no card')"],[/^coach /,"step(`coach ${ph} ${st} ${sel}`)"],[/^lesson intro$/,"step('lesson intro')"],[/^lesson start$/,"step('lesson start')"],[/^lesson select /,"step('lesson select '+turn)"],
 [/^lesson wrong lane /,"step('lesson wrong lane '+turn)"],[/^lesson place /,"step('lesson place '+turn)"],[/^lesson undo$/,"step('lesson undo')"],[/^lesson ready$/,"step('lesson ready')"],[/^lesson review /,"step('lesson review '+turn)"],[/^lesson exit dialog$/,"step('lesson exit dialog')"],[/^lesson next /,"step('lesson next '+turn)"]];
const ruLedgerText=name=>{for(const [re,t] of RU_T)if(re.test(name))return t===null?`step('${name}')`:t;return '?'+name;};
(async()=>{
 const hist=process.argv[2],wip=process.argv[3],outF=process.argv[4];
 const ledger=JSON.parse(fs.readFileSync(process.argv[5],'utf8'));
 const out={b0:{},ru:{}};
 // B0
 const H=await b0ui(hist),W=await b0ui(wip);out.b0.histV1=H.v1;out.b0.wipV1=W.v1;out.b0.steps=H.recs.length;
 const approved=JSON.parse(fs.readFileSync(process.argv[6],'utf8'));out.b0.approvedUi=JSON.stringify(approved).match(/"ui"[^}]*?"sha256":"([0-9a-f]+)"/)?.[1];
 out.b0.diff=[];for(let k=0;k<H.recs.length;k++){const a=H.recs[k],b=W.recs[k];const f=[];if(a.id!==b.id)f.push('id');if(a.G!==b.G)f.push('G');if(JSON.stringify(a.st)!==JSON.stringify(b.st))f.push('storage');if(a.rng!==b.rng)f.push('rng');f.push(...domDiff(a.dom,b.dom));
  if(f.length){const hero=a.id.split('|')[0];out.b0.diff.push({step:a.id,fields:f,ledgerText:b0Ledger(a.id,H.recs.filter(r=>r.id.startsWith(hero+'|')))});}}
 // RU
 const base={};for(const f of ['game.js','tutorial.js']){base[f]=gshow(RU.BASE,f);if(sha(base[f])!==RU.BASE_SHA256[f])throw Error('base pin '+f);}
 const rd=f=>fs.readFileSync(path.join(wip,f),'utf8');const baseSrc=base['tutorial.js']+'\n'+base['game.js'],cur=rd('tutorial.js')+'\n'+rd('game.js'),en=rd('locales/en.js');
 const hrd=f=>fs.readFileSync(path.join(hist,f),'utf8');const hcur=hrd('tutorial.js')+'\n'+hrd('game.js'),hen=hrd('locales/en.js');
 out.ru.diff=[];out.ru.total=0;out.ru.histDiff=0;out.ru.dupNames=[];
 for(const [i,hero] of ['eng','ast','kee'].entries()){
  const want=await RU.session(RU.context(baseSrc,{seed:4100+i,navigator:{language:'ru-RU',languages:['ru-RU']}}),hero);
  const names=want.map(x=>x[0]);const dn=names.filter((x,j)=>names.indexOf(x)!==j);if(dn.length)out.ru.dupNames.push(hero+':'+dn.join(','));
  for(const [cfg,src,hsrc,nav] of [['ru-device+en',en+'\n'+cur,hen+'\n'+hcur,{language:'ru-RU',languages:['ru-RU']}],['no-language',cur,hcur,null]]){
   const got=await RU.session(RU.context(src,{seed:4100+i,navigator:nav}),hero);const hg=await RU.session(RU.context(hsrc,{seed:4100+i,navigator:nav}),hero);
   out.ru.total+=got.length;if(got.length!==want.length)out.ru.diff.push({step:hero,cfg,fields:['length '+got.length]});
   for(let k=0;k<want.length;k++){if(hg[k][1]!==want[k][1]||hg[k][0]!==want[k][0])out.ru.histDiff++;
    if(got[k][0]!==want[k][0]){out.ru.diff.push({step:hero+'|'+k,cfg,fields:['name']});continue;}
    if(got[k][1]===want[k][1])continue;let f=[];try{const A=JSON.parse(want[k][1]),B=JSON.parse(got[k][1]);if(Array.isArray(A)&&A.length===4){if(A[0]!==B[0])f.push('G');if(JSON.stringify(A[2])!==JSON.stringify(B[2]))f.push('log');if(JSON.stringify(A[3])!==JSON.stringify(B[3]))f.push('storage');f.push(...domDiff(A[1],B[1]));}else f.push('record');}catch{f.push('record-unparsed');}
    out.ru.diff.push({step:`${hero}|${want[k][0]}`,cfg,fields:f,ledgerText:ruLedgerText(want[k][0])});}}}
 // attribute to ledger IDs
 const byText=(file,text)=>ledger.entries.filter(e=>e.file===file&&e.text===text).map(e=>e.id);
 const ids={};const add=(id,s)=>{(ids[id]=ids[id]||[]).push(s);};
 for(const d of out.b0.diff){const m=byText('B0-ui',d.ledgerText);if(m.length!==1)add('UNRESOLVED:'+d.ledgerText,d.step);else add(m[0],d.step);}
 for(const d of out.ru.diff){const m=byText('check-ru-preservation-L2',d.ledgerText);if(m.length!==1)add('UNRESOLVED:'+d.ledgerText,d.step+'@'+d.cfg);else add(m[0],d.step+'@'+d.cfg);
  add(byText('check-ru-preservation-L2','steps.push([name,c.snap()])')[0],d.step+'@'+d.cfg);}
 out.ids=Object.fromEntries(Object.entries(ids).map(([k,v])=>[k,{n:v.length,unique:new Set(v).size,steps:v}]));
 out.fieldsSummary={b0:[...new Set(out.b0.diff.map(d=>d.fields.join(',')))],ru:[...new Set(out.ru.diff.map(d=>d.fields.join(',')))]};
 fs.writeFileSync(outF,JSON.stringify(out,null,1));
 console.log(JSON.stringify({histV1:H.v1.slice(0,8),approvedUi:(out.b0.approvedUi||'').slice(0,8),wipV1:W.v1.slice(0,8),b0Steps:out.b0.steps,b0Diff:out.b0.diff.length,ruTotal:out.ru.total,ruHistDiff:out.ru.histDiff,ruDiff:out.ru.diff.length,dupNames:out.ru.dupNames,fields:out.fieldsSummary,ids:Object.fromEntries(Object.entries(out.ids).map(([k,v])=>[k,v.n+'/'+v.unique]))},null,1));
})().catch(e=>{console.error(e.stack);process.exit(1);});
