#!/usr/bin/env bash
# 1.6.38「连接成功音效」生成脚本（全部自己合成，不含任何采样 / 版权素材）。
# 依赖：ffmpeg（含 libvorbis）、espeak-ng（Debian/Ubuntu: apt-get install espeak-ng ffmpeg）。
# 结构（约 1.6 s）：伺服电机「嗡」上扫 → 双音机械提示音 → 机器人语音 “Connection successful”
#   语音处理：降调 espeak → 80 Hz 环形调制（ring-mod）→ 位深压缩（bitcrush）→ 镶边（flanger）→ 短混响（aecho）。
# 输出：src/renderer-shared/assets/sound/haru-connect.ogg（单声道 32 kHz Vorbis，< 40 KB）
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=src/renderer-shared/assets/sound/haru-connect.ogg
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
SR=32000

# 1) 机器人语音（英文男声，低音高、语速快、单调）
espeak-ng -v en-us+m3 -s 215 -p 22 -a 170 -w "$T/voice_raw.wav" "Connection successful"

# 环形调制 + 位深压缩 + 镶边 + 短混响
ffmpeg -hide_banner -loglevel error -y \
  -i "$T/voice_raw.wav" -f lavfi -i "aevalsrc='sin(2*PI*80*t)':s=22050:d=3" \
  -filter_complex "[0:a]aresample=22050,highpass=f=180,lowpass=f=6000[v];[1:a]volume=1[c];\
[v][c]amultiply,volume=1.6[rm];[0:a]aresample=22050,highpass=f=180,volume=0.7[dry];\
[rm][dry]amix=inputs=2:normalize=0,acrusher=bits=7:mix=0.45:mode=log:aa=1,\
flanger=delay=2:depth=3:speed=0.6:width=60,aecho=0.8:0.5:38|61:0.28|0.16,\
silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,aresample=$SR" \
  -ac 1 "$T/voice.wav"

# 2) 伺服「嗡」：180→1100 Hz 上扫 0.16 s，方波感（谐波叠加）+ 位深压缩
ffmpeg -hide_banner -loglevel error -y -f lavfi \
  -i "aevalsrc='0.13*(sin(2*PI*(180*t+2900*t*t))+0.4*sin(6*PI*(180*t+2900*t*t))+0.2*sin(10*PI*(180*t+2900*t*t)))*(1-exp(-60*t))*exp(-6*t)':s=$SR:d=0.17" \
  -af "acrusher=bits=6:mix=0.5:mode=lin,afade=t=out:st=0.12:d=0.05" -ac 1 "$T/servo.wav"

# 3) 双音机械提示音：E6 → B6，各带金属感泛音（非整数倍）和快速衰减
ffmpeg -hide_banner -loglevel error -y -f lavfi \
  -i "aevalsrc='0.15*(sin(2*PI*1318.5*t)+0.35*sin(2*PI*3561*t)+0.2*sin(2*PI*5273*t))*exp(-14*t)*(1-exp(-400*t))':s=$SR:d=0.22" \
  -ac 1 "$T/c1.wav"
ffmpeg -hide_banner -loglevel error -y -f lavfi \
  -i "aevalsrc='0.15*(sin(2*PI*1975.5*t)+0.35*sin(2*PI*5334*t)+0.2*sin(2*PI*7902*t))*exp(-9*t)*(1-exp(-400*t))':s=$SR:d=0.38" \
  -ac 1 "$T/c2.wav"

# 4) 拼起来：servo 0 s，chime1 0.14 s，chime2 0.25 s，语音 0.42 s；整体响度标准化、淡出
ffmpeg -hide_banner -loglevel error -y \
  -i "$T/servo.wav" -i "$T/c1.wav" -i "$T/c2.wav" -i "$T/voice.wav" \
  -filter_complex "[1:a]adelay=140[a1];[2:a]adelay=250[a2];[3:a]adelay=380,acompressor=threshold=0.08:ratio=6:attack=2:release=60:makeup=4,volume=1.0[a3];\
[0:a][a1][a2][a3]amix=inputs=4:normalize=0:duration=longest,\
aecho=0.6:0.4:90:0.12,highpass=f=90,alimiter=limit=0.89,\
atrim=0:1.75,afade=t=out:st=1.55:d=0.2,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=$SR" \
  -ac 1 -c:a libvorbis -q:a 3 "$OUT"

ls -l "$OUT"
