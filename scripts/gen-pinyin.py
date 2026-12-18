#!/usr/bin/env python3
"""
生成拼音首字母数据（1.6.42 强化榜搜索用，离线跑一次提交结果，运行时不依赖 npm 包）：
  python3 scripts/gen-pinyin.py <hex.js> <chess.js> [race.js job.js equip.js]
依赖：pip install pypinyin
输出：
  src/shared/utils/pinyin-table.ts       GB2312 一二级汉字 → 首字母（多音字取常用读音）
  src/shared/tft/tft-name-initials.ts    云顶强化 / 棋子 / 羁绊 / 装备名 → 首字母（按词组读音，多音字给备选）
"""
import itertools, json, sys
from pypinyin import lazy_pinyin, pinyin, Style

def load(p):
    t = open(p, encoding='utf8').read()
    d = json.loads(t, strict=False)
    d = d.get('data', d)
    return list(d.values()) if isinstance(d, dict) else d

# ---- 单字表
groups = {}
for b1 in range(0xB0, 0xF8):
    for b2 in range(0xA1, 0xFF):
        try:
            ch = bytes([b1, b2]).decode('gb2312')
        except Exception:
            continue
        p = lazy_pinyin(ch, style=Style.FIRST_LETTER)[0]
        if not p or not p[0].isalpha():
            continue
        groups.setdefault(p[0].lower(), []).append(ch)
total = sum(len(v) for v in groups.values())
with open('src/shared/utils/pinyin-table.ts', 'w', encoding='utf8') as f:
    f.write('// 由 scripts/gen-pinyin.py 生成（pypinyin），请勿手改。GB2312 一二级汉字共 %d 个，按首字母分组。\n' % total)
    f.write('export const PINYIN_INITIAL_GROUPS: Record<string, string> = {\n')
    for k in sorted(groups):
        f.write('  %s: %s,\n' % (k, json.dumps(''.join(groups[k]), ensure_ascii=False)))
    f.write('}\n')

# ---- 名字表
names = set()
for path in sys.argv[1:]:
    for x in load(path):
        for key in ('name', 'displayName'):
            v = x.get(key)
            if isinstance(v, str) and v.strip():
                names.add(v.strip())

def initials(name):
    main = ''.join(s[0].lower() if s and s[0].isalnum() else '' for s in lazy_pinyin(name, style=Style.FIRST_LETTER, errors=lambda x: list(x.lower())))
    alts = {main}
    hets = pinyin(name, style=Style.FIRST_LETTER, heteronym=True, errors=lambda x: list(x.lower()))
    combos = 1
    for h in hets:
        combos *= max(1, len(set(h)))
    if 1 < combos <= 8:
        for c in itertools.product(*[sorted(set(h)) for h in hets]):
            alts.add(''.join(s[0].lower() for s in c if s and s[0].isalnum()))
    return [main] + sorted(a for a in alts if a and a != main)

with open('src/shared/tft/tft-name-initials.ts', 'w', encoding='utf8') as f:
    f.write('// 由 scripts/gen-pinyin.py 生成（pypinyin 词组读音），请勿手改。第一个是常用读音，其余为多音字备选。\n')
    f.write('export const TFT_NAME_INITIALS: Record<string, string[]> = {\n')
    for n in sorted(names):
        f.write('  %s: %s,\n' % (json.dumps(n, ensure_ascii=False), json.dumps(initials(n))))
    f.write('}\n')
print('chars', total, 'names', len(names))
