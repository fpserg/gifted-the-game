#!/bin/bash
E="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"; O=/home/claude/logs95v6/hitH1; mkdir -p $O
for lg in ru en; do for cfg in "667 375 0,47,21,47" "667 375 0,59,21,59" "667 375 0,0,0,0" "568 320 0,0,0,0" "568 320 0,47,21,47" "717 375 0,47,21,47" "812 375 0,44,21,44" "780 360 0,50,21,50" "640 360 0,0,0,0" "740 360 0,0,0,0"; do set -- $cfg
 t=$lg-$1x$2-${3//,/_}; $E timeout 900 node /home/claude/insp95/tools/probe95.cjs --root=/home/claude/trees/803d941 --out=$O --tag=$t --w=$1 --h=$2 --lang=$lg --sa=$3 --script=/home/claude/insp95v5/tools/hitbestH1.js >/dev/null 2>&1
 node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));const r=j.setup||j;const w=r.bad.map(b=>`${b.set}/${b.d}/r${b.rev}:${b.worst.s}px@st${b.worst.st}(max${b.max}) L${b.worst.lane}`);console.log(process.argv[2],r.n,"states; <44:",r.bad.length,w.join(" "))' $O/$t.json $t 2>&1 | head -2; done; done
