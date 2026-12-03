#!/bin/bash
# Secondary Inspector, PR #93 (UI-P1): own controls of the P1 matrix beyond the Builder's --controls / --launch-controls.
# UI mutants = copies of the exact HEAD tree fb9141c (CSS appended or game.js edited); the PR is not changed.
# Usage: own.sh [name-filter-regex]
set -u
TREE=/home/claude/trees/239b0fa; PR=/home/claude/pr93d; TOOL=$PR/scripts/check-ui-matrix-browser.cjs
OUT=/home/claude/insp93/own4; mkdir -p $OUT; FILTER=${1:-.}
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
