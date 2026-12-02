#!/bin/bash
# Secondary Inspector, PR #93 (UI-P1): own controls of the P1 matrix beyond the Builder's --controls / --launch-controls.
# UI mutants = copies of the exact HEAD tree fb9141c (CSS appended or game.js edited); the PR is not changed.
# Usage: own.sh [name-filter-regex]
set -u
TREE=/home/claude/trees/fb9141c; PR=/home/claude/pr93; TOOL=$PR/scripts/check-ui-matrix-browser.cjs
OUT=/home/claude/insp93/own; mkdir -p $OUT; FILTER=${1:-.}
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
# ---- positives ----
run Q1-faint-layer-opacity-0.03 positive "exit 0, nothing covered" 'body::after{content:"";position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:#000;opacity:.03}'
run Q2-body-before-under-content positive "exit 0 (decoration below content)" 'body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:#123}'
# ---- MINOR-A: required elements gone ----
run O1-helpBtn-removed negative "M-REQUIRED WORSE/NEW" '#helpBtn{display:none!important}'
run O2-turn-opacity-0 negative "M-REQUIRED WORSE/NEW" '#turn{opacity:0!important}'
run O3-libBtn-translated-off-screen negative "M-REQUIRED WORSE/NEW" '#libBtn{transform:translateY(-500px)!important}'
run O4-last-hand-card-removed negative "WORSE (hand card gone)" '#hand .hc:last-child{display:none!important}'
run O5-firstBattle-removed negative "M-REQUIRED splash WORSE/NEW" '#firstBattle{display:none!important}'
run O6-end-filter-opacity-0 negative "detected? (visually gone)" '#end{filter:opacity(0)!important}'
run O7-end-clip-path-hidden negative "detected? (visually gone)" '#end{clip-path:inset(50%)!important}'
run O8-end-transparent-everything negative "detected? (visually gone)" '#end{color:transparent!important;background:transparent!important;border-color:transparent!important;box-shadow:none!important}'
run O9-end-scale-0 negative "WORSE (zero box)" '#end{transform:scale(0)!important}'
# ---- replacements ----
runrepl R1-end-hidden-no-entry negative "WORSE (no replacement entry)" '#end{display:none!important}' '{"kind":"gifted-ui-replacements","replacements":[]}'
runrepl R2-end-to-missing-target negative "WORSE (replacement target absent)" '#end{display:none!important}' '{"kind":"gifted-ui-replacements","replacements":[{"from":"#end","to":"#endNew","issue53Item":"UI-03","status":"DESIGN APPROVED","decision":"'$DEC'","pr":"#999"}]}'
runrepl R3-status-proposed negative "FAIL (status not approved)" '#end{display:none!important}' '{"kind":"gifted-ui-replacements","replacements":[{"from":"#end","to":"#menuBtn","issue53Item":"UI-03","status":"PROPOSED","decision":"'$DEC'","pr":"#999"}]}'
runrepl R4-foreign-repo-link negative "FAIL (decision outside repo)" '#end{display:none!important}' '{"kind":"gifted-ui-replacements","replacements":[{"from":"#end","to":"#menuBtn","issue53Item":"UI-03","status":"DESIGN APPROVED","decision":"https://github.com/evil/gifted-the-game/issues/53#issuecomment-1","pr":"#999"}]}'
runrepl R5-item-UI-09 negative "FAIL (no #53 item)" '#end{display:none!important}' '{"kind":"gifted-ui-replacements","replacements":[{"from":"#end","to":"#menuBtn","issue53Item":"UI-09","status":"DESIGN APPROVED","decision":"'$DEC'","pr":"#999"}]}'
runrepl R6-wellformed-unverified-link observation "format-only check: accepted?" '#end{display:none!important}' '{"kind":"gifted-ui-replacements","replacements":[{"from":"#end","to":"#menuBtn","issue53Item":"UI-03","status":"DESIGN APPROVED","decision":"https://github.com/fpserg/gifted-the-game/issues/1#issuecomment-1","pr":"#999"}]}'
runrepl R7-replacement-target-covered negative "WORSE (target covered → no replacement)" '#end{display:none!important}#menuBtn{position:relative}#menuBtn::after{content:"";position:absolute;inset:-4px;background:#000;z-index:9}' '{"kind":"gifted-ui-replacements","replacements":[{"from":"#end","to":"#menuBtn","issue53Item":"UI-03","status":"DESIGN APPROVED","decision":"'$DEC'","pr":"#999"}]}'
runrepl R7b-replacement-target-covered-by-layer negative "WORSE incl. #end gone (target covered → replacement not applied)" '#end{display:none!important}body::after{content:"";position:fixed;top:0;left:0;right:0;height:64px;z-index:2147483647;pointer-events:none;background:#000}' '{"kind":"gifted-ui-replacements","replacements":[{"from":"#end","to":"#menuBtn","issue53Item":"UI-03","status":"DESIGN APPROVED","decision":"'$DEC'","pr":"#999"}]}'
# ---- MINOR-B: covering layers ----
run B1-half-opaque-layer-pe-none negative "M-REQUIRED NEW/WORSE" 'body::after{content:"";position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:rgba(0,0,0,.5)}'
run B2-body-before-on-top negative "M-REQUIRED NEW/WORSE (ancestor pseudo)" 'body::before{content:"";position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:#123}'
run B3-image-layer-pe-none negative "M-REQUIRED NEW/WORSE (background-image)" 'html::after{content:"";position:fixed;inset:0;z-index:2147483647;pointer-events:none;background-image:linear-gradient(#000,#000)}'
run B4-small-patch-on-end-centre negative "M-REQUIRED match NEW/WORSE (#end)" '#bottom{position:relative}#bottom::after{content:"";position:absolute;right:0;top:0;width:45%;height:100%;z-index:99;pointer-events:none;background:#000}'
run B5-text-layer-over-match negative "M-REQUIRED NEW/WORSE (text, no background)" 'body::after{content:"XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX";font-size:80px;line-height:1;word-break:break-all;position:fixed;inset:0;z-index:2147483647;pointer-events:none;color:#000}'
# ---- M-CLIP ----
run K1-card-names-overflow-hidden negative "M-CLIP NEW/WORSE (box)" '#hand .hc .nm{white-space:nowrap!important;overflow:hidden!important;max-width:14px!important;display:block!important}'
run K2-line-clamp-end negative "M-CLIP NEW/WORSE" '#end{display:-webkit-box!important;-webkit-line-clamp:1!important;-webkit-box-orient:vertical!important;overflow:hidden!important;max-width:40px!important;white-space:normal!important}'
run K3-end-text-indent negative "detected? (text moved out of its box)" '#end{text-indent:-200px!important;overflow:hidden!important}'
run K4-end-clip-path-half negative "detected? (text half hidden)" '#end{clip-path:inset(0 50% 0 0)!important}'
run K5-turn-fixed-height negative "M-CLIP NEW/WORSE (vertical)" '#turn{height:4px!important;overflow:hidden!important;display:block!important}'
run K6-splash-title-clipped-by-ancestor negative "M-CLIP splash NEW/WORSE (ancestor)" '#splashPlay{max-width:30px!important;overflow:hidden!important;white-space:nowrap!important}'
# ---- NIT-2: hangs inside one page ----
rungame H1-library-hangs-667 negative "exit 1 INCOMPLETE, others measured, bounded" "function library(" "function library(){if(innerWidth===667){for(;;){}}return library_.apply(this,arguments);}function library_(" --page-timeout=20000
rungame H2-load-hangs-430 negative "exit 1 INCOMPLETE, others measured, bounded" "function startMatch(" "if(innerWidth===430){for(;;){}}function startMatch(" --page-timeout=20000
rungame H3-throw-in-library-en negative "exit 1 INCOMPLETE" "function library(" "function library(){if(LANG==='en'&&innerWidth===375)throw Error('inspector: library en 375');return library_.apply(this,arguments);}function library_("
echo "done $(date)" >> $OUT/summary.md
