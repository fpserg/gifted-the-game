#!/bin/bash
# Secondary Inspector, PR #90 re-inspection: own controls beyond the Builder's --controls / --launch-controls.
# UI mutants = copies of the exact HEAD tree (CSS appended or index.html edited); the PR is not changed.
set -u
TREE=/home/claude/trees/6f6f6d8; TOOL=/home/claude/pr90b/scripts/check-ui-matrix-browser.cjs; OUT=/home/claude/insp90b/own; rm -rf $OUT; mkdir -p $OUT
NP="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"
counts(){ node -e "try{const j=require('$1/ui-matrix.json');const c=Object.entries(j.counts).filter(([,v])=>v).map(([k,v])=>k+' '+v).join(', ');const b=Object.entries(j.byCheck).map(([id,o])=>id+':'+Object.entries(o).filter(([s,v])=>v&&s!=='PASS').map(([s,v])=>s+' '+v).join('/')).filter(x=>!x.endsWith(':')).join('; ');console.log(c+(j.incomplete?', INCOMPLETE '+j.incomplete:'')+' | '+b)}catch(e){console.log('no report')}"; }
printf '| Control | Kind | Expected | Exit | Counts / by check |\n|---|---|---|---|---|\n' > $OUT/summary.md
ui(){ local name=$1 kind=$2 expect=$3 css=$4; local d=$OUT/$name; cp -a $TREE $d; [ -n "$css" ] && printf '\n/* inspector control %s */\n%s\n' "$name" "$css" >> $d/styles.css; }
go(){ local name=$1 kind=$2 expect=$3; local d=$OUT/$name; $NP node $TOOL --root=$d --out=$d.out --no-oracle > $d.log 2>&1; local rc=$?; echo "| $name | $kind | $expect | $rc | $(counts $d.out) |" | tee -a $OUT/summary.md; rm -rf $d; }
run(){ ui "$@"; go "$1" "$2" "$3"; }
# positive (must stay exit 0, no NEW/WORSE)
#run Q1-transparent-overlay-pointer-events-none positive "exit 0" '#bottom::after{content:"";position:fixed;inset:0;z-index:2147483647;pointer-events:none}'
#d=$OUT/Q2-main-tree; cp -a /home/claude/trees/1a5e883 $d; go Q2-main-tree positive "exit 0, identical 98/98"
# negative
#run O1-end-button-removed negative "WORSE/NEW (control gone)" '#end{display:none!important}'
#run O2-menu-button-invisible negative "WORSE/NEW (control gone)" '#menuBtn{visibility:hidden!important}'
#run O3-opaque-layer-pointer-events-none negative "detected (controls visually covered)" '#bottom::after{content:"";position:fixed;inset:0;background:#000;z-index:2147483647;pointer-events:none}'
#run O4-mixed-text-names-up-menu-down negative "M-TEXT WORSE (min lower)" '#hand .hc .nm{font-size:11px!important}#menuBtn{font-size:8px!important}'
#run O5-mixed-hit-menu-up-end-down negative "M-HIT WORSE (end smaller)" '#menuBtn{min-width:44px!important;min-height:44px!important}#end{max-height:24px!important;min-height:0!important;padding:0 4px!important;font-size:10px!important}'
#run O6-info-pushed-far-below negative "detected" '#info{position:relative!important;top:2000px!important}'
#run O7-info-clipped-by-app negative "detected (hint text lost)" '#app{overflow:hidden!important}#info{position:relative!important;top:2000px!important}'
#run O8-lanes-in-scrollable-board negative "M-HIT WORSE (lanes off-screen)" '#board{overflow-x:auto!important;flex-wrap:nowrap!important}#board .lane{min-width:300px!important;flex:0 0 300px!important}'
run O9-text-ellipsis-clipped negative "detected (text cut)" '#info{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}'
run O10-end-translated-off-screen negative "M-HIT WORSE" '#end{transform:translateX(400px)!important}'
#run O11-library-close-hidden negative "M-LIBHEAD NEW" '#libx{visibility:hidden!important}'
#ui O12-viewport-meta-1000 negative "M-OVERFLOW NEW" ''; python3 -c "
import re,sys;p='$OUT/O12-viewport-meta-1000/index.html';t=open(p).read();n=re.subn(r'<meta name=\"viewport\" content=\"[^\"]*\"','<meta name=\"viewport\" content=\"width=1000\"',t);assert n[1]==1,n[1];open(p,'w').write(n[0])"; go O12-viewport-meta-1000 negative "M-OVERFLOW NEW"
