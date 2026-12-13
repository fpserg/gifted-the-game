#!/bin/bash
# usage: jrun.sh ROOT OUTDIR ; profiles × phases × reps
E="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"; R=$1; O=$2; mkdir -p $O; T=/home/claude/insp95v5/tools
for c in ${PROFILES:-"ru:568:320:0,0,0,0" "en:568:320:0,0,0,0" "ru:667:375:0,47,21,47" "en:667:375:0,47,21,47"}; do IFS=: read lg w h sa <<< "$c"
 for p in ${PHASES:-0 3 6 9}; do for r in $(seq 1 ${REPS:-2}); do t=$lg-${w}x$h-${sa//,/_}-p$p-r$r
  SI_PHASE=$p $E timeout 300 node /home/claude/insp95/tools/probe95b.cjs --root=$R --out=$O --tag=$t --w=$w --h=$h --lang=$lg --sa=$sa --script=$T/jsetup2.js --after=$T/jafter5.cjs >/dev/null 2>&1
  node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));const a=j.after;if(!a||a.err){console.log(process.argv[2],"NO RESULT",JSON.stringify(j).slice(0,200));process.exit(0)}console.log(process.argv[2],a.ok?"OK ":"BAD","ch",a.ch,"fwd loose",a.fwd.loose+"/"+a.fwd.total,"clip",a.fwd.clip,"lines",a.fwd.lines,"back loose",a.back.loose+"/"+a.back.total,"clip",a.back.clip,"doc",a.docMax,"board",a.boardMax,"fp",a.fpChanged,"new",a.newEntry.newVisible,"st",a.newEntry.stBefore+"→"+a.newEntry.st,"gap",a.geom.gap,"path",a.fwd.path.slice(0,5).join(","),"/",a.back.path.slice(0,5).join(","))' $O/$t.json $t; done; done; done
