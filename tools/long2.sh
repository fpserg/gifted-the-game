#!/bin/bash
L=/home/claude/logs97
while [ ! -f $L/long1.done ]; do sleep 20; done
cd /home/claude/wt81e3413 && { s=$(date +%s); node scripts/behaviour-baseline.cjs --check=docs/refactor-baseline/behaviour-baseline.json > $L/b0v1-hist.log 2>&1; echo "exit=$? seconds=$(( $(date +%s)-s ))" >> $L/b0v1-hist.log; }
echo done > $L/long2.done
