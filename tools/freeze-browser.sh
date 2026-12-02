#!/bin/bash
# inspector: the real browser, SIGSTOPped (browser process only) 8 s after start
/usr/bin/google-chrome "$@" & C=$!
( sleep 8; kill -STOP $C ) &
wait $C
