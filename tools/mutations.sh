#!/bin/bash
# Secondary Inspector, PR #84: own mutations of copies of the exact HEAD tree (the PR is not changed).
# Each mutant: the Builder's browser check (--new-dir) and the inspector's byte-based probe.
set -u
SRC=/home/claude/trees/0c77696; OLD=/home/claude/trees/ec3b9ba; PR=/home/claude/pr84; OUT=/home/claude/insp84/mut; mkdir -p $OUT
py(){ python3 - "$@"; }
mk(){ local name=$1; local d=$OUT/$name; rm -rf $d; cp -a $SRC $d; echo $d; }
rep(){ # file from to  (exactly once)
 python3 -c "
import sys;p,a,b=sys.argv[1],sys.argv[2],sys.argv[3];t=open(p,encoding='utf8').read()
assert t.count(a)==1,('anchor',p,t.count(a));open(p,'w',encoding='utf8').write(t.replace(a,b))" "$@"; }
LBL='.menu-action.art-ready .menu-action-fallback,.menu-action#firstBattle.art-ready .menu-action-fallback{visibility:visible;'
declare -A EXPECT
d=$(mk M1-label-transparent); rep $d/styles.css "color:#ffe08a;" "color:#ffe08a00;"; rep $d/styles.css "text-shadow:0 0 1px #2a1400,0 1px 0 #3d1f00,1px 0 0 #3d1f00,-1px 0 0 #3d1f00,0 -1px 0 #3d1f00,0 2px 3px #000d,0 0 10px #000a,0 0 18px #ffbf4a66;}" "text-shadow:none;}"; EXPECT[M1-label-transparent]=FAIL
d=$(mk M2-label-opacity0); rep $d/styles.css "$LBL" "${LBL}opacity:0;"; EXPECT[M2-label-opacity0]=FAIL
d=$(mk M3-L1a-bytes-at-L1b-url); cp $SRC/assets/ui/menu-game-v2.webp $d/assets/ui/menu-game-l1b.webp; cp $SRC/assets/ui/menu-tutorial-v2.webp $d/assets/ui/menu-tutorial-l1b.webp; EXPECT[M3-L1a-bytes-at-L1b-url]=FAIL
d=$(mk M4-art-ready-without-load); rep $d/game.js "const art=new Image();art.onload=()=>btn.classList.toggle('art-ready',art.naturalWidth>0);art.src=m[2];" "btn.classList.add('art-ready');"; EXPECT[M4-art-ready-without-load]=info
d=$(mk M5-sw-install-without-reload); rep $d/service-worker.js "await cache.addAll(APP_SHELL.map(url => new Request(url, { cache: 'reload' })));" "await cache.addAll(APP_SHELL);"; EXPECT[M5-sw-install-without-reload]=info
d=$(mk M7-benign-unversioned-unique-url); rep $d/styles.css '#splashPlay{--menu-art:url("assets/ui/menu-game-l1b.webp?v=l1b-1");}' '#splashPlay{--menu-art:url("assets/ui/menu-game-l1b.webp");}'; EXPECT[M7-benign-unversioned-unique-url]=PASS
d=$(mk M8-benign-label-colour); rep $d/styles.css "color:#ffe08a;" "color:#ffd36a;"; EXPECT[M8-benign-label-colour]=PASS
d=$(mk M9-sw-shell-L1a-art); rep $d/service-worker.js "  './assets/ui/menu-game-l1b.webp?v=l1b-1',
  './assets/ui/menu-tutorial-l1b.webp?v=l1b-1'," "  './assets/ui/menu-game-v2.webp?v=approved-medallions-1',
  './assets/ui/menu-tutorial-v2.webp?v=approved-medallions-1',"; EXPECT[M9-sw-shell-L1a-art]=info
for m in M1-label-transparent M2-label-opacity0 M3-L1a-bytes-at-L1b-url M4-art-ready-without-load M5-sw-install-without-reload M7-benign-unversioned-unique-url M8-benign-label-colour M9-sw-shell-L1a-art; do
 d=$OUT/$m
 node $PR/scripts/check-medallion-upgrade-browser.cjs --new-dir=$d > $OUT/$m.builder.log 2>&1; b=$?
 node /home/claude/insp84/generations.cjs --new=$d --old=$OLD --out=$OUT/shots --tag=$m > $OUT/$m.probe.log 2>&1; p=$?
 node $d/scripts/check-pwa-navigation-cache.cjs > $OUT/$m.pwa.log 2>&1; sp=$?
 echo "$m expect=${EXPECT[$m]} | builder-browser exit=$b: $(tail -1 $OUT/$m.builder.log | cut -c1-110) | probe exit=$p: $(tail -1 $OUT/$m.probe.log | cut -c1-80) | pwa-static exit=$sp"
done
