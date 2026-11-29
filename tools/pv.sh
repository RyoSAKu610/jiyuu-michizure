#!/usr/bin/env bash
# PVを3本書き出す（日本語16:9 53秒 / 英語字幕16:9 53秒 / 縦型9:16 27秒）
# 必要: node, ffmpeg, python3 + numpy + scipy
# 使い方: リポジトリの一番上で  bash tools/pv.sh
set -euo pipefail
python3 tools/music.py                      # out/music.wav（120BPM・53秒、数式で合成）
[ -f out/title_2x.png ] || node tools/title.js 2   # 縦型の背景に使うタイトル画（3200x1800）

node tools/pv.js render                     # out/pv/*.mp4
PV_LANG=en node tools/pv.js render          # out/pv_en/*.mp4
PV_FMT=v node tools/pv.js render            # out/pv_v/*.mp4

mux() { # 場面をつないで音をのせる
  ffmpeg -y -loglevel error -f concat -safe 0 -i "$1/list.txt" -c copy "$1/video.mp4"
  ffmpeg -y -loglevel error -i "$1/video.mp4" -i "$2" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$3"
}
mux out/pv out/music.wav "out/自由への道連れ_PV.mp4"
mux out/pv_en out/music.wav "out/Dragged_Along_to_Freedom_PV_EN.mp4"
# 縦型は 10〜28秒 と 44〜53秒 をつなぐ
ffmpeg -y -loglevel error -i out/music.wav -filter_complex "[0:a]atrim=10:28,asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st=17.88:d=0.12[a1];[0:a]atrim=44:53,asetpts=PTS-STARTPTS,afade=t=in:d=0.04[a2];[a1][a2]concat=n=2:v=0:a=1[a]" -map "[a]" out/music_v.wav
mux out/pv_v out/music_v.wav "out/自由への道連れ_縦型PV_27秒.mp4"
ls -la out/*.mp4
