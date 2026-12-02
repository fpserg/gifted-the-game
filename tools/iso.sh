#!/bin/bash
# Inspector: parallel isolation (NIT-1) and freezes (NIT-2), all at the same time.
PR=/home/claude/pr93; T=$PR/scripts/check-ui-matrix-browser.cjs; O=/home/claude/logs93/iso; rm -rf $O; mkdir -p $O
NP="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"
s=$(date +%s)
( $NP node $T --out=$O/a --no-oracle > $O/a.log 2>&1; echo "A EXIT=$? $(( $(date +%s)-s ))s" >> $O/res ) &
( $NP node $T --out=$O/b > $O/b.log 2>&1; echo "B EXIT=$? $(( $(date +%s)-s ))s" >> $O/res ) &
( cd $PR && $NP node $T --launch-controls > $O/lc.log 2>&1; echo "LC EXIT=$? $(( $(date +%s)-s ))s" >> $O/res ) &
( $NP CHROME_BIN=/home/claude/insp93/wrap/freeze-browser.sh node $T --out=$O/fb --no-oracle > $O/fb.log 2>&1; echo "FB EXIT=$? $(( $(date +%s)-s ))s" >> $O/res ) &
( $NP CHROME_BIN=/home/claude/insp93/wrap/freeze-renderers.sh node $T --out=$O/fr --no-oracle --page-timeout=20000 > $O/fr.log 2>&1; echo "FR EXIT=$? $(( $(date +%s)-s ))s" >> $O/res ) &
wait; sleep 3
echo "leftover chrome: $(pgrep -fc 'ui-matrix-chrome-|ui-matrix-run-|ui-matrix-launch-')" >> $O/res
pgrep -af 'ui-matrix-chrome-|ui-matrix-run-|ui-matrix-launch-' | cut -c1-200 >> $O/res
echo done >> $O/res
