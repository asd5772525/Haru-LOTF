#!/usr/bin/env python3
"""1.6.40：从 Data Dragon item.json 生成「装备 id → 某张地图上该用的 id」对照表
（src/shared/haru/item-map-variants.ts）。
用法：python3 scripts/gen-item-map-variants.py [ddragon 版本，默认最新]
规则（和 item-map.ts 里的 normalizeItemForMap 一致）：
  本身在这张地图可用 → 不变；否则同一家族（后四位相同）里按 基础 id → 12/99/66/32/22/44 前缀 的顺序找第一个在这张地图可用的。
  77 前缀（经典峡谷 453 的老装备）不作为目标。只记录需要改的条目。
"""
import json, sys, urllib.request
ver = sys.argv[1] if len(sys.argv) > 1 else json.load(urllib.request.urlopen('https://ddragon.leagueoflegends.com/api/versions.json'))[0]
d = json.load(urllib.request.urlopen(f'https://ddragon.leagueoflegends.com/cdn/{ver}/data/zh_CN/item.json'))['data']
ok = lambda k, m: k in d and d[k]['maps'].get(m) and d[k]['gold'].get('purchasable', True)
fams = {}
for k in d:
    i = int(k); base = i % 10000 if i >= 100000 else i
    fams.setdefault(base, []).append(i)
ORDER = [12, 99, 66, 32, 22, 44]
out = {}
for m in ['11', '12']:
    table = {}
    for base, ids in fams.items():
        if len(ids) < 2 and (ids[0] == base):
            continue
        for i in ids:
            if ok(str(i), m):
                continue
            cands = [base] + [p * 10000 + base for p in ORDER]
            t = next((c for c in cands if c != i and ok(str(c), m)), None)
            if t:
                table[i] = t
    out[m] = dict(sorted(table.items()))
lines = [
    '// 自动生成：scripts/gen-item-map-variants.py（Data Dragon %s）。不要手改。' % ver,
    '// 某个装备 id 在这张地图买不到时，换成同一家族里在这张地图能买的 id（只列需要换的）。',
    'export const ITEM_MAP_VARIANTS_VERSION = %s' % json.dumps(ver),
    'export const ITEM_MAP_VARIANTS: Record<11 | 12, Record<number, number>> = {',
]
for m in ['11', '12']:
    lines.append(f'  {m}: {{')
    items = list(out[m].items())
    for j in range(0, len(items), 6):
        lines.append('    ' + ', '.join(f'{a}: {b}' for a, b in items[j:j+6]) + ',')
    lines.append('  },')
lines.append('}')
open('src/shared/haru/item-map-variants.ts', 'w').write('\n'.join(lines) + '\n')
print(ver, {m: len(v) for m, v in out.items()})
