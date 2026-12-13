#!/bin/bash
while pgrep -f "insp95v6/node.sh|./node.sh" >/dev/null || pgrep -f "./full.sh" >/dev/null; do sleep 30; done
L=/home/claude/logs95v6/full; S=$L/summary.txt; cd /home/claude/pr95f; s=$(date +%s)
env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy node scripts/check-ui-matrix-browser.cjs --controls --root=/home/claude/wt81e3413 > $L/p1-controls-uihist.log 2>&1; x=$?
echo "p1-controls-uihist exit=$x $(( $(date +%s)-s ))s :: $(grep -v '^\s*$' $L/p1-controls-uihist.log | tail -1 | cut -c1-200)" >> $S
