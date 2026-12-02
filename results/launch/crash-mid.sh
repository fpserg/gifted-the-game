#!/bin/bash
/usr/bin/google-chrome "$@" &
C=$!; sleep 6; kill -9 $C; wait
