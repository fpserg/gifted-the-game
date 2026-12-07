#!/usr/bin/env node
// #96 cycle 3 (PI #7474201744, Architect #7474236556 / #7474127755): the observer and the comparator used by the status
// inspection and placement proofs (scripts/check-status-inspection.cjs, scripts/check-status-browser.cjs).
//  * DECISION and FORMATTING are separate: compareAll() returns EVERY difference as a structured record {path:[keys],
//    kind} with no limit; format() only shortens what is printed and always states the full count. No consumer filters
//    printed strings; exclusions are exact paths applied while observing (presentation only, see PRESENTATION).
//  * The observed bindings are taken from the JS ENGINE, not from a source scan: the global lexical scope names of the
//    context (V8 inspector Runtime.globalLexicalScopeNames — every top-level let/const/class, with or without an
//    initializer) plus every own property of the global object (var/function declarations and anything assigned to
//    globalThis), minus the harness objects listed in HARNESS (DOM, console…) and the observer's own variables.
//  * Extra observations outside the bindings: the AI public history of the live match (AI_PUBLIC_HISTORY.get(G), read
//    without creating it), the pending timer/frame queue (functions with identity), localStorage, the seeded random
//    stream (state and draw count, read without drawing).
//  * Unreadable binding, unknown accessor or observer exception: the observation is INCOMPLETE and the caller fails.
// Usage (comparator/observer self-test, no game code): node scripts/state-compare.cjs
'use strict';
const vm=require('vm'),inspector=require('inspector');
const PRESENTATION=['G.info','infoLastHtml'];
// exact paths that are never game state: the inspection/info text and the render cache of the info panel
const OBS_SRC=`globalThis.__INTR=(roots)=>{
 // intrinsic objects: the language built-ins and host objects of the harness, their prototype chains and members
 // (to depth 3), the prototypes of the function kinds. They are shown as <intrinsic> and not traversed: not game state.
 const set=new WeakSet(),q=[];const add=(v,d)=>{if(v===null||(typeof v!=='object'&&typeof v!=='function')||set.has(v))return;set.add(v);q.push([v,d]);};
 for(const r of roots){let v;try{v=(0,eval)(r);}catch{continue;}add(v,0);}
 for(const f of [function(){},async function(){},function*(){},async function*(){},()=>{}])add(Object.getPrototypeOf(f),0);
 add(Object.getPrototypeOf(function*(){}).prototype,0);add(Object.getPrototypeOf(async function*(){}).prototype,0);
 while(q.length){const [v,d]=q.shift();add(Object.getPrototypeOf(v),d);if(d>=3)continue;
  for(const k of Reflect.ownKeys(v)){let dsc;try{dsc=Object.getOwnPropertyDescriptor(v,k);}catch{continue;}if(dsc&&'value' in dsc)add(dsc.value,d+1);if(dsc&&dsc.get)add(dsc.get,d+1);if(dsc&&dsc.set)add(dsc.set,d+1);}}
 globalThis.__intr=set;return true;};
globalThis.__OBS=(names,exprs,excl,identity)=>{
 const ids=globalThis.__ids||(globalThis.__ids=new WeakMap());const intr=globalThis.__intr;
 if(!intr)throw Error('observer: intrinsics not initialised');
 const idOf=o=>{if(!ids.has(o))ids.set(o,globalThis.__nid=(globalThis.__nid||0)+1);return ids.get(o);};
 const seen=new Map(),unreadable=[];
 const ser=(v,p)=>{if(excl.includes(p))return '<presentation>';const t=typeof v;
  if(v===null||t==='boolean'||t==='string')return v;if(t==='number')return Number.isFinite(v)?v:String(v);
  if(t==='undefined')return '<undefined>';if(t==='bigint'||t==='symbol')return t+':'+String(v);
  if(intr.has(v))return '<intrinsic>';
  const id=identity?idOf(v):0;
  if(t==='function'){const o={'<fn>':v.name};if(identity)o['#']=id;for(const k of Object.getOwnPropertyNames(v)){if(['length','name','prototype','arguments','caller'].includes(k))continue;const d=Object.getOwnPropertyDescriptor(v,k);o[k]='value' in d?ser(d.value,p+'.'+k):(unreadable.push(p+'.'+k),'<accessor>');}return o;}
  if(seen.has(v))return {'<ref>':seen.get(v),'#':id};seen.set(v,p);
  if(v instanceof Promise)return {'<promise>':id};
  if(v instanceof WeakMap||v instanceof WeakSet)return {'<weak>':id};
  if(v instanceof Map)return {'#':id,'<map>':[...v].map(([k,x],i)=>[ser(k,p+'.<k'+i+'>'),ser(x,p+'.<v'+i+'>')])};
  if(v instanceof Set)return {'#':id,'<set>':[...v].map((x,i)=>ser(x,p+'.<'+i+'>'))};
  const o={'#':id};if(Array.isArray(v))o['<len>']=v.length;
  for(const k of Object.getOwnPropertyNames(v)){if(Array.isArray(v)&&k==='length')continue;const d=Object.getOwnPropertyDescriptor(v,k);
   if('value' in d)o[k]=ser(d.value,p+'.'+k);else{unreadable.push(p+'.'+k);o[k]='<accessor>';}}
  for(const s of Object.getOwnPropertySymbols(v)){const d=Object.getOwnPropertyDescriptor(v,s);o['@'+String(s)]='value' in d?ser(d.value,p+'.@'+String(s)):'<accessor>';}
  const pr=Object.getPrototypeOf(v);if(pr&&pr!==Object.prototype&&pr!==Array.prototype&&pr!==Function.prototype)o['<proto>']=ser(pr,p+'.<proto>');
  return o;};
 const out={},missing=[];
 for(const n of names){const gd=Object.getOwnPropertyDescriptor(globalThis,n);if(gd&&!('value' in gd)){unreadable.push(n+' (global accessor)');continue;}
  let v;try{v=(0,eval)(n);}catch(e){missing.push(n);continue;}out[n]=ser(v,n);}
 for(const [label,expr] of exprs){let v;try{v=(0,eval)(expr);}catch(e){missing.push(label);continue;}out[label]=ser(v,label);}
 return JSON.stringify({out,missing,unreadable});};`;
