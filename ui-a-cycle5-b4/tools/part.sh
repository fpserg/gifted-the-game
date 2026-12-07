# usage: part.sh TREE LANG SA -> runs 9 parts sequentially, writes /tmp/fit/p12-TREE-LANG-SA-PART.json
T=$1;L=$2;SA=$3
for p in 0 1 2 3 4 5 6 7 8; do env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy timeout 200 node /tmp/si6/tools/probe95b.cjs --root=/tmp/trees/$T --out=/tmp/fit/r --tag=p$p --w=320 --h=568 --lang=$L --sa=$SA --script=/tmp/fit/sw12-$p.js 2>&1 | cut -d' ' -f2- > /tmp/fit/p12-$T-$L-${SA%%,*}-$p.json; done
python3 - $T $L ${SA%%,*} <<'P'
import json,sys
T,L,S=sys.argv[1:4];n=f=sc=0;ex=[];bad=0
for p in range(9):
  try:j=json.load(open(f'/tmp/fit/p12-{T}-{L}-{S}-{p}.json'))
  except Exception as e: bad+=1;continue
  n+=j['n'];f+=j['fails'];sc+=j['scrollN'];ex+=j['ex'][:2]
print(f'{L} sa{S}: states {n} fails {f} info-scroll {sc} missing-parts {bad}',ex[:3])
P
