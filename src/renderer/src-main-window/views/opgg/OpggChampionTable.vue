<template>
  <div class="flex h-full flex-col">
    <NDataTable
      class="flex-1"
      flex-height
      :data="data"
      :columns="combinedColumns"
      :row-key="(item) => item.id"
      virtual-scroll
      :row-props="rowProps"
      :loading="isLoading && !data.length"
      size="small"
    >
      <template #loading>
        <div class="flex flex-col items-center gap-2">
          <NSpin size="small" />
          <NButton size="tiny" secondary @click="cancel">{{
            t('opgg.championTable.cancel')
          }}</NButton>
        </div>
      </template>
    </NDataTable>
  </div>
</template>

<script lang="tsx" setup>
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import ItemDisplay from '@renderer-shared/components/widgets/ItemDisplay.vue'
import { useGameResourceProvider } from '@renderer-shared/providers/game-resource'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import {
  type BoardRow,
  championClassTags,
  isLowSample,
  matchesClass,
  pinRows,
  rankChange,
  winRateGap
} from '@shared/haru/aram-hero-board'
import { useTranslation } from 'i18next-vue'
import {
  DataTableColumn,
  DataTableColumns,
  DataTableCreateRowProps,
  NButton,
  NDataTable,
  NSpin
} from 'naive-ui'
import { computed } from 'vue'

import { useChampionNameMatch } from '@main-window/composables/useChampionNameMatch'

import { championFilterText } from './champion-filter'
import { useOpgg } from './context'
import { useAramBoard } from './use-aram-board'
import { getTierRingColorClass, getTierTextColorClass } from './utils/theme'

const { t } = useTranslation()

const filterText = championFilterText

const lcs = useLeagueClientStore()
const resources = useGameResourceProvider()

// 1.6.60：英雄榜只剩大乱斗（mode 固定 aram，排位分路的分支去掉了）；行数据来自 useAramBoard（国服默认 / OP.GG 对照）
const { isLoading, cancel, setTab } = useOpgg()
const board = useAramBoard()
const {
  rows,
  source,
  prevRanks,
  lowSampleThreshold,
  classFilter,
  ownedOnly,
  owned,
  myRecord,
  pins
} = board

const otherLabel = computed(() => (source.value === 'tencent' ? '全球' : '国服'))
const pct = (r: number, d = 1) => `${(r * 100).toFixed(d)}%`

// 1.6.54：梯队用色块徽章；胜率 / 登场率带细条，表格不再一片同色数字
const tierBadge = (tier: number | null | undefined) => {
  if (tier === null || tier === undefined) return <span class="opacity-50">-</span>
  return (
    <span
      class={[
        'inline-block min-w-[30px] rounded bg-white/5 px-1.5 py-[1px] text-[12px] font-bold ring-1 ring-inset',
        getTierTextColorClass(tier),
        getTierRingColorClass(tier)
      ]}
    >
      {tier === 0 ? 'OP' : `T${tier}`}
    </span>
  )
}

const winColor = (r: number) =>
  r >= 0.53 ? 'bg-[#6fdc8c]' : r < 0.48 ? 'bg-[#ff7a7a]' : 'bg-white/45'
const winBarWidth = (r: number) => Math.max(4, Math.min(100, ((r - 0.44) / 0.14) * 100))
const maxPick = computed(() => Math.max(0.0001, ...rows.value.map((c) => c.pickRate || 0)))
const pickBarWidth = (r: number) => Math.max(4, Math.min(100, (r / maxPick.value) * 100))
const rateCell = (
  text: string,
  width: number,
  color: string,
  opts: { faded?: boolean; title?: string } = {}
) => (
  <div
    class={['mx-auto flex w-[104px] flex-col items-end gap-[3px]', opts.faded && 'opacity-45']}
    title={opts.title}
  >
    <span class="text-[13px] tabular-nums">{text}</span>
    <span class="block h-[3px] w-full overflow-hidden rounded bg-white/8">
      <span class={['block h-full rounded', color]} style={{ width: `${width}%` }} />
    </span>
  </div>
)

// 1.6.60：名次变化（和上个版本比，只有 OP.GG 有上版本数据）
const rankChangeTag = (row: BoardRow) => {
  if (source.value !== 'opgg' || !prevRanks.value) return null
  const c = rankChange(row.rank, prevRanks.value.get(row.id) ?? null)
  if (!c || (c.kind !== 'new' && c.n === 0)) return null
  if (c.kind === 'new') return <span class="text-[10px] font-semibold text-[#e9cf7f]">NEW</span>
  return (
    <span
      class={['text-[10px] tabular-nums', c.kind === 'up' ? 'text-[#6fdc8c]' : 'text-[#ff7a7a]']}
    >
      {c.kind === 'up' ? `↑${c.n}` : `↓${c.n}`}
    </span>
  )
}

