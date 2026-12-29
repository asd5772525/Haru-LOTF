#!/usr/bin/env bash
# 1.6.80：按发版习惯提交：提交说明 = 「<package.json 版本>: <CHANGELOG 里这个版本的第一条>」。
# 用法：先改好 package.json 的 version 和 CHANGELOG.md 对应一节，然后
#       bash scripts/commit-release.sh          提交所有改动（git add -A）
#       bash scripts/commit-release.sh --check  先跑 scripts/check.sh 再提交
#       bash scripts/commit-release.sh --dry    只打印提交说明
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(node -p "require('./package.json').version")
# 取 CHANGELOG 里「## <版本>」那一节的第一条「- 」要点
FIRST=$(awk -v v="$VERSION" '
  index($0, "## " v) == 1 { found = 1; next }
  found && /^## / { exit }
  found && /^- / { sub(/^- +/, ""); print; exit }
' CHANGELOG.md)

if [ -z "$FIRST" ]; then
  echo "CHANGELOG.md 里没有找到「## $VERSION」这一节的要点，先写更新内容再提交" >&2
  exit 1
fi
MSG="$VERSION: $FIRST"

case "${1:-}" in
  --dry) echo "$MSG"; exit 0 ;;
  --check) bash scripts/check.sh ;;
esac

git add -A
git commit -m "$MSG"
echo "已提交：$MSG"
