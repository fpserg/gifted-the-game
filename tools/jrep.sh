#!/bin/bash
cd /home/claude/pr95e; E="env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy"
for i in $(seq 1 ${N:-6}); do $E FIT_TRACE=1 timeout 900 node scripts/check-ui-a-fit.cjs --only=ru:667x375:0,47,21,47 --quick > /home/claude/logs95v5/journal/${TAG:-iso}-$i.log 2>&1
 echo "$i $(grep -E '(PASS|FAIL) JOURNAL' /home/claude/logs95v5/journal/${TAG:-iso}-$i.log | cut -c1-160) :: $(grep jswipe /home/claude/logs95v5/journal/${TAG:-iso}-$i.log | awk '{print $3}' | tr '\n' ',')" >> /home/claude/logs95v5/journal/${TAG:-iso}-summary.txt; done