// ---------- engine binding names (vm contexts in this process) ----------
let session=null;const ctxIdByName=new Map();let ctxN=0;
function inspectorSession(){if(session)return session;session=new inspector.Session();session.connect();
 session.on('Runtime.executionContextCreated',m=>ctxIdByName.set(m.params.context.name,m.params.context.id));session.post('Runtime.enable');return session;}
function createContext(g){inspectorSession();const name='gifted-obs-'+(++ctxN);const ctx=vm.createContext(g,{name});const id=ctxIdByName.get(name);
 if(!id)throw Error('observer: the inspector did not report the context');return {ctx,id,harness:Object.getOwnPropertyNames(g)};}
// initialise the intrinsic set of a context: its built-in globals and the harness host objects (call after OBS_SRC)
function initIntrinsics(c){const roots=[...BUILTINS_LIST(),...c.harness.filter(n=>!['__t_tq'].includes(n))];vm.runInContext(`__INTR(${JSON.stringify(roots)})`,c.ctx);}
function lexicalNames(id){let out=null,err=null;inspectorSession().post('Runtime.globalLexicalScopeNames',{executionContextId:id},(e,r)=>{err=e;out=r;});
 if(err||!out)throw Error('observer: global lexical scope names unavailable');return out.names;}
// harness objects never observed as game state (DOM and host objects; localStorage is observed separately as text)
const HARNESS_SKIP=['console','document','window','location','Intl','navigator','performance','localStorage','Promise','Date','setTimeout','clearTimeout','requestAnimationFrame'];
const OBSERVER_OWN=['__OBS','__ids','__nid','__INTR','__intr'];
// the JS built-ins of an empty context (Array, Math…, globalThis): language objects, not game state (limitation:
// a game that patched a built-in prototype would not be seen here)
const BUILTINS=new Set(vm.runInContext('Object.getOwnPropertyNames(globalThis)',vm.createContext({})));
const BUILTINS_LIST=()=>[...BUILTINS].filter(n=>n!=='globalThis');
function engineNames(c){
 const lex=lexicalNames(c.id),props=vm.runInContext('Object.getOwnPropertyNames(globalThis)',c.ctx);
 return [...new Set([...lex,...props])].filter(n=>!BUILTINS.has(n)&&!HARNESS_SKIP.includes(n)&&!OBSERVER_OWN.includes(n)&&!/^__t_/.test(n)).sort();
}
// ---------- comparison: complete decision, bounded formatting ----------
function compareAll(a,b,path=[],out=[]){
 if(a===b)return out;
 const oa=typeof a==='object'&&a!==null,ob=typeof b==='object'&&b!==null;
 if(!oa||!ob){out.push({path,kind:'value',a,b});return out;}
 for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
  if(!(k in a)){out.push({path:[...path,k],kind:'added',b:b[k]});continue;}
  if(!(k in b)){out.push({path:[...path,k],kind:'removed',a:a[k]});continue;}
  if(k==='#'){if(a[k]!==b[k])out.push({path,kind:'identity',a:a[k],b:b[k]});continue;}
  compareAll(a[k],b[k],[...path,k],out);}
 return out;
}
const pathStr=p=>p.join('.');
const short=v=>{const s=JSON.stringify(v);return s===undefined?'undefined':s.length>60?s.slice(0,57)+'…':s;};
function format(diffs,limit=3){
 const shown=diffs.slice(0,limit).map(d=>d.kind==='identity'?`${pathStr(d.path)} (identity ${d.a}→${d.b})`:d.kind==='value'?`${pathStr(d.path)}: ${short(d.a)} → ${short(d.b)}`:`${pathStr(d.path)}: ${d.kind}`);
 return `${diffs.length} difference(s): ${shown.join('; ')}${diffs.length>limit?`; … (+${diffs.length-limit} more, all counted)`:''}`;
}
// an observation is complete only if every requested binding was readable and no accessor was skipped
function complete(o){return !o.missing.length&&!o.unreadable.length;}
// ---------- self-test of the comparator and the observer (synthetic contexts, no game code) ----------
function selfTest(){
 const rows=[];const t=(name,cond,detail='')=>rows.push([name,!!cond,detail]);
 const mk=src=>{const c=createContext({});vm.runInContext(src,c.ctx);vm.runInContext(OBS_SRC,c.ctx);initIntrinsics(c);return c;};
 const obs=(c,excl=PRESENTATION,identity=true)=>JSON.parse(vm.runInContext(`__OBS(${JSON.stringify(engineNames(c))},[],${JSON.stringify(excl)},${identity})`,c.ctx));
 // 0 / 1 / 12 / >12 differences, order independent
 const many=n=>{const a={},b={};for(let i=0;i<n;i++){a['k'+i]=i;b['k'+i]=i+1;}return [a,b];};
 for(const n of [0,1,12,13,40]){const [a,b]=many(n);const d=compareAll(a,b);t(`${n} differences → ${n} counted`,d.length===n,format(d));}
 {const [a,b]=many(30);b.k29=a.k29;b.zz=1;a.zz=2;const d=compareAll(a,b);t('forbidden difference AFTER 29 others is counted (not cut by the display limit)',d.some(x=>pathStr(x.path)==='zz')&&d.length===30,format(d));}
 {const [a,b]=many(30);const a2={aa:1,...a},b2={aa:2,...b};const d=compareAll(a2,b2);t('forbidden difference BEFORE 30 others is counted',d.some(x=>pathStr(x.path)==='aa')&&d.length===31);}
 {const a={x:{y:[1,2,3]},z:{w:1}},b={x:{y:[1,9,3]},z:{w:2}};t('several differences, nested',compareAll(a,b).length===2);}
 {const d=compareAll({a:1},{a:1,b:2});t('added key',d.length===1&&d[0].kind==='added');}
 {const d=compareAll({a:1,b:2},{a:1});t('removed key',d.length===1&&d[0].kind==='removed');}
 {const d=compareAll({'#':1,v:1},{'#':2,v:1});t('identity change with equal content',d.length===1&&d[0].kind==='identity');}
 {const d=format(compareAll(...many(20)),3);t('display limit: 3 shown, full count 20 stated',/^20 difference/.test(d)&&/\+17 more, all counted/.test(d),d);}
 // observer: engine names, exact presentation exclusion, prefix/sibling collisions, identity, missing/unreadable
 {const c=mk('let G={info:1,infoX:1,hand:{p:[1]},handX:2},infoLastHtml="a",infoLastHtmlX="b";let noInit;class K{};var v=1;function f(){}');
  const names=engineNames(c);t('engine names include let without initializer, class, var, function',['G','noInit','K','v','f','infoLastHtml','infoLastHtmlX'].every(n=>names.includes(n)),names.join(','));
  const o0=obs(c);vm.runInContext('G.info=2;infoLastHtml="b"',c.ctx);const o1=obs(c);t('presentation-only change (G.info, infoLastHtml) → 0 differences',compareAll(o0.out,o1.out).length===0);
  vm.runInContext('G.infoX=2;infoLastHtmlX="c";G.handX=3',c.ctx);const o2=obs(c);const d=compareAll(o1.out,o2.out).map(x=>pathStr(x.path)).sort().join(',');
  t('sibling/prefix names (G.infoX, infoLastHtmlX, G.handX) are NOT excluded',d==='G.handX,G.infoX,infoLastHtmlX',d);
  vm.runInContext('G.hand.p=[1]',c.ctx);const o3=obs(c);const d3=compareAll(o2.out,o3.out);t('array replaced by an equal array → identity difference',d3.length===1&&d3[0].kind==='identity',format(d3));
  vm.runInContext('noInit=5;K.s=1',c.ctx);const o4=obs(c);t('binding without initializer and class static changes are seen',compareAll(o3.out,o4.out).length===2);
  vm.runInContext('globalThis.newGlobal=1',c.ctx);const n2=engineNames(c);t('new global property becomes an observed binding',n2.includes('newGlobal'));}
 {const c=mk('Object.defineProperty(globalThis,"gx",{get(){return 1;},configurable:true})');const o=obs(c);t('global accessor → observation incomplete',!complete(o),JSON.stringify(o.unreadable));}
 {const c=mk('let G={};Object.defineProperty(G,"x",{get(){return 1;}})');const o=obs(c);t('accessor → observation incomplete',!complete(o),JSON.stringify(o.unreadable));}
 {const c=mk('let G={}');const o=JSON.parse(vm.runInContext('__OBS(["G","nope"],[],[],true)',c.ctx));t('unknown binding → observation incomplete',!complete(o)&&o.missing.includes('nope'));}
 {const c=mk('const W=new WeakMap();let G={};W.set(G,{h:[1]})');const read=()=>JSON.parse(vm.runInContext('__OBS([],[["W.get(G)","W.get(G)"]],[],true)',c.ctx));const a=read();vm.runInContext('W.get(G).h.push(2)',c.ctx);const b=read();
  t('WeakMap content read through its live key is compared',compareAll(a.out,b.out).length===2);}
 return rows;
}
module.exports={PRESENTATION,OBS_SRC,initIntrinsics,createContext,engineNames,lexicalNames,compareAll,format,pathStr,complete,selfTest,HARNESS_SKIP};
if(require.main===module){
 const rows=selfTest();for(const [n,ok,d] of rows)console.log(`  ${ok?'PASS':'FAIL'} ${n}${d?' — '+String(d).slice(0,140):''}`);
 const bad=rows.filter(r=>!r[1]).length;if(bad){console.error(`FAIL: ${bad} comparator/observer self-test(s)`);process.exit(1);}
 console.log(`PASS: comparator/observer self-test ${rows.length}/${rows.length}`);
}
