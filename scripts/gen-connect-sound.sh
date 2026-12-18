#!/usr/bin/env bash
# 1.6.44「连接成功音效」J1「系统上线」生成脚本（约 3.9 s）。
# 结构：HUD 上扫（400 Hz 起）→ 双音提示（1760 Hz @180 ms、2349 Hz @280 ms）→ 英式男声
#   “Connection established. All systems online.”（520 ms 起）。
# 语音：Piper TTS，音色 en_GB-northern_english_male-medium（rhasspy/piper-voices，CC-BY-SA 4.0，
#   署名见 THIRD_PARTY_NOTICES.md）。上扫 / 提示音为 ffmpeg 合成，不含其它采样。
# 依赖：ffmpeg（含 libvorbis）、piper（https://github.com/rhasspy/piper，pip install piper-tts 亦可）、
#   音色文件 en_GB-northern_english_male-medium.onnx(+.onnx.json)：
#   https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB/northern_english_male/medium
#   用环境变量 PIPER_VOICE 指定 .onnx 路径（默认 ./en_GB-northern_english_male-medium.onnx）。
# 输出：src/renderer-shared/assets/sound/haru-connect.ogg（单声道 32 kHz Vorbis q4）
# 1.6.38–1.6.43 用的是 espeak-ng 机器人语音 “Connection successful”（约 1.5 s），已换掉。
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=src/renderer-shared/assets/sound/haru-connect.ogg
VOICE=${PIPER_VOICE:-./en_GB-northern_english_male-medium.onnx}
PIPER=${PIPER_BIN:-piper}
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
SR=32000

# 1) 语音：Piper，语速 length-scale 1.02
echo "Connection established. All systems online." |
  "$PIPER" --model "$VOICE" --length_scale 1.02 --output_file "$T/voice_raw.wav"

# 语音处理：降调 0.96（asetrate，变调不变速后再拉回采样率）→ 高通 110 / 低通 7500 →
#   3 kHz +3 dB 提亮 → 压缩 → 28 / 47 ms 短回声（HUD 广播感）
VSR=$(ffprobe -v error -select_streams a:0 -show_entries stream=sample_rate -of csv=p=0 "$T/voice_raw.wav")
ffmpeg -hide_banner -loglevel error -y -i "$T/voice_raw.wav" -af "\
asetrate=$((VSR * 96 / 100)),aresample=$SR,atempo=1/0.96,\
highpass=f=110,lowpass=f=7500,equalizer=f=3000:t=q:w=1.0:g=3,\
acompressor=threshold=0.1:ratio=4:attack=5:release=80:makeup=2,\
aecho=0.8:0.6:28|47:0.22|0.12,\
silenceremove=start_periods=1:start_threshold=-50dB" -ac 1 "$T/voice.wav"

# 2) HUD 上扫：400 Hz 起指数上扫 0.35 s，带一点二次谐波，起音快、尾部淡出
ffmpeg -hide_banner -loglevel error -y -f lavfi \
  -i "aevalsrc='0.12*(sin(2*PI*400*(exp(4*t)-1)/4)+0.3*sin(4*PI*400*(exp(4*t)-1)/4))*(1-exp(-80*t))*exp(-5*t)':s=$SR:d=0.36" \
  -af "afade=t=out:st=0.26:d=0.1" -ac 1 "$T/sweep.wav"

# 3) 双音提示（A6 1760 Hz、D7 2349 Hz），快速衰减
ffmpeg -hide_banner -loglevel error -y -f lavfi \
  -i "aevalsrc='0.16*(sin(2*PI*1760*t)+0.25*sin(2*PI*3520*t))*exp(-16*t)*(1-exp(-500*t))':s=$SR:d=0.25" \
  -ac 1 "$T/p1.wav"
ffmpeg -hide_banner -loglevel error -y -f lavfi \
  -i "aevalsrc='0.16*(sin(2*PI*2349*t)+0.25*sin(2*PI*4698*t))*exp(-10*t)*(1-exp(-500*t))':s=$SR:d=0.4" \
  -ac 1 "$T/p2.wav"

# 4) 拼起来：上扫 0 s，提示音 180 / 280 ms，语音 520 ms；整体响度 -16 LUFS，32 kHz 单声道 Vorbis q4
ffmpeg -hide_banner -loglevel error -y \
  -i "$T/sweep.wav" -i "$T/p1.wav" -i "$T/p2.wav" -i "$T/voice.wav" \
  -filter_complex "[1:a]adelay=180[a1];[2:a]adelay=280[a2];[3:a]adelay=520[a3];\
[0:a][a1][a2][a3]amix=inputs=4:normalize=0:duration=longest,\
alimiter=limit=0.89,afade=t=out:st=3.7:d=0.2,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=$SR" \
  -ac 1 -c:a libvorbis -q:a 4 "$OUT"

ls -l "$OUT"
