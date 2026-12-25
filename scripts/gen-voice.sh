#!/usr/bin/env bash
# Haru 语音提示（1.6.49 v2：语速放慢、句间停顿、前后留白，免得一开口就结束）
#   英文 Jarvis 风：HUD 扫频 + 两声提示 + piper en_GB-northern_english_male-medium（CC BY-SA 4.0）
#   中文 H「哈鲁哥真帅」：C6 柔和提示音 + piper zh_CN-huayan-medium（模型许可证 Unknown → 仅自用）
# usage: gen-voice.sh <outname> "<text>" [en|zh]   -> <outdir>/<outname>.mp3 + .ogg（outdir 默认脚本目录，OUT=… 可改）
# v2 参数：length_scale 1.40（原 1.02 / 中文 1.2），sentence_silence 0.3 s，整体前置 150 ms 留白、结尾 300 ms 留白
set -euo pipefail
D="${OUT:-$(cd "$(dirname "$0")" && pwd)}"; W=/tmp/snd; mkdir -p "$W" "$D"; cd $W
SR=44100; LANG_=${3:-en}; LS=${LENGTH_SCALE:-1.40}; SS=${SENTENCE_SILENCE:-0.3}
python3 -c "import piper" 2>/dev/null || pip install -q piper-tts
B=https://huggingface.co/rhasspy/piper-voices/resolve/main
if [ "$LANG_" = zh ]; then V=zh_CN-huayan-medium.onnx; VP=zh/zh_CN/huayan/medium; else V=en_GB-northern_english_male-medium.onnx; VP=en/en_GB/northern_english_male/medium; fi
[ -f $V ] || { curl -sfL -o $V $B/$VP/$V; curl -sfL -o $V.json $B/$VP/$V.json; }
[ -f sweep.wav ] || ffmpeg -hide_banner -loglevel error -y -f lavfi -i "aevalsrc='0.10*sin(2*PI*(400*t+2200*t*t))*(1-exp(-80*t))*exp(-9*t)':s=$SR:d=0.3" sweep.wav
[ -f p1.wav ] || ffmpeg -hide_banner -loglevel error -y -f lavfi -i "aevalsrc='0.16*(sin(2*PI*1760*t)+0.3*sin(2*PI*3520*t))*exp(-22*t)*(1-exp(-500*t))':s=$SR:d=0.3" p1.wav
[ -f p2.wav ] || ffmpeg -hide_banner -loglevel error -y -f lavfi -i "aevalsrc='0.16*(sin(2*PI*2349*t)+0.3*sin(2*PI*4698*t))*exp(-12*t)*(1-exp(-500*t))':s=$SR:d=0.5" p2.wav
[ -f c6.wav ] || ffmpeg -hide_banner -loglevel error -y -f lavfi -i "aevalsrc='0.10*sin(2*PI*1046.5*t)*exp(-7*t)*(1-exp(-400*t))':s=$SR:d=0.45" c6.wav
TAIL="areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse,adelay=150,apad=pad_dur=0.3,loudnorm=I=-16:TP=-1.5"
if [ "$LANG_" = zh ]; then
  echo "$2" | python3 -m piper -m $V --length-scale "$LS" --noise-scale 0.5 --sentence-silence "$SS" -f vv.wav 2>/dev/null
  ffmpeg -hide_banner -loglevel error -y -i c6.wav -i vv.wav -filter_complex "\
[1]aresample=$SR,highpass=f=120,lowpass=f=8000,equalizer=f=3500:t=q:w=1:g=2,acompressor=threshold=0.1:ratio=2.5:attack=5:release=80:makeup=2,aecho=0.6:0.3:60|110:0.15|0.08[v];\
[v]adelay=320[vd];[0][vd]amix=inputs=2:normalize=0:duration=longest,$TAIL" -ac 1 "$D/$1.mp3"
else
  echo "$2" | python3 -m piper -m $V --length-scale "$LS" --sentence-silence "$SS" -f vv.wav 2>/dev/null
  ffmpeg -hide_banner -loglevel error -y -i sweep.wav -i p1.wav -i p2.wav -i vv.wav -filter_complex "\
[3]aresample=$SR,asetrate=$SR*0.96,aresample=$SR,highpass=f=110,lowpass=f=7500,equalizer=f=3000:t=q:w=1:g=3,acompressor=threshold=0.1:ratio=3:attack=5:release=80:makeup=2,aecho=0.8:0.5:28|47:0.18|0.10[v];\
[1]adelay=180[a];[2]adelay=280[b];[v]adelay=520[vd];\
[0][a][b][vd]amix=inputs=4:normalize=0:duration=longest,aecho=0.6:0.35:90:0.08,$TAIL" -ac 1 "$D/$1.mp3"
fi
ffmpeg -hide_banner -loglevel error -y -i "$D/$1.mp3" -ac 1 -ar 32000 -c:a libvorbis -q:a 4 "$D/$1.ogg"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$D/$1.ogg"

# 用法（1.6.49 全部重做）：
#   ./gen-voice.sh J1-系统上线   "Connection established. All systems online."
#   ./gen-voice.sh U1-新版本可用 "A new version is available."
#   ./gen-voice.sh A2-已接受祝好运 "Match accepted. Good luck."
#   ./gen-voice.sh H-哈鲁哥真帅  "哈鲁哥真帅" zh          # 1.6.60 起是彩蛋，约 1/10 概率
#   ./gen-voice.sh G1-欢迎回来   "欢迎回来，召唤师。" zh    # 1.6.60 启动问候 3 句，顺序同 GREETING_LINES
#   ./gen-voice.sh G2-峡谷就绪   "峡谷已就绪，随时出发。" zh
#   ./gen-voice.sh G3-弈子备好   "弈子已备好，等你入局。" zh
# 然后复制 .ogg 到 src/renderer-shared/assets/sound/：J1→haru-connect.ogg，U1→haru-update-available.ogg，
#   A2→haru-accepted.ogg，H→haru-praise.ogg，G1~G3→haru-greet-1~3.ogg；改 shared/haru/connect-chime.ts 的 CONNECT_SOUND_DURATION_MS
