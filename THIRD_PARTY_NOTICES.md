# Third-party notices

## TFT-Auto-Accept (AotoWR2)

（1.6.60 起「画面点击兜底」已从 Haru-LOTF 删除，以下说明仅为历史版本保留。）

Haru-LOTF 1.6.37 的云顶「画面点击兜底」参考了 https://github.com/AotoWR2/TFT-Auto-Accept 的做法
（只在 TFT.log 出现确认框后才看画面、只在确认框区域找按钮、候选不唯一时不点、点之前再确认一次位置、
点击前后检查目标窗口、DPI 感知坐标、SendInput 失败时退回 mouse_event）。
没有复制其安装包、可执行文件或模板图片；识别算法（颜色块 + 形状打分）是重新用 TypeScript 写的，
未使用其 OpenCV 模板匹配代码。

Haru-LOTF 1.6.41 又参考了其 v1.1（2026-12-14，"stricter client checks, capture privacy"）的思路：
截图 / 点击前核对窗口确实是云顶客户端（可执行文件 Authenticode 签名、进程路径、窗口类、可见 / 前台、尺寸），
截图前后和按下鼠标前再核对一次；只截识别区域、截图只留在内存里，从屏幕拷贝前检查有没有其他窗口挡住。
实现是用 C#（PowerShell Add-Type）和 TypeScript 重新写的，1.6.43 起 C# 部分改成原生模块里的 C++（native/win32-x64/src/tools/tft_window.cc），
都没有复制其 Python 代码。以下为其许可证：

MIT License

Copyright (c) 2026 AotoWR2

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Piper voice — en_GB northern_english_male (medium)

Haru-LOTF 1.6.44 起的「连接成功音效」（src/renderer-shared/assets/sound/haru-connect.ogg）里的英文语音
“Connection established. All systems online.” 由 Piper TTS（https://github.com/rhasspy/piper）
用音色 en_GB-northern_english_male-medium 合成，并做了变调、均衡、压缩、回声处理，与合成的上扫 / 提示音混在一起
（生成方法见 scripts/gen-connect-sound.sh）。

- 音色来源：rhasspy/piper-voices，https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB/northern_english_male/medium
- 许可证：Creative Commons Attribution-ShareAlike 4.0 International（CC BY-SA 4.0），
  https://creativecommons.org/licenses/by-sa/4.0/
- 按 CC BY-SA 4.0，该音效文件（haru-connect.ogg）本身同样以 CC BY-SA 4.0 提供；本项目其它部分的许可证不受影响。
- 1.6.45 起同一音色还用于 haru-update-available.ogg（“A new version is available.”）和 haru-accepted.ogg
  （“Match accepted. Good luck.”），这两个文件同样以 CC BY-SA 4.0 提供（生成方法见 scripts/gen-voice.sh）。

## Piper voice — zh_CN huayan (medium)

Haru-LOTF 1.6.45 起的「哈鲁哥真帅」语音（src/renderer-shared/assets/sound/haru-praise.ogg）由 Piper TTS
用音色 zh_CN-huayan-medium 合成（语速 1.2、noise-scale 0.5，加柔和 C6 提示音、均衡、回声，方法见 scripts/gen-voice.sh 末尾）。

- 音色来源：rhasspy/piper-voices，https://huggingface.co/rhasspy/piper-voices/tree/main/zh/zh_CN/huayan/medium
- 许可证：模型说明里标为 **Unknown（未知）**。本文件仅供个人自用，不保证可再分发；如需公开发布，请换成许可证明确的音色。
