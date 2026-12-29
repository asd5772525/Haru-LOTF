<template>
  <!--
    1.6.42 云顶 › 强化：强化符文榜（只在主窗口，不进对局小窗）。
    注意：强化胜率榜违反 Riot 第三方工具政策，用户已明确接受；不要把这里的数据接到任何对局中显示的界面。
  -->
  <div class="ar flex h-full w-full flex-col">
    <div class="la-page ar-bar">
      <div class="la-segmented shrink-0">
        <button
          v-for="t in TIERS"
          :key="t.key"
          type="button"
          class="la-segmented__item"
          :class="{ 'is-active': tier === t.key }"
          @click="tier = t.key"
        >
          {{ t.name }}
        </button>
      </div>
      <NInput v-model:value="keyword" size="small" clearable placeholder="拼音首字母（jz）或中文" class="ar-search">
        <template #prefix><span class="la-meta">⌕</span></template>
      </NInput>
      <div class="flex shrink-0 items-center gap-1">
        <button
          v-for="r in RARITIES"
          :key="r.tier"
          type="button"
          class="la-chip"
          :class="[{ 'is-on': rarity === r.tier }, `rar-${r.tier}`]"
          @click="rarity = rarity === r.tier ? 0 : r.tier"
        >
          {{ r.name }}
        </button>
      </div>
      <span class="flex-1" />
      <button type="button" class="la-chip" :disabled="loading" @click="load(true)">
        {{ loading ? '获取中…' : '刷新' }}
      </button>
    </div>

    <div class="la-page ar-status" :class="{ 'is-stale': stale }">
      <i class="la-dot" :class="stale ? 'is-warn' : res ? 'is-ok' : ''" />
      <template v-if="res">
        <span>{{ res.sourceLabel }} · {{ res.tierLabel }}</span>
        <span>统计 {{ res.statDate || '—' }}<template v-if="res.period"> · 版本 {{ res.period }}</template></span>
        <span>样本 {{ res.sample.toLocaleString('zh-CN') }} 场</span>
        <span>{{ rows.length }} 个强化</span>
        <span v-if="res.fromCache" class="ar-warn">刷新失败，显示缓存</span>
        <span v-else-if="stale" class="ar-warn">数据超过 48 小时</span>
      </template>
      <span v-else-if="loading">正在获取强化数据（要查几十套阵容详情，约半分钟）…</span>
      <span v-else-if="err" class="ar-warn">获取失败：{{ err }}</span>
      <span class="flex-1" />
      <span class="la-meta" v-tip="'强化胜率榜违反 Riot 第三方工具政策；Haru 只在主窗口显示，对局小窗不显示任何强化信息'">
        仅主窗口 · 赛前参考
      </span>
    </div>
    <div v-if="res?.note" class="la-page ar-note">{{ res.note }}</div>

    <div class="min-h-0 flex-1">
      <NScrollbar>
        <div class="la-page ar-inner">
          <table class="ar-table">
            <thead>
              <tr>
                <th v-for="c in columns" :key="c.key" :class="[c.cls, { 'is-sort': sortKey === c.key }]">
                  <button v-if="c.sort" type="button" @click="setSort(c.sort)">
                    {{ c.name }}<span class="ar-arrow">{{ sortKey === c.sort ? (desc ? '▼' : '▲') : '' }}</span>
                  </button>
                  <template v-else>{{ c.name }}</template>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in shown" :key="r.id">
                <td class="c-name">
                  <NTooltip :delay="300">
                    <template #trigger>
                      <span class="ar-name">
                        <img v-if="r.image" :src="r.image" loading="lazy" />
                        <span v-else class="ar-noimg" />
                        <span class="truncate">{{ r.name }}</span>
                      </span>
                    </template>
                    <div class="max-w-72 text-xs">{{ r.description || r.id }}</div>
                  </NTooltip>
                </td>
                <td><span class="rar" :class="`rar-${r.tier}`">{{ rarityName(r.tier) }}</span></td>
                <td v-if="has.avgRank" class="num" :class="rankClass(r.avgRank)">{{ r.avgRank === null ? '' : r.avgRank.toFixed(2) }}</td>
                <td v-if="has.top4" class="num">{{ fmtPct(r.top4) }}</td>
                <td v-if="has.top1" class="num">{{ fmtPct(r.top1) }}</td>
                <td v-if="has.pickRate" class="num">{{ fmtPct(r.pickRate) }}</td>
                <td v-if="has.games" class="num">{{ r.games ? r.games.toLocaleString('zh-CN') : '' }}</td>
                <td v-if="has.trend" class="num">
                  <span v-if="r.trend !== null" :class="r.trend > 0 ? 'up' : r.trend < 0 ? 'down' : ''">
                    {{ r.trend > 0 ? '▲' : r.trend < 0 ? '▼' : '–' }} {{ Math.abs(r.trend).toFixed(2) }}
                  </span>
                </td>
                <td v-if="hasStage" class="num stage">
                  <template v-if="r.stageAvg">
                    {{ r.stageAvg.map((x) => (x === null ? '—' : x.toFixed(1))).join(' / ') }}
                  </template>
                  <template v-else>—</template>
                </td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-if="!shown.length && !loading" kind="nodata" title="没有匹配的强化" size="sm" />
        </div>
      </NScrollbar>
    </div>
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@renderer-shared/components/EmptyState.vue'
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import {
  type AugmentRankResult,
  type AugmentRow,
  type AugmentSortKey,
  type AugmentTierPart,
  hasStats,
  sortAugmentRows,
  visibleAugmentColumns
} from '@shared/tft/augment-rank'
import { metaAge } from '@shared/tft/meta-lineups'
import { fuzzyScore } from '@shared/utils/pinyin'
import { NInput, NScrollbar, NTooltip } from 'naive-ui'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'

