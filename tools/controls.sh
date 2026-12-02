#!/bin/bash
# Secondary Inspector, PR #90: own positive and negative controls of scripts/check-ui-matrix-browser.cjs.
# UI mutants are copies of the exact HEAD tree (--root); tool mutants are copies of the whole checkout. PR unchanged.
set -u
HEAD_TREE=/home/claude/trees/4180750; PR=/home/claude/pr90; OUT=/home/claude/insp90/ctl; rm -rf $OUT; mkdir -p $OUT
NOPROXY="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"
MAT="$PR/scripts/check-ui-matrix-browser.cjs"
mkui(){ local d=$OUT/$1; cp -a $HEAD_TREE $d; echo $d; }
rep(){ python3 -c "
import sys;p,a,b=sys.argv[1],sys.argv[2],sys.argv[3];t=open(p,encoding='utf8').read()
assert t.count(a)==1,('anchor',p,t.count(a));open(p,'w',encoding='utf8').write(t.replace(a,b))" "$@"; }
sumline(){ grep -E "^PASS [0-9]+; HISTORICAL" $1 | head -1 | cut -c1-110; }
run(){ local name=$1 expect=$2; shift 2; local t0=$(date +%s%N); $NOPROXY "$@" > $OUT/$name.log 2>&1; local rc=$?; local ms=$(( ($(date +%s%N)-t0)/1000000 ));
 local last=$(grep -E "COMPLETE|^FAIL|NOT RUN:" $OUT/$name.log | tail -1 | cut -c1-120)
 echo "| $name | $expect | exit $rc, ${ms} ms | $(sumline $OUT/$name.log) | $last |" | tee -a $OUT/summary.md; }
printf '| Control | Expected | Exit | Counts | Last line |\n|---|---|---|---|---|\n' > $OUT/summary.md
# --- positive ---
run P0-head "COMPLETE, same verdicts as UI_HIST" node $MAT --root=$HEAD_TREE --no-oracle
d=$(mkui P1-library-header-fixed); printf '\n@media(max-height:520px){#ov{align-items:flex-start!important}}\n' >> $d/styles.css
run P1-library-header-fixed "M-LIBHEAD PASS in landscape (improvement measured)" node $MAT --root=$d --no-oracle
d=$(mkui P2-hit-44); printf '\n#end,#menuBtn{min-width:44px!important;min-height:44px!important}\n' >> $d/styles.css
run P2-hit-44 "fewer M-HIT defects (end/menu fixed)" node $MAT --root=$d --no-oracle
# --- new regression / worsened defect on a modified UI ---
d=$(mkui N1-new-overflow); printf '\nbody{min-width:520px!important}\n' >> $d/styles.css
run N1-new-overflow "new defect: must not be classified as historical" node $MAT --root=$d --no-oracle
d=$(mkui N2-worse-text); printf '\n#hand .hc .nm,#hand .hc *{font-size:6px!important}\n' >> $d/styles.css
run N2-worse-text "worsened existing defect: must be visible" node $MAT --root=$d --no-oracle
# --- incomplete runs ---
d=$(mkui N3-one-viewport-throws); rep $d/game.js "function startMatch(" "function startMatch(){if(innerWidth===320)throw Error('inspector: startMatch at 320');return startMatch_.apply(this,arguments);}function startMatch_("
run N3-one-viewport-throws "FAIL exit 1 (incomplete), not COMPLETE" node $MAT --root=$d --no-oracle
d=$(mkui N4-library-throws); rep $d/game.js "function library(" "function library(){throw Error('inspector: library');}function library_("
run N4-library-throws "FAIL exit 1" node $MAT --root=$d --no-oracle
d=$(mkui N5-no-en-locale); rm -f $d/locales/en.js
run N5-no-en-locale "FAIL exit 1 (EN not reached)" node $MAT --root=$d --no-oracle
# --- tool integrity and browser failures ---
t=$OUT/N6-oracle-modified; mkdir -p $t; (cd $PR && git archive HEAD | tar -x -C $t); printf '\n' >> $t/tools/ui-2.0/label-pixel-oracle.cjs
run N6-oracle-modified "FAIL exit 1 before any browser" node $t/scripts/check-ui-matrix-browser.cjs --root=$HEAD_TREE
run N7-no-chrome "NOT RUN exit 2" env CHROME_BIN=/nonexistent/chrome node $MAT --root=$HEAD_TREE --no-oracle
w=$OUT/chromium-wrapper; printf '#!/bin/sh\nexec /usr/lib/chromium/chromium "$@"\n' > $w; chmod +x $w
run N8-broken-wrapper "NOT RUN exit 2, bounded" env CHROME_BIN=$w node $MAT --root=$HEAD_TREE --no-oracle
s=$OUT/chrome-silent; printf '#!/bin/sh\nexec sleep 600\n' > $s; chmod +x $s
run N9-silent-browser "NOT RUN exit 2 within ~15 s" env CHROME_BIN=$s node $MAT --root=$HEAD_TREE --no-oracle
run N10-bound-exceeded "not COMPLETE, not exit 0" node $MAT --root=$HEAD_TREE --no-oracle --bound=6000
d=$(mkui N11-caption-rule-always-visible); rep $d/scripts/check-medallion-upgrade-browser.cjs "const LABEL_VISIBLE=\`" "const LABEL_VISIBLE=\`function labelVisible(){return {visible:true,why:'inspector'};}function __orig"
run N11-caption-rule-always-visible "oracle mismatch set DIFFERENT, reported" node $MAT --root=$d
run N12-strict-head "FAIL exit 1 (--strict, historical defects)" node $MAT --root=$HEAD_TREE --no-oracle --strict
pgrep -f "$OUT/chrome-silent|sleep 600" >/dev/null && echo "LEFTOVER processes: $(pgrep -fa 'sleep 600' | head -3)" || echo "no leftover processes"
