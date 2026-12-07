T=$1;L=$2;V=$3;SA=$4;w=${V%x*};h=${V#*x}
env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy timeout 280 node /tmp/si6/tools/probe95b.cjs --root=/tmp/trees/$T --out=/tmp/fit/r --tag=sz$L$V --w=$w --h=$h --lang=$L --sa=$SA --script=/tmp/fit/sweep11.js 2>&1 | cut -d' ' -f2- > /tmp/fit/sz-$T-$L-$V.json
python3 -c "
import json
try:
 j=json.load(open('/tmp/fit/sz-$T-$L-$V.json'));print('$L $V sa=$SA','n',j['n'],'fails',j['fails'],'scroll',j['scrollN'],'|',(j['ex'][0][:160] if j['ex'] else ''))
except Exception as e: print('$L $V ERROR',e)"
