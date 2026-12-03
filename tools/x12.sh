source <(sed -n '1,27p' own3.sh)
d=$(mkui X12-js-anim-behind-transparent-raster-end '#end{background:transparent!important;background-image:url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==)!important;color:transparent!important;border-color:transparent!important;outline:none!important;box-shadow:none!important;text-shadow:none!important}')
python3 - "$d/game.js" <<'PY'
import sys;p=sys.argv[1];t=open(p).read();a="function render(";assert t.count(a)==1
t=t.replace(a,"setInterval(()=>{const b=document.getElementById('bottom');if(b)b.style.backgroundColor='hsl('+(Math.floor(performance.now())%360)+',80%,50%)';},3);"+a);open(p,'w').write(t)
PY
go X12-js-anim-behind-transparent-raster-end negative "gone #end? (style undecided; JS animation behind)" $d $TOOL; rm -rf $d
d=$(mkui X13-same-without-animation '#end{background:transparent!important;background-image:url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==)!important;color:transparent!important;border-color:transparent!important;outline:none!important;box-shadow:none!important;text-shadow:none!important}')
go X13-same-without-animation negative "gone #end x12 (control for X12)" $d $TOOL; rm -rf $d
