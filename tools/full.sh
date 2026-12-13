#!/bin/bash
# SI full cycle driver for PR95 @ 803d941 — strictly sequential, one log + exit per step.
L=/home/claude/logs95v6/full; mkdir -p $L; S=$L/summary.txt
E="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"
H=/home/claude/pr95f; T=/home/claude/trees
step(){ local n=$1; shift; [ -f $L/$n.done ] && return; local s=$(date +%s); ( cd ${DIR:-$H} && $E "$@" ) > $L/$n.log 2>&1; local x=$?; echo "$n exit=$x $(( $(date +%s)-s ))s :: $(grep -v '^\s*$' $L/$n.log | tail -1 | cut -c1-200)" >> $S; touch $L/$n.done; }
# --- PWA (own probe first, then PR tool)
for r in 72b6d06 47d8b92 217f764 56bfcce f70cc4b 450abba 72f3afb; do step pwa-own-$r node /home/claude/insp95v5/pwa/stale.cjs $T/$r $T/803d941 $L/pwa-own-$r.json; done
step pwa-own-hist-72b6d06-to-47d8b92 node /home/claude/insp95v5/pwa/stale.cjs $T/72b6d06 $T/47d8b92 $L/pwa-own-hist.json
DIR=/home/claude/pr95e step pwa-pr-hist-72b6d06-to-47d8b92 node scripts/check-ui-a-visual.cjs --pwa --pwa-old=72b6d06461372e2bb9e353d5abb551fb082ed719
step visual-pwa node scripts/check-ui-a-visual.cjs --pwa
for r in 56bfcce 217f764 72b6d06 47d8b921 f70cc4b 450abba; do step visual-pwa-old-$r node scripts/check-ui-a-visual.cjs --pwa --pwa-old=$(git -C $H rev-parse $r); done
step visual-font node scripts/check-ui-a-visual.cjs --font
step pwa-nav-cache node scripts/check-pwa-navigation-cache.cjs
# --- visual
step visual-full node scripts/check-ui-a-visual.cjs
step visual-controls node scripts/check-ui-a-visual.cjs --controls
step visual-tutorial node scripts/check-ui-a-visual.cjs --tutorial
# --- A-FIT
step afit-full node scripts/check-ui-a-fit.cjs
step afit-sizes-ru node scripts/check-ui-a-fit.cjs --sizes --lang=ru
step afit-sizes-en node scripts/check-ui-a-fit.cjs --sizes --lang=en
step afit-controls node scripts/check-ui-a-fit.cjs --controls
# --- P1
step p1-matrix node scripts/check-ui-matrix-browser.cjs --out=$L/p1-out
step p1-controls node scripts/check-ui-matrix-browser.cjs --controls
step p1-launch-controls node scripts/check-ui-matrix-browser.cjs --launch-controls
echo ALLDONE >> $S
