#!/bin/bash
# Secondary Inspector, PR #90 re-inspection: own controls beyond the Builder's --controls / --launch-controls.
# UI mutants = copies of the exact HEAD tree (CSS appended or index.html edited); the PR is not changed.
set -u
TREE=/home/claude/trees/6f6f6d8; TOOL=/home/claude/pr90b/scripts/check-ui-matrix-browser.cjs; OUT=/home/claude/insp90b/own2; rm -rf $OUT; mkdir -p $OUT
NP="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"
counts(){ node -e "try{const j=require('$1/ui-matrix.json');const c=Object.entries(j.counts).filter(([,v])=>v).map(([k,v])=>k+' '+v).join(', ');const b=Object.entries(j.byCheck).map(([id,o])=>id+':'+Object.entries(o).filter(([s,v])=>v&&s!=='PASS').map(([s,v])=>s+' '+v).join('/')).filter(x=>!x.endsWith(':')).join('; ');console.log(c+(j.incomplete?', INCOMPLETE '+j.incomplete:'')+' | '+b)}catch(e){console.log('no report')}"; }
printf '| Control | Kind | Expected | Exit | Counts / by check |\n|---|---|---|---|---|\n' > $OUT/summary.md
ui(){ local name=$1 kind=$2 expect=$3 css=$4; local d=$OUT/$name; cp -a $TREE $d; [ -n "$css" ] && printf '\n/* inspector control %s */\n%s\n' "$name" "$css" >> $d/styles.css; }
go(){ local name=$1 kind=$2 expect=$3; local d=$OUT/$name; $NP node $TOOL --root=$d --out=$d.out --no-oracle > $d.log 2>&1; local rc=$?; echo "| $name | $kind | $expect | $rc | $(counts $d.out) |" | tee -a $OUT/summary.md; rm -rf $d; }
run(){ ui "$@"; go "$1" "$2" "$3"; }
# positive (must stay exit 0, no NEW/WORSE)
run O9-text-ellipsis-clipped negative "detected (text cut)" '#info{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}'
run O10-end-translated-off-screen negative "M-HIT WORSE" '#end{transform:translateX(400px)!important}'
