#!/bin/bash
L=/home/claude/logs97
cd /home/claude/wt81e3413 && { s=$(date +%s); node scripts/behaviour-baseline.cjs --check > $L/b0v1-hist.log 2>&1; echo "exit=$? seconds=$(( $(date +%s)-s ))" >> $L/b0v1-hist.log; }
cd /home/claude/pr97 && { s=$(date +%s); node scripts/behaviour-semantic.cjs --check=docs/ui-2.0/semantic-baseline.json > $L/b0s-full.log 2>&1; echo "exit=$? seconds=$(( $(date +%s)-s ))" >> $L/b0s-full.log; }
echo done > $L/long1.done