const AUG_TIER_COLOR: Record<string, string> = {
  S: 'bg-[#ff9d2e] text-black',
  A: 'bg-[#b07cff] text-white',
  B: 'bg-[#3fa7ff] text-white',
  C: 'bg-[#8b8f99] text-white',
  D: 'bg-[#5b5e66] text-white'
}
const augName = (id: number) => lcs.gameData.augments?.[id]?.nameTRA || String(id)
const augIcon = (id: number) => resources.augments.display(id)?.iconPath ?? null

// 1.6.60：行内速览 —— 前 3 个海克斯（带评级）+ 核心三件套，看到这一行才去取（掌盟单英雄数据，主进程有缓存）
const quickCell = (id: number) => {
  const v = board.quickView(id)
  if (v === undefined) return <span class="text-[11px] opacity-30">…</span>
  if (v === null) return null
  return (
    <div class="flex items-center gap-2" onClick={(e: MouseEvent) => e.stopPropagation()}>
      <div class="flex items-center gap-1.5">
        {v.augments.map((a) => (
          <span
            class="relative inline-block size-[30px] shrink-0"
            title={`${augName(a.id)}（${a.tier} 级）`}
          >
            {augIcon(a.id) ? (
              <LcuImage class="size-[30px] rounded" src={augIcon(a.id)!} />
            ) : (
              <span class="block size-[30px] rounded bg-white/10" />
            )}
            <span
              class={[
                'absolute -right-1 -bottom-1 rounded-sm px-[3px] text-[10px] leading-[12px] font-bold',
                AUG_TIER_COLOR[a.tier] ?? AUG_TIER_COLOR.C
              ]}
            >
              {a.tier}
            </span>
          </span>
        ))}
      </div>
      {v.items.length > 0 && <span class="h-4 w-px bg-white/10" />}
      <div class="flex items-center gap-0.5">
        {v.items.map((i) => (
          <ItemDisplay size={30} itemId={i} />
        ))}
      </div>
    </div>
  )
}

const pinLabel = (id: number) => {
  const i = pins.value.indexOf(id)
  if (i === -1) return null
  return (
    <span class="shrink-0 rounded bg-(--la-gold)/20 px-1 text-[10px] text-[#e9cf7f]">
      {i === 0 ? '当前' : '替补'}
    </span>
  )
}

const isOwned = (id: number) => !owned.value || owned.value.has(id)

