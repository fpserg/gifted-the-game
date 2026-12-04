#!/bin/bash
# Secondary Inspector chain for PR #93 @ d5fcf09 — sequential to avoid CPU contention
NP="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"; L=/home/claude/logs93e; PR=/home/claude/pr93e
st(){ echo "$(date '+%H:%M:%S') $*" >> $L/chain.txt; }
st start
cd /home/claude/insp93/tol && rm -f $L/tol.txt && s=$(date +%s) && TOLLOG=$L/tol.txt $NP node scripts/check-ui-matrix-browser.cjs --root=/home/claude/trees/d5fcf09 --out=$L/tol-out --no-oracle > $L/tol.log 2>&1; st "tol exit=$? $(( $(date +%s)-s ))s"
cd $PR && rm -f $L/hist-p1-mine.json && s=$(date +%s) && $NP node scripts/check-ui-matrix-browser.cjs --record=$L/hist-p1-mine.json --root=/home/claude/trees/81e3413 > $L/rec.log 2>&1; st "record exit=$? $(( $(date +%s)-s ))s $(sha256sum $L/hist-p1-mine.json | cut -c1-16)"
s=$(date +%s); $NP node scripts/check-ui-matrix-browser.cjs --out=$L/m-head > $L/m-head.log 2>&1; st "matrix exit=$? $(( $(date +%s)-s ))s"
s=$(date +%s); rm -rf /home/claude/insp93/own5mqx; bash /home/claude/insp93/own5-mqx.sh > $L/mqx.log 2>&1; st "mqx done $(( $(date +%s)-s ))s"
# concurrency: two matrices + launch-controls at once
s=$(date +%s); O=$L/iso; rm -rf $O; mkdir -p $O
( $NP node scripts/check-ui-matrix-browser.cjs --out=$O/a --no-oracle > $O/a.log 2>&1; echo "A EXIT=$? $(( $(date +%s)-s ))s" >> $O/res ) &
( $NP node scripts/check-ui-matrix-browser.cjs --out=$O/b > $O/b.log 2>&1; echo "B EXIT=$? $(( $(date +%s)-s ))s" >> $O/res ) &
( $NP node scripts/check-ui-matrix-browser.cjs --launch-controls > $O/lc.log 2>&1; echo "LC EXIT=$? $(( $(date +%s)-s ))s" >> $O/res ) &
wait; sleep 3; echo "leftover: $(pgrep -fc 'ui-matrix-chrome-|ui-matrix-run-|ui-matrix-launch-')" >> $O/res; st "iso done $(( $(date +%s)-s ))s"
s=$(date +%s); $NP node scripts/check-ui-matrix-browser.cjs --controls > $L/controls.log 2>&1; st "controls exit=$? $(( $(date +%s)-s ))s"
st done
