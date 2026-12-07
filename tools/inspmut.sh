#!/bin/bash
W=/home/claude/trees/bb04ba6; L=/home/claude/logs97/inspmut; mkdir -p $L
A1="if(st){G.info=locInspect(+st.dataset.l);render();return;}"
A2="place('p',sel,l);tutorialEvent('place');G.sel=null;"
mk(){ local n=$1 a=$2 b=$3 d=/tmp/im-$1; rm -rf $d; cp -r $W $d
 node -e 'const fs=require("fs");const [f,a,b]=process.argv.slice(1);let s=fs.readFileSync(f,"utf8");if(s.split(a).length!==2){console.error("anchor");process.exit(3)}fs.writeFileSync(f,s.replace(a,()=>b));' $d/game.js "$a" "$b" || return
 (cd /home/claude/pr97m && node scripts/check-status-inspection.cjs $d > $L/$n.log 2>&1; echo "exit=$?" >> $L/$n.log)
 echo "$n $(tail -1 $L/$n.log) :: $(tail -2 $L/$n.log | head -1 | cut -c1-60) :: $(grep -m1 '^  FAIL' $L/$n.log | cut -c1-190)"; }
mk i-foedeck-reverse "$A1" "if(st){G.deck.e.reverse();G.info=locInspect(+st.dataset.l);render();return;}"
mk i-mathrandom "$A1" "if(st){Math.random();G.info=locInspect(+st.dataset.l);render();return;}"
mk i-timer-2s "$A1" "if(st){setTimeout(()=>{G.spent.p++},2000);G.info=locInspect(+st.dataset.l);render();return;}"
mk i-storage "$A1" "if(st){try{localStorage.setItem('gifted.si','1')}catch(e){};G.info=locInspect(+st.dataset.l);render();return;}"
mk i-hand-swap "$A1" "if(st){if(G.hand.p.length>1)G.hand.p.push(G.hand.p.shift());G.info=locInspect(+st.dataset.l);render();return;}"
mk i-sel-uid-copy "$A1" "if(st){G.sel=G.sel?String(G.sel)===G.sel?G.sel:G.sel:G.sel;G.turnFlag=1;G.info=locInspect(+st.dataset.l);render();return;}"
mk i-wrong-lane "$A1" "if(st){G.info=locInspect((+st.dataset.l+1)%3);render();return;}"
mk p-log "$A2" "place('p',sel,l);tutorialEvent('place');logLines.push('x');G.sel=null;"
mk p-power "$A2" "place('p',sel,l);tutorialEvent('place');sel.power=(sel.power||0)+1;G.sel=null;"
mk p-rng "$A2" "place('p',sel,l);tutorialEvent('place');rng.next();G.sel=null;"
mk p-foe-hand "$A2" "place('p',sel,l);tutorialEvent('place');G.hand.e.reverse();G.sel=null;"
