#!/bin/bash
printf 'not json\0{"id":1,"result":\0' >&4; exec sleep 600
