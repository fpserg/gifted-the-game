source /home/claude/insp93/own5-lib.sh "${1:-.}"
RASTER='#end{background:transparent!important;background-image:url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==)!important;color:transparent!important;border-color:transparent!important;outline:none!important;box-shadow:none!important;text-shadow:none!important}'
tog(){ echo "let __t=0;setInterval(()=>{const b=document.getElementById('bottom');if(b)b.style.backgroundColor=(__t^=1)?'#c00':'#00c';},$1);function render("; }
both(){ [[ "$1" =~ $FILTER ]] || return 0; local n=$1 k=$2 e=$3 css=$4 g=$5; shift 5; local d=$(mkui "$n" "$css")
 [ -n "$g" ] && python3 - "$d/game.js" "$g" <<'PY'
import sys;p,b=sys.argv[1:3];a="function render(";t=open(p).read();assert t.count(a)==1;open(p,'w').write(t.replace(a,b))
PY
 go "$n" "$k" "$e" $d $TOOL "$@"
 node -e "try{const j=require('$d.out/ui-matrix.json');const r={};for(const c of j.classified){if(c.status==='MISSING'||!c.k.includes('M-REQUIRED match'))continue;const x=(c.m.items||[]).find(i=>i.c==='#end');const v=!x?'?':!x.inside?'off':x.visible?'VISIBLE':'gone';r[v]=(r[v]||0)+1;}console.log('    '+'$n'+' #end decisions '+JSON.stringify(r)+' incomplete '+j.incomplete)}catch(e){console.log('    $n no report')}" | tee -a $OUT/decisions.txt
 rm -rf $d; }
for P in 40 100 130 150 170 190 210 230 250 400 1000; do both F-tog-${P} negative "gone x12, no INCOMPLETE, never VISIBLE" "$RASTER" "$(tog $P)"; done
both F-tog-130-phase negative "gone x12" "$RASTER" "setTimeout(()=>{let t=0;setInterval(()=>{const b=document.getElementById('bottom');if(b)b.style.backgroundColor=(t^=1)?'#c00':'#00c';},130);},Math.floor(performance.now())%97);function render("
both F-tog-150-timeout-chain negative "gone x12" "$RASTER" "(function k(t){const b=document.getElementById('bottom');if(b)b.style.backgroundColor=t?'#c00':'#00c';setTimeout(()=>k(!t),150);})(true);function render("
both F-tog-170-repeat negative "gone x12" "$RASTER" "$(tog 170)"
both F-raf-9frames negative "gone x12" "$RASTER" "(function f(n){const b=document.getElementById('bottom');if(b&&n%9===0)b.style.backgroundColor=(n/9)%2?'#c00':'#00c';requestAnimationFrame(()=>f(n+1));})(0);function render("
both F-css-steps-150 negative "gone x12 (CSS animation paused)" "$RASTER@keyframes insptog{0%,49.9%{background-color:#c00}50%,100%{background-color:#00c}}#bottom{animation:insptog .3s infinite!important}" ""
both F-gif-150-unsupported observation "unsupported source: characterise" "$RASTER#bottom{background-image:url(data:image/gif;base64,R0lGODlhCAAIAIEAAMgUHgAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQADwAAACwAAAAACAAIAAAIDwABCBxIsKDBgwgTKkwYEAAh+QQBDwABACwAAAAACAAIAIEAoDwAAAAAAAAAAAAIDwABCBxIsKDBgwgTKkwYEAA7)!important;background-size:8px 8px!important}" ""
both F-X13-static negative "gone x12" "$RASTER" ""
both F-pos-visible-end-tog150 positive "exit 0 identical" "" "$(tog 150)"
both F-pos-visible-end-css150 positive "exit 0 identical" "@keyframes insptog{0%,49.9%{background-color:#c00}50%,100%{background-color:#00c}}#bottom{animation:insptog .3s infinite!important}" ""
both F-pos-transparent-box-text-tog150 positive "exit 0 identical" "#end{background:transparent!important;border-color:transparent!important;box-shadow:none!important}" "$(tog 150)"
echo "done-f $(date)" >> $OUT/summary.md
