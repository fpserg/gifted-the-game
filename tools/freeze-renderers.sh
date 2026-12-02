#!/bin/bash
# inspector: the real browser; 8 s after start the renderers of THIS process group (only) are SIGSTOPped once
G=$(ps -o pgid= $$ | tr -d ' ')
/usr/bin/google-chrome "$@" & C=$!
( sleep 8; for p in $(pgrep -g $G -f -- '--type=renderer'); do kill -STOP $p; done ) &
wait $C
