#!/bin/bash
F=/home/claude/trees/bb04ba6; OUT=/home/claude/logs97/fixmut; d=/tmp/fm-E2; rm -rf $d; cp -r $F $d
node -e 'const fs=require("fs");const f=process.argv[1];let s=fs.readFileSync(f,"utf8");
const P=[["${status?`<span class=\"st-mark","${status&&!LOCALES.en?`<span class=\"st-mark"],["<div class=\"lt\">${L?locText(L)","<div class=\"lt\">${L?locText(L)+(status&&LOCALES.en?\"<br>\"+status:\"\")"]];
for(const [a,b] of P){if(s.split(a).length!==2)throw "anchor";s=s.replace(a,()=>b);}fs.writeFileSync(f,s);' $d/game.js
cd /home/claude/pr97m && node scripts/check-status-contract.cjs $d > $OUT/E2-historical-in-en-config.log 2>&1; echo "exit=$?" >> $OUT/E2-historical-in-en-config.log
grep -E '^  FAIL|exit=' $OUT/E2-historical-in-en-config.log | cut -c1-300 | head -12; grep -E 'RU layer 2|B0 dual' $OUT/E2-historical-in-en-config.log | cut -c1-160
