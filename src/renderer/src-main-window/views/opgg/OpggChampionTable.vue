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
      :loading="isLoading"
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
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { OpggChampionItem } from '@shared/types/opgg'
import { useMediaQuery } from '@vueuse/core'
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
import { getTierRingColorClass, getTierTextColorClass } from './utils/theme'

const { t } = useTranslation()

const filterText = championFilterText

const lcs = useLeagueClientStore()

const { mode, position, champions, isLoading, cancel, setTab } = useOpgg()

// 1.6.54：梯队用色块徽章；胜率 / 登场率带细条，表格不再一片同色数字
const tierBadge = (tier: number | null | undefined, text: string) => {
  if (text === '-') return <span class="opacity-50">-</span>
  return (
    <span
      class={[
        'inline-block min-w-[30px] rounded px-1.5 py-[1px] text-[12px] font-bold ring-1 ring-inset bg-white/5',
        getTierTextColorClass(tier),
        getTierRingColorClass(tier)
      ]}
    >
      {text === 'OP' ? 'OP' : `T${text}`}
    </span>
  )
}

const winColor = (r: number) => (r >= 0.53 ? 'bg-[#6fdc8c]' : r < 0.48 ? 'bg-[#ff7a7a]' : 'bg-white/45')
const winBarWidth = (r: number) => Math.max(4, Math.min(100, ((r - 0.44) / 0.14) * 100))
const maxPick = computed(() =>
  Math.max(0.0001, ...(champions.value?.data ?? []).map((c) => c.average_stats?.pick_rate || 0))
)
const pickBarWidth = (r: number) => Math.max(4, Math.min(100, (r / maxPick.value) * 100))
const rateCell = (r: number, width: number, color: string) => (
  <div class="mx-auto flex w-[104px] flex-col items-end gap-[3px]">
    <span class="text-[13px] tabular-nums">{`${(r * 100).toFixed(2)}%`}</span>
    <span class="block h-[3px] w-full overflow-hidden rounded bg-white/8">
      <span class={['block h-full rounded', color]} style={{ width: `${width}%` }} />
    </span>
  </div>
)

