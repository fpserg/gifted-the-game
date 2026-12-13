#!/bin/bash
while pgrep -f "./node.sh" >/dev/null || pgrep -f "./full.sh" >/dev/null; do sleep 30; done
L=/home/claude/logs95v6/hist; mkdir -p $L; S=$L/summary.txt; E="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"
step(){ local n=$1; shift; local s=$(date +%s); ( cd $DIR && $E "$@" ) > $L/$n.log 2>&1; local x=$?; echo "$n exit=$x $(( $(date +%s)-s ))s :: $(grep -v '^\s*$' $L/$n.log | tail -1 | cut -c1-200)" >> $S; }
DIR=/home/claude/wt81e3413
step hist-behaviour-gate-integrity node scripts/check-behaviour-gate-integrity.cjs
step hist-behaviour-controls node scripts/check-behaviour-controls.cjs
step hist-behaviour-reproducibility node scripts/check-behaviour-reproducibility.cjs
DIR=/home/claude/pr95f
step p1-controls-uihist node scripts/check-ui-matrix-browser.cjs --controls --root=/home/claude/wt81e3413
echo ALLDONE >> $S
