NP="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"; O=/home/claude/logs95d/sa; mkdir -p $O; T=${T:-321481d}
for L in ru en; do while read V SA; do w=${V%x*}; h=${V#*x}; tag=$T-$L-$V
 $NP timeout 200 node /home/claude/insp95/tools/probe95.cjs --root=/home/claude/trees/$T --out=$O --tag=$tag --w=$w --h=$h --lang=$L --sa=$SA --script=/home/claude/insp95/tools/saprobe.js 2>/dev/null | head -1 > $O/$tag.out
 python3 - $O/$tag.out "$tag sa=$SA" <<'PY' | tee -a $O/summary.txt
import json,sys
l=open(sys.argv[1]).read().split(' ',1)
try:j=json.loads(l[1])
except Exception: print(sys.argv[2],'ERROR');sys.exit()
bad=[(o['K'],o['M'],o['docScroll'],o['name'],o['nameClip'],o['minCard'],o['bad']) for o in j['out'] if o['docScroll']>0 or o['bad'] or o['name']<13 or o['nameClip'] or (o['minCard'] is not None and o['minCard']<44)]
print(sys.argv[2],'sa',j['sa'],'states',len(j['out']),'issues',len(bad),bad[:3])
PY
done <<'LIST'
390x844 59,0,34,0
430x932 59,0,34,0
375x667 20,0,0,0
320x568 20,0,0,0
360x740 24,0,0,0
844x390 0,59,21,59
932x430 0,59,21,59
667x375 0,0,0,0
568x320 0,0,0,0
768x1024 24,0,20,0
1024x768 24,0,20,0
LIST
done; echo done >> $O/summary.txt
