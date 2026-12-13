#!/bin/bash
# SI node/semantic/status/RU suite for PR95 @ 803d941 — sequential, run after full.sh browser parts.
L=/home/claude/logs95v6/node; mkdir -p $L; S=$L/summary.txt
E="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"; H=/home/claude/pr95f; T=/home/claude/trees
step(){ local n=$1; shift; [ -f $L/$n.done ] && return; local s=$(date +%s); ( cd ${DIR:-$H} && $E "$@" ) > $L/$n.log 2>&1; local x=$?; echo "$n exit=$x $(( $(date +%s)-s ))s :: $(grep -v '^\s*$' $L/$n.log | tail -1 | cut -c1-200)" >> $S; touch $L/$n.done; }
for r in 72b6d06 47d8b92 217f764 56bfcce f70cc4b 450abba 72f3afb; do step pwa-progress-$r node /home/claude/insp95v5/pwa/stale2.cjs $T/$r $T/803d941 $L/pwa-progress-$r.json; done
step syntax bash -c 'node --check game.js && node --check tutorial.js && node --check service-worker.js && node --check locales/en.js && for f in scripts/*.cjs; do node --check $f || exit 1; done && echo syntax-ok'
for t in check-menu-assets-smoke check-first-battle check-ui check-menu-remediation check-pwa-navigation-cache check-tactician check-ai-mutations check-simulate-balance check-semantic-gate-integrity check-semantic-controls check-semantic-reproducibility check-behaviour-gate-integrity check-behaviour-controls check-behaviour-reproducibility check-ui-contract check-localization check-ai-boundary check-ui-boundary check-rng-isolation check-tutorial-isolation check-novice-contract check-strategist check-strategist-mutations check-strategist-unknown-card check-gadalka check-gadalka-regression check-initiative check-normal-regression check-medallion-assets check-tournament-checkpoint check-ai-attestation check-ai-attestation-mutations check-ai-attestation-diagnostics check-attest-verify; do step $t node scripts/$t.cjs; done
step ai-arch node scripts/check-ai-architecture.cjs 2923eafca24d8b23ec0b3de71306ca555919b782
step initiative-regression-default node scripts/check-initiative-regression.cjs
step initiative-regression-ba06a99 node scripts/check-initiative-regression.cjs ba06a99
step ledger node scripts/check-ui-ledger.cjs
step ledger-controls node scripts/check-ui-ledger.cjs --controls
step b0s-check node scripts/behaviour-semantic.cjs --check=docs/ui-2.0/semantic-baseline.json
step b0s-dual node scripts/behaviour-semantic.cjs --dual
step b0v1-candidate node scripts/behaviour-baseline.cjs --check=docs/refactor-baseline/behaviour-baseline.json
DIR=/home/claude/wt81e3413 step b0v1-hist node scripts/behaviour-baseline.cjs --check=docs/refactor-baseline/behaviour-baseline.json
DIR=/home/claude/wt81e3413 step b0v1-hist-controls node scripts/behaviour-baseline.cjs --controls
step ru-historical node scripts/check-ru-preservation.cjs --historical
step ru-current node scripts/check-ru-preservation.cjs
step ru-controls node scripts/check-ru-preservation.cjs --controls
step ui06 node scripts/check-ui06-labels.cjs
step ui06-controls node scripts/check-ui06-labels.cjs --controls
step state-compare node scripts/state-compare.cjs
step markup node scripts/ui-status-markup.cjs
step map-controls node scripts/status-assertion-map.cjs --controls
step contract-head node scripts/check-status-contract.cjs $H
step contract-controls node scripts/check-status-contract.cjs $T/bb04ba6 --controls
step inspection-controls node scripts/check-status-inspection.cjs $T/bb04ba6 --controls
mkdir -p $H/.si-tmp; TMPDIR=$H/.si-tmp step contract-integrity-tmpinrepo node scripts/check-status-contract.cjs $T/bb04ba6 --integrity; rm -rf $H/.si-tmp
step contract-integrity-defaulttmp node scripts/check-status-contract.cjs $T/bb04ba6 --integrity
step status-browser-head node scripts/check-status-browser.cjs $H
step medallion-upgrade node scripts/check-medallion-upgrade-browser.cjs
step phone-page node scripts/check-phone-page.cjs
step inspector-browser node scripts/check-inspector-browser.cjs
step first-battle-ui node scripts/check-first-battle-ui.cjs
echo ALLDONE >> $S
