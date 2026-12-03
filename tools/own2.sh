#!/bin/bash
# Secondary Inspector, PR #93 (UI-P1): own controls of the P1 matrix beyond the Builder's --controls / --launch-controls.
# UI mutants = copies of the exact HEAD tree fb9141c (CSS appended or game.js edited); the PR is not changed.
# Usage: own.sh [name-filter-regex]
set -u
TREE=/home/claude/trees/bcf2935; PR=/home/claude/pr93b; TOOL=$PR/scripts/check-ui-matrix-browser.cjs
OUT=/home/claude/insp93/own2; mkdir -p $OUT; FILTER=${1:-.}
NP="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"
counts(){ node -e "try{const j=require('$1/ui-matrix.json');const c=Object.entries(j.counts).filter(([,v])=>v).map(([k,v])=>k+' '+v).join(', ');
const b=Object.entries(j.byCheck).map(([id,o])=>id+':'+Object.entries(o).filter(([s,v])=>v&&s!=='PASS'&&s!=='HISTORICAL').map(([s,v])=>s+' '+v).join('/')).filter(x=>!/:$/.test(x)).join(' ');
const g=[...new Set(j.classified.filter(c=>c.gone).flatMap(c=>c.gone))].join(',');
console.log(c+(j.incomplete?', INCOMPLETE '+j.incomplete:'')+' | '+b+(g?' | gone: '+g:'')+(j.tool&&j.tool.length?' | tool: '+j.tool.join(' ; ').slice(0,200):''));}catch(e){console.log('no report')}"; }
mkui(){ local d=$OUT/$1; rm -rf $d; cp -a $TREE $d; [ -n "$2" ] && printf '\n/* inspector control %s */\n%s\n' "$1" "$2" >> $d/styles.css; echo $d; }
mktool(){ local t=$OUT/$1.tool; rm -rf $t; mkdir -p $t/scripts $t/docs/ui-2.0 $t/tools/ui-2.0; cp $TOOL $t/scripts/; cp $PR/docs/ui-2.0/ui-matrix-hist.json $PR/docs/ui-2.0/ui-matrix-hist-p1.json $t/docs/ui-2.0/;
  cp $PR/tools/ui-2.0/label-pixel-oracle.cjs $t/tools/ui-2.0/; printf '%s\n' "$2" > $t/docs/ui-2.0/ui-replacements.json; echo $t/scripts/check-ui-matrix-browser.cjs; }
go(){ # name kind expectation dir tool [extra args]
 local name=$1 kind=$2 expect=$3 d=$4 tool=$5; shift 5; local s=$(date +%s)
 $NP timeout 900 node $tool --root=$d --out=$d.out --no-oracle "$@" > $d.log 2>&1; local rc=$?
 echo "| $name | $kind | $expect | $rc | $(( $(date +%s)-s )) s | $(counts $d.out) |" | tee -a $OUT/summary.md; }
run(){ [[ "$1" =~ $FILTER ]] || return 0; local d=$(mkui "$1" "$4"); go "$1" "$2" "$3" $d $TOOL; rm -rf $d; }
runrepl(){ [[ "$1" =~ $FILTER ]] || return 0; local d=$(mkui "$1" "$4"); local t=$(mktool "$1" "$5"); go "$1" "$2" "$3" $d $t; rm -rf $d $OUT/$1.tool; }
rungame(){ [[ "$1" =~ $FILTER ]] || return 0; local d=$(mkui "$1" ""); python3 - "$d/game.js" "$4" "$5" <<'EOF' || { echo "anchor error $1"; return; }
import sys;p,a,b=sys.argv[1:4];t=open(p).read();assert t.count(a)==1,t.count(a);open(p,'w').write(t.replace(a,b))
EOF
 local n=$1 k=$2 e=$3; shift 5; go "$n" "$k" "$e" $d $TOOL "$@"; rm -rf $d; }
[ -f $OUT/summary.md ] || printf '| Control | Kind | Expected | Exit | Time | Counts / non-PASS by check |\n|---|---|---|---|---|---|\n' > $OUT/summary.md

DEC='https://github.com/fpserg/gifted-the-game/issues/53#issuecomment-7351466849'
T0='background:none!important;border-color:transparent!important;color:transparent!important;text-shadow:none!important;box-shadow:none!important'
# ---- MINOR-C positives (legitimate transparency) ----
run Q3-hand-cards-transparent-containers positive "exit 0 identical" '#hand .hc{background:transparent!important;border-color:transparent!important;box-shadow:none!important}'
run Q4-end-transparent-box-visible-text positive "exit 0 identical" '#end{background:transparent!important;border-color:transparent!important;box-shadow:none!important}'
run Q5-end-filter-.5-ancestor-.5 positive "exit 0 identical (0.25 renders)" '#end{filter:opacity(.5)!important}#bottom{opacity:.5!important}'
run Q6-menuBtn-transparent-box positive "exit 0 identical" '#menuBtn{background:transparent!important;border-color:transparent!important;box-shadow:none!important}'
run Q7-end-only-text-shadow-visible positive "exit 0 (text-shadow renders)" "#end{$T0}#end{text-shadow:0 0 2px #fff!important}"
# ---- MINOR-C negatives ----
run M1-O6-end-filter-opacity-0 negative "gone #end x14" '#end{filter:opacity(0)!important}'
run M2-O8-end-all-transparent negative "gone #end x14" "#end{$T0}"
run M3-ancestor-product-0.04 negative "gone #end x14 (0.2x0.2)" '#bottom{filter:opacity(.2)!important}#end{opacity:.2!important}'
run M4-filter-percent-chain negative "gone #end x14 (20%x20%)" '#end{filter:opacity(20%) opacity(20%)!important}'
run M5-transparent-plus-transparent-shadow negative "gone? (shadow of alpha 0)" "#end{$T0}#end{box-shadow:0 0 0 0 rgba(0,0,0,0)!important}"
run M6-transparent-gradient negative "gone? (gradient of transparent)" "#end{$T0}#end{background-image:linear-gradient(transparent,transparent)!important}"
run M7-oklch-alpha-0 negative "gone? (oklch / 0)" "#end{$T0}#end{background-color:oklch(.7 .1 80 / 0)!important;color:oklch(.7 .1 80 / 0)!important}"
run M8-transparent-text-shadow negative "gone? (text-shadow alpha 0)" "#end{$T0}#end{text-shadow:0 0 0 transparent!important}"
run M9-font-size-0-no-box negative "gone #end x14" '#end{font-size:0!important;background:none!important;border:none!important;box-shadow:none!important}'
run M10-transparent-pseudo-text negative "gone #end x14" "#end{$T0}#end::before{content:\"END\";color:transparent}"
run M11-turn-scale-0.02 negative "detected? (tiny but rendered)" '#turn{transform:scale(.02)!important}'
run M12-turn-color-equals-background negative "residual: contrast not in scope" '#turn{color:transparent!important;text-shadow:none!important}'
echo "done $(date)" >> $OUT/summary.md
