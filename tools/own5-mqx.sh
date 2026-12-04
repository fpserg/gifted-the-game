#!/bin/bash
# Secondary Inspector, PR #93 (UI-P1): own controls of the P1 matrix beyond the Builder's --controls / --launch-controls.
# UI mutants = copies of the exact HEAD tree fb9141c (CSS appended or game.js edited); the PR is not changed.
# Usage: own.sh [name-filter-regex]
set -u
TREE=/home/claude/trees/d5fcf09; PR=/home/claude/pr93e; TOOL=$PR/scripts/check-ui-matrix-browser.cjs
OUT=/home/claude/insp93/own5mqx; mkdir -p $OUT; FILTER=${1:-.}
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
# ---- pixel method: own additional controls (re-inspection 3) ----
run X1-mask-transparent negative "gone #end (style undecided, pixels identical)" '#end{-webkit-mask-image:linear-gradient(transparent,transparent)!important;mask-image:linear-gradient(transparent,transparent)!important}'
run X2-mask-opaque positive "exit 0 identical" '#end{-webkit-mask-image:linear-gradient(#000,#000)!important;mask-image:linear-gradient(#000,#000)!important}'
run X3-hand-cards-all-descendants-invisible negative "hand cards gone" '#hand .hc,#hand .hc *,#hand .hc::before,#hand .hc::after,#hand .hc *::before,#hand .hc *::after{color:transparent!important;background:transparent!important;background-image:none!important;border-color:transparent!important;box-shadow:none!important;text-shadow:none!important;outline:none!important}#hand .hc img,#hand .hc svg,#hand .hc canvas{opacity:0!important}'
run X4-opaque-raster-overlay-pe-none negative "M-REQUIRED NEW/WORSE (raster layer)" 'body::after{content:"";position:fixed;inset:0;z-index:2147483647;pointer-events:none;background-image:url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFUlEQVR4XmMU0bBhgAEmOIuBAQ8HABhMAIBK1VnyAAAAAElFTkSuQmCC);background-size:cover}'
run X5-end-opacity-.3 positive "exit 0 identical (renders)" '#end{opacity:.3!important}'
run X6-end-opacity-.06 observation "threshold: near-invisible passes?" '#end{opacity:.06!important}'
run X7-css-anim-behind-clipped-end negative "gone #end (CSS animation paused)" '@keyframes insp{0%{background-color:#f00}100%{background-color:#00f}}#bottom{animation:insp .05s infinite alternate!important}#end{clip-path:inset(50%)!important}'
run X8-animated-gif-behind-clipped-end negative "gone #end? (animated raster not paused)" '#bottom{background-image:url(data:image/gif;base64,R0lGODlhCAAIAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAAgAAACwAAAAACAAIAAAIDwABCBxIsKDBgwgTKkwYEAAh+QQBAgABACwAAAAACAAIAIEAAP8AAAAAAAAAAAAIDwABCBxIsKDBgwgTKkwYEAA7)!important;background-size:8px 8px!important}#end{clip-path:inset(50%)!important}'
rungame X9-inline-visibility-restore positive "exit 0 identical (inline visibility:visible!important restored)" "function render(" "function render(){const r=render_.apply(this,arguments);const e=document.getElementById('end');if(e){e.style.setProperty('visibility','visible','important');e.style.setProperty('outline-offset','0px');}return r;}function render_("
rungame X10-js-anim-behind-clipped-end negative "gone #end? (JS animation is not paused)" "function render(" "setInterval(()=>{const b=document.getElementById('bottom');if(b)b.style.backgroundColor='hsl('+(Math.floor(performance.now())%360)+',80%,50%)';const e=document.getElementById('end');if(e)e.style.setProperty('clip-path','inset(50%)','important');},3);function render("
echo "done $(date)" >> $OUT/summary.md
