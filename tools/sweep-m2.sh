T=${T:-988d540}; NP="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"; O=/home/claude/logs95/m2-$T; mkdir -p $O
for L in ru en; do for V in 390x844 375x667 360x740 320x568 430x932 844x390 667x375 768x1024 1024x768 1440x900; do for K in 1 2 3 4; do w=${V%x*}; h=${V#*x}
 $NP timeout 240 node /home/claude/insp95/tools/probe95b.cjs --root=/home/claude/trees/$T --out=$O --tag=$L-$V-K$K --w=$w --h=$h --lang=$L --script=/home/claude/insp95/tools/placedK$K.js --after=/home/claude/insp95/tools/major2.cjs > $O/$L-$V-K$K.out 2>&1
 python3 -c "
import json,sys
l=open('$O/$L-$V-K$K.out').read().split(' ',1)
try:
  j=json.loads(l[1])['after'];print('$L $V K$K','n',j['n'],'minBox',round(j['minBox'],1),'minSide',j['minSide'],'taps ok',j['taps']['ok'],'bad',len(j['taps']['bad']),'| small',j['small'][:3],'| covered',j['covered'][:3])
except Exception as e: print('$L $V K$K ERROR',open('$O/$L-$V-K$K.out').read()[:200])" | tee -a $O/summary.txt
done; done; done; echo done >> $O/summary.txt
