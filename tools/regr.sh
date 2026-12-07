#!/bin/bash
L=/home/claude/logs97/regr; mkdir -p $L; cd /home/claude/pr97m
while [ ! -f /home/claude/logs97/long2.done ]; do sleep 15; done
r(){ local n=$1; shift; s=$(date +%s); "$@" > $L/$n.log 2>&1; echo "$n exit=$? $(( $(date +%s)-s ))s :: $(tail -1 $L/$n.log | cut -c1-170)" >> $L/summary.txt; }
: > $L/summary.txt
r syntax bash -c 'node --check game.js && node --check tutorial.js && node --check service-worker.js && for f in scripts/*.cjs; do node --check $f || exit 1; done && echo syntax-ok'
r menu-assets node scripts/check-menu-assets-smoke.cjs
r first-battle node scripts/check-first-battle.cjs
r check-ui node scripts/check-ui.cjs
r menu-remediation node scripts/check-menu-remediation.cjs
r pwa node scripts/check-pwa-navigation-cache.cjs
r ai-arch node scripts/check-ai-architecture.cjs 2923eafca24d8b23ec0b3de71306ca555919b782
r tactician node scripts/check-tactician.cjs
r ai-mutations node scripts/check-ai-mutations.cjs
r balance node scripts/check-simulate-balance.cjs
r b0s-fast bash -c 'node scripts/behaviour-semantic.cjs --check=docs/ui-2.0/semantic-baseline.json --only=novice,rules-S,tutorial-S,ui-S,progress; echo "fast exit=$? (expected 3)"'
r sem-gate-integrity node scripts/check-semantic-gate-integrity.cjs
r sem-controls node scripts/check-semantic-controls.cjs
r sem-repro node scripts/check-semantic-reproducibility.cjs
r beh-gate-integrity node scripts/check-behaviour-gate-integrity.cjs
r ui-contract node scripts/check-ui-contract.cjs
r ledger node scripts/check-ui-ledger.cjs
r ledger-controls node scripts/check-ui-ledger.cjs --controls
r localization node scripts/check-localization.cjs
r ru-hist-controls node scripts/check-ru-preservation.cjs --controls
echo done > $L/done
