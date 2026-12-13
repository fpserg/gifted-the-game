// SI independent ledger trace: seeded ≥20 % sample + every REPLACE/RETIRE. Source = UI_HIST 81e3413, target = HEAD worktree.
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const HEAD='/home/claude/pr95f',GIT='/home/claude/gifted-the-game',HIST='81e3413110d6fe7ba5def69cf3ea8c97e549d89f';
const show=(rev,f)=>{try{return execFileSync('git',['-C',GIT,'show',`${rev}:${f}`],{encoding:'utf8',maxBuffer:1<<28});}catch{return null;}};
const L=JSON.parse(fs.readFileSync(HEAD+'/docs/ui-2.0/assertion-ledger.json','utf8'));
let s=20261213;const rnd=()=>((s=(Math.imul(s,1103515245)+12345)>>>0)/4294967296);
const pick=[...L.entries].map(e=>[rnd(),e]).sort((a,b)=>a[0]-b[0]).slice(0,Math.ceil(L.entries.length*0.21)).map(x=>x[1]);
const extra=L.entries.filter(e=>e.status==='REPLACE'||e.status==='RETIRE');const sample=[...new Set([...pick,...extra])];
const norm=t=>t.replace(/\s+/g,' ').trim();
const b0src=show(HIST,'scripts/behaviour-baseline.cjs'),uic=fs.readFileSync(HEAD+'/scripts/check-ui-contract.cjs','utf8'),sem=fs.readFileSync(HEAD+'/scripts/behaviour-semantic.cjs','utf8');
const rows=[];for(const e of sample){let src='?',tgt='?';
 if(/^check-/.test(e.file)){const base=e.file.replace(/-L2$|-REACH$|§.*$/,'');const h=show(HIST,`scripts/${base}.cjs`);
  if(!h)src='source file missing';else{const lines=h.split('\n');const at=lines[e.line-1]||'';const tx=norm(e.text);src=norm(at).includes(tx.slice(0,60))?'ok@line':(norm(h).includes(tx)?'ok(elsewhere)':(norm(h).includes(tx.replace(/^\S+\s/,''))?'ok(partial)':'NOT FOUND: '+tx.slice(0,50)));}}
 else if(/^B0-/.test(e.file)){const tag=e.text.split(' ').slice(1).join(' ')||e.text;src=b0src&&(b0src.includes('step(')||b0src.includes('snap('))?'B0 scenario present':'?';
  if(e.file==='B0-ui'){const ok=/^(eng|ast|kee) /.test(e.text);src=ok?'B0 ui step':'B0 text?';}}
 if(e.status==='KEEP'){if(/^scripts\//.test(e.target)){const tf=e.target.split(' ')[0];const t=fs.existsSync(HEAD+'/'+tf)?fs.readFileSync(HEAD+'/'+tf,'utf8'):null;const tt=e.file.endsWith('REACH')?e.text.replace(/^REACH /,''):e.text;tgt=!t?'target missing':(norm(t).includes(norm(tt))?(e.file.endsWith('REACH')?'REACH message kept':'assertion kept verbatim'):'NOT VERBATIM');}
  else if(/^B0/.test(e.target))tgt=show('803d941','docs/refactor-baseline/behaviour-baseline.json')===show('72f3afb','docs/refactor-baseline/behaviour-baseline.json')?'B0 baseline pinned, unchanged':'B0 CHANGED';}
 else if(e.status==='MOVE-UI')tgt=uic.includes(e.target)?'UI-C id present':'UI-C id MISSING';
 else if(e.status==='MOVE-S')tgt=sem.includes(`'${e.target}'`)||sem.includes(`"${e.target}"`)?'B0-S component present':'component MISSING';
 else tgt='REPLACE/RETIRE: '+(e.replacement||e.reason||'?');
 rows.push([e.id,e.status,e.target,src,tgt]);}
const bad=rows.filter(r=>/NOT|MISSING|missing|CHANGED|\?/.test(r[3]+r[4]));
console.log(`sample ${sample.length}/${L.entries.length} (${(100*sample.length/L.entries.length).toFixed(1)} %), REPLACE/RETIRE ${extra.length}`);
const by={};for(const r of rows){const k=r[1];by[k]=(by[k]||0)+1;}console.log(JSON.stringify(by));
for(const r of bad)console.log('CHECK',r.join(' | '));console.log(bad.length?`${bad.length} to review`:'all sampled entries traced');
fs.writeFileSync('trace.json',JSON.stringify(rows,null,1));