import { useTftData } from './use-tft-data'

defineOptions({ name: 'TftAugmentRanking' })

const TIERS: { key: AugmentTierPart; name: string }[] = [
  { key: '0', name: '大师以上' },
  { key: '1', name: '钻石以上' },
  { key: '255', name: '全部' }
]
const RARITIES = [
  { tier: 1, name: '白银' },
  { tier: 2, name: '黄金' },
  { tier: 3, name: '棱彩' }
]
const rarityName = (t: number) => RARITIES.find((r) => r.tier === t)?.name ?? '—'

const ipc = useInstance(AkariIpcRenderer)
const { hexes, load: loadTft } = useTftData()

const tier = ref<AugmentTierPart>('0')
const keyword = ref('')
const rarity = ref(0)
const sortKey = ref<AugmentSortKey>('avgRank')
const desc = ref(false)

const cache = new Map<AugmentTierPart, AugmentRankResult>()
const res = shallowRef<AugmentRankResult | null>(null)
const loading = ref(false)
const err = ref<string | null>(null)

async function load(force = false) {
  const t = tier.value
  if (!force && cache.has(t)) {
    res.value = cache.get(t)!
    return
  }
  loading.value = true
  err.value = null
  try {
    const r = await ipc.call<AugmentRankResult | null>(TENCENT_DATA_NAMESPACE, 'getTftAugmentRank', t, force)
    if (t !== tier.value) return
    if (r) {
      cache.set(t, r)
      res.value = r
    } else {
      res.value = null
      err.value = '掌盟没有返回数据'
    }
  } catch (e: any) {
    err.value = e?.message ?? String(e)
  } finally {
    loading.value = false
  }
}
watch(tier, () => void load())
onMounted(() => {
  void loadTft()
  void load()
})

const stale = computed(() => !!res.value && (metaAge(res.value.statDate).stale || !!res.value.fromCache))

type Row = AugmentRow & { name: string; image: string; tier: number; description: string }

/**
 * 用户 2026-12-18：没有数据的不显示。只列有统计的强化（名字 / 图标从强化表补），
 * 强化表里有、统计里没有的整行隐藏；统计里有、强化表里没有的（新版本）显示 key。
 */
const rows = computed<Row[]>(() => {
  const hexMap = new Map(hexes.value.map((h) => [h.key, h]))
  const out: Row[] = []
  for (const r of res.value?.rows ?? []) {
    if (!hasStats(r)) continue
    const h = hexMap.get(r.id)
    out.push(
      h
        ? { ...r, name: h.name, image: h.image, tier: h.tier, description: h.description }
        : { ...r, name: r.id.replace(/^DA_/, ''), image: '', tier: 0, description: '' }
    )
  }
  return out
})
/** 一列里只要有一个值就显示这一列；掌盟 tft_augment_rank 恢复后前四率 / 吃鸡率 / 趋势会自动回来 */
const has = computed(() => visibleAugmentColumns(rows.value))
const hasStage = computed(() => has.value.stageAvg)

const shown = computed(() => {
  const kw = keyword.value.trim()
  const list = rows.value.filter(
    (r) =>
      (!rarity.value || r.tier === rarity.value) &&
      (!kw || fuzzyScore(r.name, kw) >= 0)
  )
  return sortAugmentRows(list, sortKey.value, desc.value)
})

