const fs=require('fs');const dir=process.argv[2];let tot=0,bad=0;const rows=[];
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort()){const j=JSON.parse(fs.readFileSync(dir+'/'+f));const r=j.setup||j;if(!r.out){rows.push(f+' NO DATA');continue;}
 const portrait=r.vh>r.vw,lowLand=!portrait&&r.vh<=375;let fmin={};
 for(const o of r.out){tot++;for(const [k,v] of Object.entries(o.font))fmin[k]=Math.min(fmin[k]||99,v);
  const p=[];if(o.docH>0||o.docW>0||o.sy>0)p.push(`DOC ${o.docH}/${o.docW}/sy${o.sy}`);if(o.fixed.length)p.push('FIXED '+JSON.stringify(o.fixed));if(o.handBad)p.push('HAND '+o.handBad);if(o.clip.length)p.push('CLIP '+o.clip.join(','));
  if(o.unreach)p.push('UNREACH '+o.unreach);if(o.docMoved)p.push('DOCMOVED '+o.docMoved);if(o.minSq<44)p.push(`HIT ${o.minSq} ${o.minWho}`);if(o.minLoc<44)p.push('LOCHIT '+o.minLoc);
  if(o.bOver>1&&!(lowLand&&/auto|scroll/.test(o.bOy)))p.push(`BOARD-OVER ${o.bOver} ${o.bOy}`);
  if(p.length){bad++;rows.push(`${f.replace('.json','')} ${o.set} L${o.lanes} K${o.K} h${o.hp} ${o.sides}: ${p.join('; ')}`);}}
 const sc=r.out.filter(o=>o.bOver>1).length;rows.push(`# ${f}: ${r.out.length} states, board scroll states ${sc}, min fonts ${JSON.stringify(fmin)}`);}
console.log(rows.join('\n'));console.log(`TOTAL ${tot} states, flagged ${bad}`);
