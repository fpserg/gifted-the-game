#!/bin/bash
/usr/bin/google-chrome "$@" &
C=$!; sleep 6; pkill -STOP -f "ui-matrix-chrome-"; wait
