#!/usr/bin/env bash
# Jarvis-style voice cue: HUD sweep + 2 pings + piper en_GB northern_english_male (CC BY-SA 4.0)
# usage: gen-voice.sh <outname> "<English text>"   -> <outname>.mp3 + .ogg in this dir
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"; W=/tmp/snd; mkdir -p $W; cd $W
SR=44100; V=en_GB-northern_english_male-medium.onnx
python3 -c "import piper" 2>/dev/null || pip install -q piper-tts
if [ ! -f $V ]; then B=https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/northern_english_male/medium
  curl -sfL -o $V $B/$V; curl -sfL -o $V.json $B/$V.json; fi
[ -f sweep.wav ] || ffmpeg -hide_banner -loglevel error -y -f lavfi -i "aevalsrc='0.10*sin(2*PI*(400*t+2200*t*t))*(1-exp(-80*t))*exp(-9*t)':s=$SR:d=0.3" sweep.wav
[ -f p1.wav ] || ffmpeg -hide_banner -loglevel error -y -f lavfi -i "aevalsrc='0.16*(sin(2*PI*1760*t)+0.3*sin(2*PI*3520*t))*exp(-22*t)*(1-exp(-500*t))':s=$SR:d=0.3" p1.wav
[ -f p2.wav ] || ffmpeg -hide_banner -loglevel error -y -f lavfi -i "aevalsrc='0.16*(sin(2*PI*2349*t)+0.3*sin(2*PI*4698*t))*exp(-12*t)*(1-exp(-500*t))':s=$SR:d=0.5" p2.wav
echo "$2" | python3 -m piper -m $V --length-scale 1.02 -f vv.wav 2>/dev/null
ffmpeg -hide_banner -loglevel error -y -i sweep.wav -i p1.wav -i p2.wav -i vv.wav -filter_complex "\
[3]aresample=$SR,asetrate=$SR*0.96,aresample=$SR,highpass=f=110,lowpass=f=7500,equalizer=f=3000:t=q:w=1:g=3,acompressor=threshold=0.1:ratio=3:attack=5:release=80:makeup=2,aecho=0.8:0.5:28|47:0.18|0.10[v];\
[1]adelay=180[a];[2]adelay=280[b];[v]adelay=520[vd];\
[0][a][b][vd]amix=inputs=4:normalize=0:duration=longest,aecho=0.6:0.35:90:0.08,areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse,apad=pad_dur=0.2,loudnorm=I=-16:TP=-1.5" -ac 1 "$D/$1.mp3"
ffmpeg -hide_banner -loglevel error -y -i "$D/$1.mp3" -ac 1 -ar 32000 -c:a libvorbis -q:a 4 "$D/$1.ogg"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$D/$1.mp3"

# ---------------------------------------------------------------------------
# 中文女声（H「哈鲁哥真帅」，src/renderer-shared/assets/sound/haru-praise.ogg）的做法（1.6.45 记录）：
#   声音：piper zh_CN-huayan-medium（rhasspy/piper-voices，模型许可证在 MODEL_CARD 里标为 Unknown → 仅自用）
#   echo "哈鲁哥真帅" | python3 -m piper -m zh_CN-huayan-medium.onnx --length-scale 1.2 --noise-scale 0.5 -f zh.wav
#   前面一个柔和的 C6 提示音（1046.5 Hz 正弦，指数衰减 ~0.4 s，音量约 0.10）
#   人声 EQ：highpass=f=120,lowpass=f=8000,equalizer=f=3500:t=q:w=1:g=2，轻压缩，aecho=0.6:0.3:60|110:0.15|0.08
#   混音后 loudnorm=I=-16:TP=-1.5，转 32 kHz 单声道 libvorbis -q:a 4
# 其余英文提示（J1 系统上线 / U1 新版本可用 / A2 已接受祝好运）用上面的脚本：
#   ./gen-voice.sh U1-新版本可用 "A new version is available."
#   ./gen-voice.sh A2-已接受祝好运 "Match accepted. Good luck."
