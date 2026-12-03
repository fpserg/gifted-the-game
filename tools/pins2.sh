#!/bin/bash
# Inspector's own B0-S pin / verdict controls on a copy of fb9141c (git archive). Each control in its own copy.
SRC=/home/claude/trees/bcf2935; W=/tmp/pin93b; OUT=/home/claude/logs93b/pins; mkdir -p $OUT; rm -rf $W; mkdir -p $W
F=docs/ui-2.0/semantic-baseline.json; S=scripts/behaviour-semantic.cjs
pass=0; fail=0
mk(){ rm -rf $W/$1; cp -r $SRC $W/$1; echo $W/$1; }
expect(){ # name expected-exit dir args...
 local n=$1 e=$2 d=$3; shift 3
 (cd $d && timeout 600 node $S "$@" >$OUT/$n.log 2>&1); local x=$?
 if [ "$x" = "$e" ]; then pass=$((pass+1)); r=PASS; else fail=$((fail+1)); r=FAIL; fi
 echo "$r $n expected=$e got=$x :: $(grep -E 'INTEGRITY|GATE|DIAG|DIFFERENT|CANDIDATE|refus|usage|unknown|FAIL' $OUT/$n.log | tr '\n' ' ' | cut -c1-200)"
}
forge(){ # dir component value -> rewrites file with that component hash and recomputed combined (same formatting)
 node -e "
const fs=require('fs'),p=process.argv[1]+'/$F',b=require(process.argv[1]+'/$S');
const j=JSON.parse(fs.readFileSync(p));j.components[process.argv[2]].sha256=process.argv[3];j.combinedSha256=b.combined(j.components);
fs.writeFileSync(p,JSON.stringify(j,null,1)+'\n');" "$1" "$2" "$3"
}
setpin(){ # dir key value
 node -e "
const fs=require('fs'),p=process.argv[1]+'/$S';let s=fs.readFileSync(p,'utf8');
const re=new RegExp(process.argv[2]+\":'[0-9a-f]*'\");if(!re.test(s)){console.error('pin not found');process.exit(9);}
s=s.replace(re,process.argv[2]+\":'\"+process.argv[3]+\"'\");fs.writeFileSync(p,s);" "$1" "$2" "$3" || echo "SETPIN ERROR"
}
fsha(){ sha256sum $1/$F | cut -c1-64; }
A64=$(printf 'a%.0s' $(seq 64))

# P0 sanity: the unmodified copy, fast partial run -> 3 (never 0)
d=$(mk p0); expect P0-partial-fast-identical 3 $d --check=$F --only=ui-S
# P1 consistent forgery of the real file (ui-S = a*64, combined recomputed) -> 2 before computing
d=$(mk p1); forge $d ui-S $A64; expect P1-consistent-forgery 2 $d --check=$F
# P2 same, file pin forged in the source too -> 2 (combined pin)
d=$(mk p2); forge $d ui-S $A64; setpin $d fileSha256 $(fsha $d); expect P2-forgery+filepin 2 $d --check=$F
# P3 all three pins consistent with the forgery (commit unchanged) -> not 0: the computation differs -> 1
d=$(mk p3); forge $d ui-S $A64; setpin $d fileSha256 $(fsha $d); c=$(node -e "console.log(require('$d/$F').combinedSha256)"); setpin $d combinedSha256 $c
 expect P3-all-pins-forged-computed 1 $d --check=$F --only=ui-S
# P4 another provenance in the file (code.commit changed), file pin forged -> 2
d=$(mk p4); node -e "const fs=require('fs'),p='$d/$F';const j=JSON.parse(fs.readFileSync(p));j.code.commit='49de76ea874677f68fdaabc8ba683cbc134472d4';fs.writeFileSync(p,JSON.stringify(j,null,1)+'\n')"; setpin $d fileSha256 $(fsha $d); expect P4-other-commit 2 $d --check=$F
# P5..P7 incomplete pins -> 2
d=$(mk p5); setpin $d fileSha256 ''; expect P5-filepin-empty 2 $d --check=$F --only=ui-S
d=$(mk p6); setpin $d combinedSha256 ''; expect P6-combinedpin-empty 2 $d --check=$F --only=ui-S
d=$(mk p7); setpin $d baseCommit ''; expect P7-basepin-empty 2 $d --check=$F --only=ui-S
# P8 candidate mode (all pins empty), partial -> 3
d=$(mk p8); setpin $d fileSha256 ''; setpin $d combinedSha256 ''; setpin $d baseCommit ''; expect P8-candidate-partial 3 $d --check=$F --only=ui-S
# P9 byte-level changes of the real file -> 2
d=$(mk p9); printf ' ' >> $d/$F; expect P9-trailing-space 2 $d --check=$F
d=$(mk p10); node -e "const fs=require('fs'),p='$d/$F';fs.writeFileSync(p,JSON.stringify(JSON.parse(fs.readFileSync(p)))+'\n')"; expect P10-reformatted 2 $d --check=$F
# P11 a different self-consistent file passed via --check (path substitution) -> 2
d=$(mk p11); forge $d progress $A64; cp $d/$F $d/other.json; git -C /home/claude/gifted-the-game show bcf2935:$F > $d/$F; expect P11-other-file-path 2 $d --check=other.json
# P12 the real file at another path -> accepted bytes; partial -> 3 (path is not a bypass either way)
d=$(mk p12); cp $d/$F $d/copy.json; expect P12-same-bytes-other-path-partial 3 $d --check=copy.json --only=ui-S
# CLI edge cases that try to reach 0 with partial work
d=$(mk p13)
expect C1-only-duplicates-7x 2 $d --check=$F --only=ui-S,ui-S,ui-S,ui-S,ui-S,ui-S,ui-S
expect C2-only-empty 2 $d --check=$F --only=
expect C3-only-unknown 2 $d --check=$F --only=ui-S,bogus
expect C4-check-without-file 2 $d --check
expect C5-write-over-approved 2 $d --write=$F
expect C6-write-over-existing 2 $d --write=README.md
expect C7-check-missing-file 2 $d --check=nope.json
expect C8-only-5-distinct-padded-to-7 2 $d --check=$F --only=novice,rules-S,tutorial-S,ui-S,progress,progress,progress
echo "TOTAL pass=$pass fail=$fail"