const columns: DataTableColumns<BoardRow> = [
  {
    title: '#',
    key: 'rank',
    align: 'center',
    className: 'text-[13px] dark:text-white/80 text-black/80',
    width: 50,
    render: (row, index) => (
      <div class="flex flex-col items-center leading-tight">
        <span>{row.rank || index + 1}</span>
        {rankChangeTag(row)}
      </div>
    )
  },
  {
    title: () => t('opgg.championTable.columns.champion'),
    key: 'name',
    align: 'left',
    className: 'text-[13px] dark:text-white/80 text-black/80',
    sorter: (a, b) => {
      const aName = lcs.gameData.championName(a.id)
      const bName = lcs.gameData.championName(b.id)
      if (aName && bName) return aName.localeCompare(bName)
      return a.id - b.id
    },
    render: (row) => {
      const tags = championClassTags(lcs.gameData.champions[row.id]?.roles)
      const ownedRow = isOwned(row.id)
      return (
        <div class="flex items-center gap-3 overflow-hidden">
          <div
            class={['flex w-[180px] shrink-0 items-center', !ownedRow && 'opacity-40 grayscale']}
            title={ownedRow ? undefined : '没有这个英雄'}
          >
            <ChampionIcon class="size-8! shrink-0 overflow-hidden rounded-md" championId={row.id} />
            <div class="ml-2.5 flex min-w-0 flex-col">
              <div class="flex min-w-0 items-center gap-1">
                <span class="truncate text-left text-[13.5px] font-medium text-black/85 dark:text-white/90">
                  {lcs.gameData.championName(row.id)}
                </span>
                {pinLabel(row.id)}
              </div>
              {tags.length > 0 && (
                <div class="flex gap-1 text-[10.5px] leading-tight opacity-55">
                  {tags.map((tg) => (
                    <span>{tg.label}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div class="min-w-0 flex-1 overflow-hidden">{quickCell(row.id)}</div>
        </div>
      )
    }
  },
  {
    title: () => t('opgg.championTable.columns.tier'),
    key: 'tier',
    align: 'center',
    width: 76,
    className: 'text-[13px] dark:text-white/80 text-black/80',
    sorter: (a, b) => (b.tier ?? Infinity) - (a.tier ?? Infinity),
    render: (row) => tierBadge(row.tier)
  },
  {
    title: () => t('opgg.championTable.columns.winRate'),
    key: 'winRate',
    align: 'center',
    width: 130,
    className: 'text-[13px] dark:text-white/80 text-black/80',
    sorter: (a, b) => (a.winRate || 0) - (b.winRate || 0),
    render: (row) => {
      if (row.winRate === null) return '-'
      // 1.6.60：登场率太低的胜率不可靠：淡化 + 「≈」
      const low = isLowSample(row.pickRate, lowSampleThreshold.value)
      const gap = winRateGap(row.winRate, row.altWinRate)
      return (
        <div class="flex flex-col items-center gap-[2px]">
          {rateCell(
            `${low ? '≈' : ''}${pct(row.winRate, 2)}`,
            winBarWidth(row.winRate),
            winColor(row.winRate),
            { faded: low, title: low ? '登场率低，样本少，胜率仅供参考' : undefined }
          )}
          {row.altWinRate !== null && (
            <span
              class={[
                'w-[104px] text-right text-[10.5px] tabular-nums',
                gap !== null ? 'text-[#f0b54a]' : 'opacity-45'
              ]}
              title={
                gap !== null
                  ? `${source.value === 'tencent' ? '国服' : '全球'}比${otherLabel.value}${gap > 0 ? '高' : '低'} ${(Math.abs(gap) * 100).toFixed(1)} 个百分点`
                  : undefined
              }
            >
              {`${otherLabel.value} ${pct(row.altWinRate)}${gap !== null ? ' !' : ''}`}
            </span>
          )}
        </div>
      )
    }
  },
  {
    title: () => t('opgg.championTable.columns.pickRate'),
    key: 'pickRate',
    align: 'center',
    width: 130,
    sorter: (a, b) => (a.pickRate || 0) - (b.pickRate || 0),
    className: 'text-[13px] dark:text-white/80 text-black/80',
    render: (row) => {
      if (row.pickRate === null) return '-'
      return rateCell(pct(row.pickRate, 2), pickBarWidth(row.pickRate), 'bg-(--la-gold)/70')
    }
  }
]

// 1.6.60：我的大乱斗战绩（本地最近 200 局）
const myColumn: DataTableColumn<BoardRow> = {
  title: '我的',
  key: 'mine',
  align: 'center',
  width: 84,
  className: 'text-[12px] dark:text-white/80 text-black/80',
  sorter: (a, b) =>
    (myRecord.value?.get(a.id)?.games ?? 0) - (myRecord.value?.get(b.id)?.games ?? 0),
  render: (row) => {
    const r = myRecord.value?.get(row.id)
    if (!r) return <span class="opacity-30">-</span>
    const wr = r.wins / r.games
    return (
      <div
        class="flex flex-col items-center leading-tight"
        title={`最近大乱斗 ${r.games} 局 ${r.wins} 胜`}
      >
        <span
          class={[
            'tabular-nums',
            r.games >= 3 && (wr >= 0.55 ? 'text-[#6fdc8c]' : wr < 0.45 ? 'text-[#ff7a7a]' : '')
          ]}
        >
          {pct(wr, 0)}
        </span>
        <span class="text-[10.5px] opacity-50">{`${r.games} 局`}</span>
      </div>
    )
  }
}

const combinedColumns = computed(() => {
  if (!myRecord.value?.size) return columns
  return [...columns.slice(0, 4), myColumn, ...columns.slice(4)]
})

const { match } = useChampionNameMatch()

const data = computed(() => {
  const list = rows.value.filter((row) => {
    if (
      filterText.value !== '' &&
      !match(filterText.value, lcs.gameData.championName(row.id), row.id)
    )
      return false
    if (!matchesClass(lcs.gameData.champions[row.id]?.roles, classFilter.value)) return false
    if (ownedOnly.value && owned.value && !owned.value.has(row.id)) return false
    return true
  })
  // 1.6.60：选人时当前英雄 + 替补席置顶
  return pinRows(list, pins.value)
})

const rowProps: DataTableCreateRowProps<BoardRow> = (row) => {
  return {
    onClick: () => {
      setTab('champion', row.id)
    },
    class: ['cursor-pointer', pins.value.includes(row.id) && 'aram-board-pinned']
  }
}
</script>

<style scoped>
:deep(.aram-board-pinned td) {
  background-color: rgba(200, 170, 110, 0.08) !important;
}
</style>