const columns = computed(() => {
  const h = has.value
  const all = [
    { key: 'name', name: '强化', sort: 'name' as AugmentSortKey, cls: 'c-name', on: true },
    { key: 'tier', name: '品质', sort: 'tier' as AugmentSortKey, cls: '', on: true },
    { key: 'avgRank', name: '平均名次', sort: 'avgRank' as AugmentSortKey, cls: 'num', on: h.avgRank },
    { key: 'top4', name: '前四率', sort: 'top4' as AugmentSortKey, cls: 'num', on: h.top4 },
    { key: 'top1', name: '吃鸡率', sort: 'top1' as AugmentSortKey, cls: 'num', on: h.top1 },
    { key: 'pickRate', name: '选取率', sort: 'pickRate' as AugmentSortKey, cls: 'num', on: h.pickRate },
    { key: 'games', name: '场次', sort: 'games' as AugmentSortKey, cls: 'num', on: h.games },
    { key: 'trend', name: '趋势', sort: 'trend' as AugmentSortKey, cls: 'num', on: h.trend },
    { key: 'stage', name: '2-1 / 3-2 / 4-2 选时均名', sort: null, cls: 'num', on: h.stageAvg }
  ]
  return all.filter((c) => c.on)
})
// 当前排序列被隐藏（例如数据源换了）时回到平均名次
watch(has, (h) => {
  const k = sortKey.value
  if (k !== 'name' && k !== 'tier' && !h[k as keyof typeof h]) {
    sortKey.value = 'avgRank'
    desc.value = false
  }
})
const setSort = (k: AugmentSortKey) => {
  if (sortKey.value === k) desc.value = !desc.value
  else {
    sortKey.value = k
    // 名次越小越好，其它越大越好
    desc.value = !(k === 'avgRank' || k === 'name' || k === 'tier')
  }
}

const fmtPct = (x: number | null) => (x === null ? '' : `${(x * 100).toFixed(1)}%`)
const rankClass = (x: number | null) => (x === null ? '' : x <= 3.6 ? 'good' : x >= 4.4 ? 'bad' : '')
</script>

<style scoped>
.ar-bar {
  max-width: none;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding-top: 10px;
  padding-bottom: 6px;
  flex-shrink: 0;
}
.ar-search {
  width: 220px !important;
  flex-shrink: 1;
  min-width: 140px;
}
.ar-status {
  max-width: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin-bottom: 6px;
  padding-top: 6px;
  padding-bottom: 6px;
  font-size: var(--la-fs-xs);
  color: var(--la-text-2);
  border-top: 1px solid var(--la-hairline);
  border-bottom: 1px solid var(--la-hairline);
  flex-shrink: 0;
}
.ar-status.is-stale {
  background: rgba(232, 182, 74, 0.06);
  border-color: rgba(232, 182, 74, 0.45);
}
.ar-warn {
  color: var(--la-warn);
}
.ar-note {
  max-width: none;
  margin-bottom: 6px;
  font-size: var(--la-fs-xs);
  line-height: 1.6;
  color: var(--la-text-3);
  flex-shrink: 0;
}
.ar-inner {
  max-width: none;
  padding-bottom: 24px;
}
.ar-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--la-fs-sm, 13px);
}
.ar-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 6px 8px;
  text-align: left;
  font-size: var(--la-fs-xs);
  font-weight: 600;
  color: var(--la-text-3);
  background: #121110;
  border-bottom: 1px solid var(--la-hairline);
  white-space: nowrap;
}
.ar-table th button {
  appearance: none;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
  padding: 0;
}
.ar-table th.is-sort {
  color: var(--la-gold-1);
}
.ar-arrow {
  margin-left: 2px;
  font-size: 9px;
}
.ar-table td {
  padding: 4px 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  white-space: nowrap;
}
.ar-table tr:hover td {
  background: rgba(255, 255, 255, 0.03);
}
.ar-table .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.ar-table th.num {
  text-align: right;
}
.c-name {
  width: 32%;
}
.ar-name {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
}
.ar-name img,
.ar-noimg {
  width: 26px;
  height: 26px;
  border-radius: 5px;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.06);
}
.rar {
  padding: 0 6px;
  border-radius: 4px;
  font-size: var(--la-fs-xs);
  font-weight: 600;
}
.rar-1 {
  color: #c9d3dc;
}
.rar-2 {
  color: #f0c75e;
}
.rar-3 {
  color: #e7b6ff;
}
.rar.rar-1 {
  background: rgba(201, 211, 220, 0.1);
}
.rar.rar-2 {
  background: rgba(240, 199, 94, 0.12);
}
.rar.rar-3 {
  background: rgba(231, 182, 255, 0.12);
}
.good {
  color: var(--la-ok);
}
.bad {
  color: var(--la-bad);
}
.up {
  color: var(--la-ok);
}
.down {
  color: var(--la-bad);
}
.stage {
  color: var(--la-text-2);
}
</style>
