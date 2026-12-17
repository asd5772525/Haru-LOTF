# Third-party notices

## TFT-Auto-Accept (AotoWR2)

Haru-LOTF 1.6.37 的云顶「画面点击兜底」参考了 https://github.com/AotoWR2/TFT-Auto-Accept 的做法
（只在 TFT.log 出现确认框后才看画面、只在确认框区域找按钮、候选不唯一时不点、点之前再确认一次位置、
点击前后检查目标窗口、DPI 感知坐标、SendInput 失败时退回 mouse_event）。
没有复制其安装包、可执行文件或模板图片；识别算法（颜色块 + 形状打分）是重新用 TypeScript 写的，
未使用其 OpenCV 模板匹配代码。以下为其许可证：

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
