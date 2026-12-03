source /home/claude/insp93/own4-lib.sh "${1:-.}"
RASTER='#end{background:transparent!important;background-image:url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==)!important;color:transparent!important;border-color:transparent!important;outline:none!important;box-shadow:none!important;text-shadow:none!important}'
JS="setInterval(()=>{const b=document.getElementById('bottom');if(b)b.style.backgroundColor='hsl('+(Math.floor(performance.now())%360)+',80%,50%)';},3);function render("
tog(){ echo "let __t=0;setInterval(()=>{const b=document.getElementById('$2');if(b)b.style.backgroundColor=(__t^=1)?'#c00':'#00c';},$1);function render("; }
both(){ # name kind expect css gamecode [args]
 [[ "$1" =~ $FILTER ]] || return 0; local n=$1 k=$2 e=$3 css=$4 g=$5; shift 5; local d=$(mkui "$n" "$css")
 [ -n "$g" ] && python3 - "$d/game.js" "$g" <<'PY'
import sys;p,b=sys.argv[1:3];a="function render(";t=open(p).read();assert t.count(a)==1;open(p,'w').write(t.replace(a,b))
PY
 go "$n" "$k" "$e" $d $TOOL "$@"; rm -rf $d; }
both D1-X12 negative "INCOMPLETE (unstable), never exit 0" "$RASTER" "$JS"
both D2-X13 negative "#end gone x12" "$RASTER" ""
both D3-X10 negative "INCOMPLETE" '#end{clip-path:inset(50%)!important}' "$JS"
for P in 40 100 170 250 400 1000; do both D4-toggle-${P}ms-behind-raster-end negative "INCOMPLETE or #end gone; never visible" "$RASTER" "$(tog $P bottom)"; done
both D5-slow-step-700ms-behind-raster-end negative "INCOMPLETE or #end gone; never visible" "$RASTER" "setInterval(()=>{const b=document.getElementById('bottom');if(b)b.style.backgroundColor='hsl('+(Math.floor(performance.now()/700)*37%360)+',70%,40%)';},700);function render("
both D6-toggle-100ms-behind-visible-end observation "visible end over animation: INCOMPLETE expected (fail-closed)" "" "$(tog 100 bottom)"
both D7-js-anim-outside-required positive "exit 0 identical (#info animated, not a candidate region)" "" "$(tog 3 info)"
both L1-pixel-limit-80 positive "exit 0 identical" "" "" --pixel-limit=80
both L2-pixel-limit-1 negative "INCOMPLETE all 14" "" "" --pixel-limit=1
echo "done-d $(date)" >> $OUT/summary.md
