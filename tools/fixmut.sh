#!/bin/bash
# SI own fixture mutants (copies of bb04ba6; one anchor each) → full check-status-contract on dd341a6 worktree
F=/home/claude/trees/bb04ba6; OUT=/home/claude/logs97/fixmut; mkdir -p $OUT
mk(){ local n=$1 file=$2 from=$3 to=$4; local d=/tmp/fm-$n; rm -rf $d; cp -r $F $d;
 node -e 'const fs=require("fs");const [f,a,b]=process.argv.slice(1);const s=fs.readFileSync(f,"utf8");const k=s.split(a).length-1;if(k<1){console.error("ANCHOR "+k);process.exit(3);}fs.writeFileSync(f,s.split(a).join(b));console.log("anchors="+k)' "$d/$file" "$from" "$to" || return;
 (cd /home/claude/pr97m && node scripts/check-status-contract.cjs $d > $OUT/$n.log 2>&1; echo "exit=$?" >> $OUT/$n.log)
 echo "== $n $(tail -1 $OUT/$n.log)"; grep -E '^  FAIL' $OUT/$n.log | cut -c1-210 | head -6; }
mk A-rule-prefix-on-status-lanes game.js '<div class="lt">${L?locText(L)' '<div class="lt">${L?(status?"·":"")+locText(L)'
mk C-lane-class-on-status-lanes game.js '<div class="lane${can?'"' can'"':'"''"'}' '<div class="lane${can?'"' can'"':'"''"'}${status?'"' has-st'"':'"''"'}'
mk D-foe-score-plus1-on-status-lanes game.js '<div class="sc${wp==='"'e'"'?'"' win'"':'"''"'}">${laneTotal(l,'"'e'"')}' '<div class="sc${wp==='"'e'"'?'"' win'"':'"''"'}">${laneTotal(l,'"'e'"')+(status?1:0)}'
mk E-markup-only-without-en game.js '${status?`<span class="st-mark' '${status&&!LOCALES.en?`<span class="st-mark'
mk F-rule-change-turn2 game.js '<div class="lt">${L?locText(L)' '<div class="lt">${L?(G.turn===2?" ":"")+locText(L)'
mk G-mark-glyph-space game.js "\${blocked?'⛔▾':foeBlocked?'⛔▴':'⏸'}</span>" "\${blocked?'⛔▾':foeBlocked?'⛔▴':'⏸'} </span>"
mk H-name-title-attr game.js 'aria-label="${locName(L)}. ${status}">' 'aria-label="${locName(L)}. ${status}" title="${status}">'
mk I-status-only-turn-gt3 game.js '${status?`<span class="st-mark' '${status&&G.turn>3?`<span class="st-mark'
