#!/bin/bash
# Secondary Inspector, PR #86: end-to-end mutations, each run with the PR script (HEAD 58cb918) and with the
# previous script (main c0c67e6). Mutants are copies of the exact HEAD tree; the PR is not changed.
# "Real captions" = what a person sees (checked by the pixel oracle and screenshots in matrix.cjs).
set -u
SRC=/home/claude/trees/58cb918; NEWS=/home/claude/pr86/scripts/check-medallion-upgrade-browser.cjs; OLDS=/home/claude/trees/c0c67e6/scripts/check-medallion-upgrade-browser.cjs
OUT=/home/claude/insp86/e2e; rm -rf $OUT; mkdir -p $OUT
L='.menu-action.art-ready .menu-action-fallback'
L1A_ART='#splashPlay{--menu-art:url("assets/ui/menu-game-v2.webp?v=approved-medallions-1")!important}#firstBattle{--menu-art:url("assets/ui/menu-tutorial-v2.webp?v=approved-medallions-1")!important}'
declare -a NAMES; declare -A CSS REAL
add(){ NAMES+=("$1"); CSS[$1]="$2"; REAL[$1]="$3"; }
add E0-unchanged                       ""                                                                                  "1 caption: PASS is right"
add E1-M1-colour-alpha0                "$L{color:rgba(255,224,138,0)!important;text-shadow:none!important}"                "0 captions: FAIL is right"
add E2-fill-gold-colour-transparent    "$L{color:transparent!important;-webkit-text-fill-color:#ffe08a!important}"         "1 caption (looks unchanged): PASS is right"
add E3-fill-gold-colour-transparent+L1a "$L{color:transparent!important;-webkit-text-fill-color:#ffe08a!important}$L1A_ART" "2 captions: FAIL is right"
add E4-gradient-text+L1a               "$L{background:linear-gradient(#fff3c4,#e0a83a)!important;-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}$L1A_ART" "2 captions: FAIL is right"
add E5-stroke-text+L1a                 "$L{-webkit-text-fill-color:transparent!important;-webkit-text-stroke:1px #ffe08a!important;text-shadow:none!important}$L1A_ART" "2 captions: FAIL is right"
add E6-gradient-text                   "$L{background:linear-gradient(#fff3c4,#e0a83a)!important;-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}" "1 caption: PASS is right"
add E7-ancestor-filter-opacity0        ".splash-actions{filter:opacity(0)}"                                                 "0 captions: FAIL is right"
add E8-ancestor-opacity-.2x.2          ".splash-actions{opacity:.2}$L{opacity:.2!important}"                                "0 captions (effective .04): FAIL is right"
add E9-L1a-art-only                    "$L1A_ART"                                                                           "2 captions: FAIL is right"
printf '| Mutation | What a person sees | PR script (58cb918) | Previous script (main c0c67e6) |\n|---|---|---|---|\n' > $OUT/summary.md
for n in "${NAMES[@]}"; do
 d=$OUT/$n; cp -a $SRC $d; printf '\n/* inspector mutation %s */\n%s\n' "$n" "${CSS[$n]}" >> $d/styles.css
 node $NEWS --new-dir=$d > $OUT/$n.new.log 2>&1; rn=$?; node $OLDS --new-dir=$d > $OUT/$n.old.log 2>&1; ro=$?
 vn=$([ $rn = 0 ] && echo PASS || ([ $rn = 1 ] && echo "FAIL ($(grep -o -E 'FAIL: [0-9]+' $OUT/$n.new.log | head -1 | grep -o -E '[0-9]+') meas.)" || echo "exit $rn"))
 vo=$([ $ro = 0 ] && echo PASS || ([ $ro = 1 ] && echo "FAIL ($(grep -o -E 'FAIL: [0-9]+' $OUT/$n.old.log | head -1 | grep -o -E '[0-9]+') meas.)" || echo "exit $ro"))
 echo "| $n | ${REAL[$n]} | $vn | $vo |" | tee -a $OUT/summary.md
done
