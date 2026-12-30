#!/bin/bash
# npm ci && pip install numpy && bash build.sh  (data.json 필요) -> out/1.mp4, out/2.jpg부터
set -e; cd "$(dirname "$0")"
rm -rf out
python3 audio.py
node render.mjs cards
KEEP_PHOTOS=1 node render.mjs video
ffmpeg -v error -y -framerate 30 -i frames/%04d.jpg -i audio.wav -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -af loudnorm=I=-15:TP=-1.5:LRA=11 -ar 48000 -c:v libx264 -preset medium -crf 18 -bf 0 -maxrate 12M -bufsize 16M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 128k -use_editlist 0 -movflags +faststart -shortest out/1.mp4
