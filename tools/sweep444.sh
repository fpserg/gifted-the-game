#!/bin/bash
E="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"; O=/home/claude/logs95v5/hit444; mkdir -p $O
for lg in ru en; do for cfg in "667 375 0,47,21,47" "667 375 0,0,0,0" "667 375 0,44,21,44" "812 375 0,44,21,44" "812 375 0,50,21,50" "780 360 0,50,21,50" "740 360 0,47,21,47" "640 360 0,0,0,0" "568 320 0,0,0,0" "568 320 0,47,21,47"; do set -- $cfg
 t=$lg-$1x$2-${3//,/_}; $E timeout 900 node /home/claude/insp95/tools/probe95.cjs --root=${ROOT:-/home/claude/trees/47d8b92} --out=$O${SUF} --tag=$t --w=$1 --h=$2 --lang=$lg --sa=$3 --script=/home/claude/insp95v5/tools/hitbest444.js >/dev/null 2>&1
 node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));const r=j.setup||j;const w=r.bad.map(b=>`${b.set}/${b.d}/r${b.rev}:${b.worst.s}px@st${b.worst.st}(max${b.max}) L${b.worst.lane}`);console.log(process.argv[2],r.n,"states; <44:",r.bad.length,w.join(" "))' $O${SUF}/$t.json $t 2>&1 | head -2; done; done
