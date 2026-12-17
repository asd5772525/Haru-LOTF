import { effectScope, ref, watch } from 'vue'

import { useTftData } from './use-tft-data'

/**
 * 版本更新后的上榜 / 下榜变化：按版本记住上一版的阵容名单（localStorage tft-lineup-seen-v1，键名不变）。
 * 1.6.36 从 LineupRanking 搬出来，阵容行的「新上榜」和「数据状态」浮层共用。
 */
const SEEN_KEY = 'tft-lineup-seen-v1'
export interface SeenState {
  version: string
  names: string[]
  newNames: string[]
  droppedNames: string[]
}

const read = (): SeenState | null => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || 'null')
  } catch {
    return null
  }
}

const seen = ref<SeenState | null>(read())
let started = false

export function useLineupSeen() {
  if (!started) {
    started = true
    // 独立作用域：不随某个组件卸载而停
    effectScope(true).run(() => {
      const { lineups, meta, fromCache } = useTftData()
      watch(
        [lineups, meta, fromCache],
        ([list, m, cached]) => {
          if (!list.length || !m?.version || cached) return
          const names = [...new Set(list.map((l) => l.name))]
          const prev = seen.value
          if (prev && prev.version === m.version) {
            if (names.join('|') === prev.names.join('|')) return
            // 同版本内腾讯调整了阵容：并入新增
            const add = names.filter((n) => !prev.names.includes(n))
            seen.value = { ...prev, names, newNames: [...new Set([...prev.newNames, ...add])] }
          } else if (prev) {
            seen.value = {
              version: m.version,
              names,
              newNames: names.filter((n) => !prev.names.includes(n)),
              droppedNames: prev.names.filter((n) => !names.includes(n))
            }
          } else {
            seen.value = { version: m.version, names, newNames: [], droppedNames: [] }
          }
          try {
            localStorage.setItem(SEEN_KEY, JSON.stringify(seen.value))
          } catch {
            // ignore
          }
        },
        { immediate: true }
      )
    })
  }
  const isNewLineup = (l: { name: string }) => !!seen.value?.newNames.includes(l.name)
  return { seen, isNewLineup }
}
