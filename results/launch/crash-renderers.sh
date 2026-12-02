#!/bin/bash
/usr/bin/google-chrome "$@" &
C=$!; sleep 6; pkill -9 -f -- "--type=renderer.*ui-matrix-chrome-|ui-matrix-chrome-.*--type=renderer"; wait