const columns: DataTableColumns<OpggChampionItem> = [
  {
    title: '#',
    key: 'rank',
    align: 'center',
    className: 'text-[13px] dark:text-white/80 text-black/80',
    width: 46,
    render: (row, index) => {
      if (mode.value === 'ranked' && position.value !== 'none') {
        const positionData = row.positions?.find(
          (p) => p.name.toUpperCase() === position.value?.toUpperCase()
        )
        return positionData?.stats?.tier_data?.rank || index + 1
      }

      return row.average_stats?.rank || index + 1
    }
  },
  {
    title: () => t('opgg.championTable.columns.champion'),
    key: 'name',
    align: 'left',
    className: 'text-[13px] dark:text-white/80 text-black/80',
    sorter: (a, b) => {
      const aName = lcs.gameData.championName(a.id)
      const bName = lcs.gameData.championName(b.id)

      if (aName && bName) {
        return aName.localeCompare(bName)
      }

      return a.id - b.id
    },
    render: (row) => {
      return (
        <div class="flex items-center overflow-hidden">
          <ChampionIcon round class="size-8! shrink-0" championId={row.id} />
          <div class="ml-2.5 min-w-0 truncate text-left text-[13.5px] font-medium text-black/85 dark:text-white/90">
            {lcs.gameData.championName(row.id)}
          </div>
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
    sorter: (a, b) => {
      return (b.average_stats?.tier || Infinity) - (a.average_stats?.tier || Infinity)
    },
    render: (row) => {
      if (mode.value === 'ranked' && position.value !== 'none') {
        const positionData = row.positions?.find(
          (p) => p.name.toUpperCase() === position.value?.toUpperCase()
        )

        let tierText: string
        if (positionData === undefined || positionData === null) {
          tierText = '-'
        } else if (positionData.stats?.tier_data?.tier === 0) {
          tierText = 'OP'
        } else if (positionData.stats?.tier_data?.tier) {
          tierText = positionData.stats?.tier_data?.tier.toString()
        } else {
          tierText = '-'
        }

        return tierBadge(positionData?.stats?.tier_data?.tier, tierText)
      }

      let tierText: string
      if (!row.average_stats) {
        tierText = '-'
      } else if (row.average_stats.tier === 0) {
        tierText = 'OP'
      } else if (row.average_stats.tier) {
        tierText = row.average_stats.tier.toString()
      } else {
        tierText = '-'
      }

      return tierBadge(row.average_stats?.tier, tierText)
    }
  },
  {
    title: () => t('opgg.championTable.columns.winRate'),
    key: 'winRate',
    align: 'center',
    width: 130,
    className: 'text-[13px] dark:text-white/80 text-black/80',
    sorter: (a, b) => {
      if (mode.value === 'ranked') {
        const aPosition = a.positions?.find(
          (p) => p.name.toUpperCase() === position.value?.toUpperCase()
        )
        const bPosition = b.positions?.find(
          (p) => p.name.toUpperCase() === position.value?.toUpperCase()
        )

        return (aPosition?.stats?.win_rate || 0) - (bPosition?.stats?.win_rate || 0)
      }

      if (mode.value === 'arena') {
        return (
          (a.average_stats?.win || 0) / (a.average_stats?.play || 1) -
          (b.average_stats?.win || 0) / (b.average_stats?.play || 1)
        )
      } else {
        return (a.average_stats?.win_rate || 0) - (b.average_stats?.win_rate || 0)
      }
    },
    render: (row) => {
      if (mode.value === 'ranked' && position.value !== 'none') {
        const positionData = row.positions?.find(
          (p) => p.name.toUpperCase() === position.value?.toUpperCase()
        )

        if (!positionData) {
          return '-'
        }

        return `${(positionData.stats?.win_rate * 100 || 0).toFixed(2)}%`
      }

      if (!row.average_stats) {
        return '-'
      }

      if (row.average_stats.win_rate) {
        return rateCell(row.average_stats.win_rate, winBarWidth(row.average_stats.win_rate), winColor(row.average_stats.win_rate))
      }

      if (mode.value === 'arena' && row.average_stats.win && row.average_stats.play) {
        return `${((row.average_stats.win / row.average_stats.play) * 100).toFixed(2)}%`
      }

      return '-'
    }
  },
  {
    title: () => t('opgg.championTable.columns.pickRate'),
    key: 'pickRate',
    align: 'center',
    width: 130,
    sorter: (a, b) => {
      if (mode.value === 'ranked' && position.value !== 'none') {
        const aPosition = a.positions?.find(
          (p) => p.name.toUpperCase() === position.value?.toUpperCase()
        )
        const bPosition = b.positions?.find(
          (p) => p.name.toUpperCase() === position.value?.toUpperCase()
        )

        return (aPosition?.stats.pick_rate || 0) - (bPosition?.stats.pick_rate || 0)
      }

      return (a.average_stats?.pick_rate || 0) - (b.average_stats?.pick_rate || 0)
    },
    className: 'text-[13px] dark:text-white/80 text-black/80',
    render: (row) => {
      if (mode.value === 'ranked' && position.value !== 'none') {
        const positionData = row.positions?.find(
          (p) => p.name.toUpperCase() === position.value?.toUpperCase()
        )

        if (!positionData) {
          return '-'
        }

        return `${(positionData.stats?.pick_rate * 100 || 0).toFixed(2)}%`
      }

      if (!row.average_stats) {
        return '-'
      }

      return rateCell(row.average_stats.pick_rate, pickBarWidth(row.average_stats.pick_rate), 'bg-[#d4af37]/70')
    }
  }
]

const countersColumn: DataTableColumn<OpggChampionItem> = {
  title: () => t('opgg.championTable.columns.counter'),
  key: 'counters',
  align: 'center',
  width: 90,
  className: 'text-[13px] dark:text-white/80 text-black/80',
  render: (row) => {
    if (mode.value === 'ranked' && position.value !== 'none') {
      const positionData = row.positions?.find(
        (p) => p.name.toUpperCase() === position.value?.toUpperCase()
      )

      if (!positionData || !positionData.counters || !positionData.counters.length) {
        return '-'
      }

      return (
        <div class="flex items-center justify-center gap-0.5">
          {positionData.counters.slice(0, 3).map((c) => (
            <ChampionIcon round class="size-[18px]!" championId={c.champion_id} />
          ))}
        </div>
      )
    }

    return '-'
  }
}

const banRateColumn: DataTableColumn<OpggChampionItem> = {
  title: () => t('opgg.championTable.columns.banRate'),
  key: 'banRate',
  align: 'center',
  width: 86,
  sorter: (a, b) => {
    if (mode.value === 'ranked' && position.value !== 'none') {
      const aPosition = a.positions?.find(
        (p) => p.name.toUpperCase() === position.value?.toUpperCase()
      )
      const bPosition = b.positions?.find(
        (p) => p.name.toUpperCase() === position.value?.toUpperCase()
      )

      return (aPosition?.stats.ban_rate || 0) - (bPosition?.stats.ban_rate || 0)
    }

    return (a.average_stats?.ban_rate || 0) - (b.average_stats?.ban_rate || 0)
  },
  className: 'text-[13px] dark:text-white/80 text-black/80',
  render: (row) => {
    if (mode.value === 'ranked' && position.value !== 'none') {
      const positionData = row.positions?.find(
        (p) => p.name.toUpperCase() === position.value?.toUpperCase()
      )

      if (!positionData || !positionData.stats || positionData.stats.ban_rate === null) {
        return '-'
      }

      return `${(positionData.stats?.ban_rate * 100 || 0).toFixed(2)}%`
    }

    if (!row.average_stats || row.average_stats.ban_rate === null) {
      return '-'
    }

    return `${(row.average_stats.ban_rate * 100).toFixed(2)}%`
  }
}

const isLargeEnoughToShow = useMediaQuery('(min-width: 520px)')
const isSuperLargeEnoughToShow = useMediaQuery('(min-width: 600px)')

// 1.6.49：整列都是「-」就不显示（大乱斗没有禁用率 / 劣势对位）
const hasBanRate = computed(() =>
  (champions.value?.data ?? []).some((c) =>
    mode.value === 'ranked' && position.value !== 'none'
      ? c.positions?.some((p) => typeof p.stats?.ban_rate === 'number')
      : typeof c.average_stats?.ban_rate === 'number'
  )
)
const hasCounters = computed(
  () =>
    mode.value === 'ranked' &&
    position.value !== 'none' &&
    (champions.value?.data ?? []).some((c) => c.positions?.some((p) => p.counters?.length))
)

const combinedColumns = computed(() => {
  const extra: DataTableColumn<OpggChampionItem>[] = []
  if (isSuperLargeEnoughToShow.value && hasBanRate.value) extra.push(banRateColumn)
  if (isLargeEnoughToShow.value && hasCounters.value) extra.push(countersColumn)
  return [...columns, ...extra]
})

const { match } = useChampionNameMatch()

const data = computed(() => {
  if (!champions.value) {
    return []
  }

  const { data } = champions.value

  // 排位数据按照位置的 tier 排序
  if (mode.value === 'ranked' && position.value !== 'none') {
    const arr: OpggChampionItem[] = []

    for (const c of data) {
      if (!c.positions) {
        continue
      }

      for (const p of c.positions) {
        if (p.name.toUpperCase() === position.value?.toUpperCase()) {
          arr.push(c)
          break
        }
      }
    }

    return arr
      .toSorted((a, b) => {
        const aPosition = a.positions?.find(
          (p) => p.name.toUpperCase() === position.value?.toUpperCase()
        )
        const bPosition = b.positions?.find(
          (p) => p.name.toUpperCase() === position.value?.toUpperCase()
        )

        return (
          (aPosition?.stats?.tier_data?.rank || Infinity) -
          (bPosition?.stats?.tier_data?.rank || Infinity)
        )
      })
      .filter((value) => {
        if (filterText.value === '') {
          return true
        }

        return match(filterText.value, lcs.gameData.championName(value.id), value.id)
      })
  }

  return data
    .toSorted((a, b) => {
      return (a.average_stats?.rank || Infinity) - (b.average_stats?.rank || Infinity)
    })
    .filter((value) => {
      if (filterText.value === '') {
        return true
      }

      return match(filterText.value, lcs.gameData.championName(value.id), value.id)
    })
})

const rowProps: DataTableCreateRowProps<OpggChampionItem> = (row) => {
  return {
    onClick: () => {
      setTab('champion', row.id)
    },
    class: 'cursor-pointer'
  }
}
</script>
