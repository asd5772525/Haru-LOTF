#!/usr/bin/env bash
# 1.6.80：发版前本地自检（和 CI 同一套）：主进程类型检查 → 渲染端类型检查 → 单元测试 → 打包构建。
# 用法：bash scripts/check.sh            全部
#       bash scripts/check.sh --no-build 跳过 electron-vite build（快）
# 不依赖新包，只用仓库已有的 tsc / vue-tsc / vitest / electron-vite。
set -euo pipefail
cd "$(dirname "$0")/.."

export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=2560}"
BUILD=1
for a in "$@"; do
  case "$a" in
    --no-build) BUILD=0 ;;
  esac
done

step() { printf '\n\033[1;36m▶ %s\033[0m\n' "$1"; }

step '类型检查（主进程）tsc -p tsconfig.node.json'
npx tsc -p tsconfig.node.json --noEmit --composite false

step '类型检查（渲染端）vue-tsc -p tsconfig.web.json'
npx vue-tsc -p tsconfig.web.json --noEmit --composite false

step '单元测试 vitest run'
npx vitest run

if [ "$BUILD" = 1 ]; then
  step '构建 electron-vite build'
  npx electron-vite build
fi

printf '\n\033[1;32m✓ 自检通过\033[0m\n'
