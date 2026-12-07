#!/usr/bin/env node
// #96 (UI-CONTRACT): the ONE authorised difference between the historical and the current presentation of a lane
// status, as an exact, verifiable mapping. Used by the CURRENT mode of scripts/behaviour-semantic.cjs --dual and of
// scripts/check-ru-preservation.cjs layer 2. The historical mode of both never uses it.
//
// Authorised (Architect 7465313046, Issue #96): a blocked/suppressed lane shows a compact status mark and its name as a
// button whose accessible name carries the full status, instead of the status line under the rule:
//   historical  <div class="ln">NAME</div><div class="lt">RULE<br>STATUS</div>
//   current     <span class="st-mark loc-status st-SIDE" data-l="L" aria-hidden="true">GLYPH</span><button type="button"
//               class="ln loc-status st-SIDE" data-l="L" aria-label="NAME. STATUS">NAME</button><div class="lt">RULE</div>
// The mapping turns the current form back into the historical form; the caller then requires the WHOLE step (every
// other element, attribute, the state, journal, storage and RNG) to equal the historical record. So it explains only
// this fragment and nothing else. A fragment is accepted only if every field is consistent and correct:
//   SIDE    one of own / foe / off, the same on the mark and on the button;
//   GLYPH   the fixed glyph of SIDE (own ⛔▾ = your lane blocked, foe ⛔▴ = the opponent's, off ⏸ = rule disabled);
//   L       the same on both and equal to data-l of the enclosing .loc (the real lane);
//   STATUS  exactly the historical text of the message key of SIDE (text = key + duration «в этом ходу» / «на этот ход»);
//   NAME    the button text, repeated exactly at the start of the accessible name.
// Any other use of loc-status / st-mark, or any fragment that fails one rule, is an error (fail closed).
// Expected texts are literal constants here and are VERIFIED against fixed historical sources, never read from the
// code under test: Russian against the pinned base main 7934730 (scripts/check-ru-preservation.cjs, SHA-256 pinned),
// English against locales/en.js of UI_HIST 81e3413 (git object). A missing source is an error.
// Usage (self-test of the mapping, fast, no game code): node scripts/ui-status-markup.cjs [--self-test]
'use strict';
const {execFileSync}=require('child_process');
const UI_HIST='81e3413110d6fe7ba5def69cf3ea8c97e549d89f';
const SIDES={own:{glyph:'⛔▾',key:'lane.blocked.p'},foe:{glyph:'⛔▴',key:'lane.blocked.e'},off:{glyph:'⏸',key:'lane.suppressed'}};
const TEXTS={
 ru:{'lane.blocked.p':'⛔ Ты не можешь играть здесь в этом ходу.','lane.blocked.e':'⛔ Соперник не может играть здесь в этом ходу.','lane.suppressed':'⏸ Правило отключено на этот ход.'},
 en:{'lane.blocked.p':'⛔ You can’t play here this turn.','lane.blocked.e':'⛔ The opponent can’t play here this turn.','lane.suppressed':'⏸ The rule is disabled this turn.'},
};
// Russian: each text must be a string literal in the pinned historical game.js (exactly once). English: each key must
// map to exactly this text in the historical English resource.
function verifyTexts({ruBaseGame,enHist}){
 const e=[];
 if(typeof ruBaseGame!=='string'||!ruBaseGame)e.push('historical Russian source (base game.js) missing');
 else for(const [k,t] of Object.entries(TEXTS.ru)){const n=ruBaseGame.split(`'${t}'`).length-1;if(n!==1)e.push(`Russian ${k} «${t}» found ${n}× in the historical base game.js (expected 1)`);}
 if(enHist!==undefined){
  if(typeof enHist!=='string'||!enHist)e.push('historical English resource (UI_HIST locales/en.js) missing');
  else for(const [k,t] of Object.entries(TEXTS.en)){const n=enHist.split(`'${k}': '${t}'`).length-1;if(n!==1)e.push(`English ${k} «${t}» found ${n}× in UI_HIST locales/en.js (expected 1)`);}
 }
 return e;
}
function gitShow(root,ref,f){return execFileSync('git',['-C',root,'show',`${ref}:${f}`],{encoding:'utf8',maxBuffer:64<<20,stdio:['ignore','pipe','pipe']});}
const FRAG=/<span class="st-mark loc-status st-([a-z]+)" data-l="(\d+)" aria-hidden="true">([^<]*)<\/span><button type="button" class="ln loc-status st-([a-z]+)" data-l="(\d+)" aria-label="([^"<>]*)">([^<>]*)<\/button><div class="lt">((?:(?!<\/div>)[^])*)<\/div>/g;
const LOC_BEFORE=/<div class="loc(?: [a-z -]+)?" data-l="(\d+)"[^>]*>(?:<div class="sc(?: win)?">[^<]*<\/div>)\s*$/;
// html -> {html (historical form), mapped:[{lane,side,key}], errors:[]}. lang: 'ru' | 'en'.
function toHistorical(html,lang='ru'){
 const T=TEXTS[lang],errors=[],mapped=[];
 if(!T)return {html,mapped,errors:['unknown language '+lang]};
 if(typeof html!=='string')return {html,mapped,errors};
 const out=html.replace(FRAG,(m,s1,l1,glyph,s2,l2,aria,name,rule,off,str)=>{
  const bad=x=>{errors.push(`status at lane ${l1}: ${x}`);return m;};
  if(!SIDES[s1]||s1!==s2)return bad(`side mark st-${s1} / button st-${s2}`);
  if(l1!==l2)return bad(`data-l ${l1} on the mark, ${l2} on the button`);
  const loc=LOC_BEFORE.exec(str.slice(Math.max(0,off-600),off));
  if(!loc)return bad('not directly inside a .loc after its score');
  if(loc[1]!==l1)return bad(`data-l ${l1}, but the enclosing .loc is lane ${loc[1]}`);
  if(glyph!==SIDES[s1].glyph)return bad(`glyph «${glyph}» is not the ${s1} glyph «${SIDES[s1].glyph}»`);
  const status=T[SIDES[s1].key];
  if(aria!==`${name}. ${status}`)return bad(`accessible name «${aria}» is not «${name}. ${status}» (${SIDES[s1].key})`);
  if(!name)return bad('empty name');
  mapped.push({lane:+l1,side:s1,key:SIDES[s1].key});
  return `<div class="ln">${name}</div><div class="lt">${rule}<br>${status}</div>`;
 });
 if(/loc-status|st-mark/.test(out))errors.push('status markup outside the authorised form: '+(/.{0,80}(loc-status|st-mark).{0,80}/s.exec(out)||[''])[0]);
 return {html:out,mapped,errors};
}
// B0/RU fake-DOM snapshot: [[key,innerHTML,textContent,classes,hidden,disabled,style,attr], …]. Only innerHTML is
// mapped; any status markup in textContent/attributes is left as is (and then differs from the history).
function mapSnapshot(snap,lang='ru'){
 const errors=[],mapped=[];
 const out=snap.map(e=>{const r=toHistorical(e[1],lang);errors.push(...r.errors.map(x=>`${e[0]}: ${x}`));mapped.push(...r.mapped);return r.mapped.length?[e[0],r.html,...e.slice(2)]:e;});
 for(const e of snap)for(const i of [2,3,6,7])if(/loc-status|st-mark/.test(String(e[i])))errors.push(`${e[0]}: status markup in a field that is not mapped`);
 return {snap:out,mapped,errors};
}
// Fixed samples: the historical and the authorised form of one lane, and forged variants that must be refused.
function sample(side='own',lang='ru',o={}){
 const s={side,l:'0',locL:'0',glyph:SIDES[side].glyph,name:'Колодец удачи',status:TEXTS[lang][SIDES[side].key],rule:'Сыгранная здесь карта: удача (50%) — +3 силы.',...o};
 const head=`<div class="lane locked" data-l="${s.locL}"><div class="slots"></div>\n   <div class="loc blocked" data-l="${s.locL}" style="x"><div class="sc win">2</div>\n   `;
 const tail=`\n   <div class="sc">0</div></div></div>`;
 return {
  hist:head+`<div class="ln">${s.name}</div><div class="lt">${s.rule}<br>${s.status}</div>`+tail,
  cur:head+`<span class="st-mark loc-status st-${s.side}" data-l="${s.l}" aria-hidden="true">${s.glyph}</span><button type="button" class="ln loc-status st-${o.side2||s.side}" data-l="${o.l2||s.l}" aria-label="${o.aria??`${s.name}. ${s.status}`}">${s.name}</button><div class="lt">${s.rule}${o.ltExtra||''}</div>`+tail,
 };
}
const SELF_TEST=[
 // [name, html, lang, expect: 'map' (=historical sample) | 'refuse']
 ['own, Russian',()=>sample('own'),'ru','map'],['foe, Russian',()=>sample('foe'),'ru','map'],['off, Russian',()=>sample('off'),'ru','map'],
 ['own, English',()=>sample('own','en',{name:'Well of Luck'}),'en','map'],['off, English',()=>sample('off','en',{name:'Well of Luck'}),'en','map'],
 ['historical form unchanged',()=>({cur:sample('own').hist,hist:sample('own').hist}),'ru','map'],
 ['wrong glyph (foe glyph on own)',()=>sample('own','ru',{glyph:SIDES.foe.glyph}),'ru','refuse'],
 ['side swapped on the button',()=>sample('own','ru',{side2:'foe'}),'ru','refuse'],
 ['unknown side',()=>sample('own','ru',{side:'xx',glyph:SIDES.own.glyph}),'ru','refuse'],
 ['wrong status text for the side (foe text on own)',()=>sample('own','ru',{aria:`Колодец удачи. ${TEXTS.ru['lane.blocked.e']}`}),'ru','refuse'],
 ['wrong duration («на следующем ходу»)',()=>sample('own','ru',{aria:'Колодец удачи. ⛔ Ты не можешь играть здесь на следующем ходу.'}),'ru','refuse'],
 ['English status in the Russian game',()=>sample('own','ru',{aria:`Колодец удачи. ${TEXTS.en['lane.blocked.p']}`}),'ru','refuse'],
 ['message key instead of text',()=>sample('own','ru',{aria:'Колодец удачи. lane.blocked.p'}),'ru','refuse'],
 ['accessible name without the location name',()=>sample('own','ru',{aria:TEXTS.ru['lane.blocked.p']}),'ru','refuse'],
 ['accessible name of another location',()=>sample('own','ru',{aria:`Кузня. ${TEXTS.ru['lane.blocked.p']}`}),'ru','refuse'],
 ['data-l of another lane on both',()=>sample('own','ru',{l:'1'}),'ru','refuse'],
 ['data-l differs between mark and button',()=>sample('own','ru',{l2:'2'}),'ru','refuse'],
 ['status kept twice (also under the rule)',()=>sample('own','ru',{ltExtra:'<br>'+TEXTS.ru['lane.blocked.p']}),'ru','map-differs'],
 ['extra attribute on the button',()=>{const s=sample('own');s.cur=s.cur.replace('<button type="button"','<button type="button" tabindex="-1"');return s;},'ru','refuse'],
 ['mark without the button',()=>{const s=sample('own');s.cur=s.cur.replace(/<button[^]*?<\/button>/,'<div class="ln">Колодец удачи</div>');return s;},'ru','refuse'],
 ['status markup outside a lane',()=>({cur:'<div class="ovl"><span class="st-mark">⛔▾</span></div>',hist:''}),'ru','refuse'],
];
function selfTest(){
 const rows=[];
 for(const [name,mk,lang,expect] of SELF_TEST){const s=mk(),r=toHistorical(s.cur,lang);
  const ok=expect==='map'?(!r.errors.length&&r.html===s.hist):expect==='map-differs'?(!r.errors.length&&r.html!==s.hist):r.errors.length>0;
  rows.push([name,expect,ok,r.errors[0]||(r.html===s.hist?'= historical':'≠ historical')]);}
 return rows;
}
module.exports={UI_HIST,SIDES,TEXTS,verifyTexts,toHistorical,mapSnapshot,selfTest,gitShow};
if(require.main===module){
 const rows=selfTest();
 console.log('| Sample | Expected | Result | Detail |\n|---|---|---|---|');
 for(const [n,e,ok,d] of rows)console.log(`| ${n} | ${e} | ${ok?'OK':'WRONG'} | ${String(d).replace(/\|/g,'\\|').slice(0,160)} |`);
 const root=require('path').join(__dirname,'..');let src={};
 try{src.ruBaseGame=gitShow(root,'7934730eef32777f11c5a6008b7ab80338d0ad3b','game.js');}catch{src.ruBaseGame=null;}
 try{src.enHist=gitShow(root,UI_HIST,'locales/en.js');}catch{src.enHist=null;}
 const ve=verifyTexts(src);for(const x of ve)console.log('SOURCE ERROR: '+x);
 const bad=rows.filter(r=>!r[2]).length;
 if(bad||ve.length){console.error(`FAIL: ${bad} sample(s) wrong, ${ve.length} source error(s)`);process.exit(1);}
 console.log(`PASS: status mapping self-test ${rows.length}/${rows.length}; expected texts verified against base 7934730 (RU) and UI_HIST ${UI_HIST.slice(0,7)} (EN)`);
}
