#!/bin/bash
# 전체 만들기: npm i && pip install numpy && bash build.sh  (약 8분)
set -e; cd "$(dirname "$0")"
python3 audio.py
[ "$1" = skip ] || node render.mjs video 3
ffmpeg -v error -y -framerate 30 -i frames/%04d.jpg -i audio.wav -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -af loudnorm=I=-15:TP=-1.5:LRA=11 -ar 48000 -c:v libx264 -preset slow -crf 16 -maxrate 18M -bufsize 24M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart -shortest reel.mp4
