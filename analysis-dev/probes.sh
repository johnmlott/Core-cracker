#!/bin/bash
# mistake-cost probes (developer only): after one wrong first shot, search the plan-relevant targets 4 more shots deep
cd "$(dirname "$0")"
run(){ START="$3" ONLY="$4" OUT="out/probe-$1-$2.json" node profile.js $1 4 > out/probe-$1-$2.log 2>&1; }
R24=curb,ledge,chock,big,bridge,gate,crane,gem,stone1,stone2
run m24 crane '[43.5]' $R24
run m24 chock '[52.75]' $R24
run m24 hill '[71.5]' $R24
