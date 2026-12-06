T=${T:-321481d}; NP="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"; O=/home/claude/logs95d/m3-$T; mkdir -p $O
SIZES=${SIZES:-"390x844 375x667 360x740 320x568 430x932 844x390 667x375 768x1024 1024x768 1440x900 568x320 740x360 932x430"}
for L in ru en; do for V in $SIZES; do for K in 1 2 3 4; do for R in 0 1; do w=${V%x*}; h=${V#*x}; tag=$L-$V-K$K-R$R
 $NP timeout 300 node /home/claude/insp95/tools/probe95b.cjs --root=/home/claude/trees/$T --out=$O --tag=$tag --w=$w --h=$h --lang=$L --script=/home/claude/insp95/tools/placedK${K}R${R}.js --after=/home/claude/insp95/tools/major3.cjs > $O/$tag.out 2>&1
 python3 -c "
import json
l=open('$O/$tag.out').read().split(' ',1)
try:
  j=json.loads(l[1])['after'];print('$tag','n',j['n'],'minBox',round(j['minBox'],1),'minSide',j['minSide'],'taps',j['taps']['ok'],'bad',j['taps']['bad'][:2],'| small',j['small'][:3],'| hitCov',j['covered'][:2],'| visCov',j['visualCovered'][:2])
except Exception as e: print('$tag ERROR',open('$O/$tag.out').read()[:200].replace(chr(10),' '))" >> $O/summary.txt
 rm -f $O/$tag-board.png
done; done; done; done; echo done >> $O/summary.txt
