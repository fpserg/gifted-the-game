source /home/claude/insp93/own4-lib.sh "${1:-.}"
RASTER='#end{background:transparent!important;background-image:url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==)!important;color:transparent!important;border-color:transparent!important;outline:none!important;box-shadow:none!important;text-shadow:none!important}'
for P in ${PERIODS:-130 150 190 210 230}; do n=S${RUN}-toggle-${P}ms; d=$(mkui $n "$RASTER")
python3 - "$d/game.js" "let __t=0;setInterval(()=>{const b=document.getElementById('bottom');if(b)b.style.backgroundColor=(__t^=1)?'#c00':'#00c';},$P);function render(" <<'PY'
import sys;p,b=sys.argv[1:3];a="function render(";t=open(p).read();assert t.count(a)==1;open(p,'w').write(t.replace(a,b))
PY
go $n negative "never #end visible" $d $TOOL; rm -rf $d
node -e "const j=require('$OUT/$n.out/ui-matrix.json');const r=[];for(const c of j.classified){if(c.status==='MISSING'||!c.k.includes('M-REQUIRED match'))continue;const e=(c.m.items||[]).find(x=>x.c==='#end');if(e&&e.inside)r.push(c.k.replace(' M-REQUIRED match','')+':'+(e.visible?'VISIBLE(false)':'gone'));}console.log('  $n on-screen #end decisions:',r.join(' ')||'none')" | tee -a $OUT/sweep.txt
done
echo "done-s $(date)" >> $OUT/summary.md
