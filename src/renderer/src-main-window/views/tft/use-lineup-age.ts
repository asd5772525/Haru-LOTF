import {
  LINEUP_MAX_AGE_OPTIONS,
  type LineupMaxAgeDays,
  maxAgeLabel,
  normalizeMaxAge
} from '@shared/tft/lineup-freshness'
import { useLocalStorage } from '@vueuse/core'
import { computed } from 'vue'

/**
 * 「只收近 N 天的阵容」设置（默认 7 天；3 / 7 / 14 / 不限）。
 * 腾讯阵容按 update_time、公众号文章按发布时间；超出的在获取 / 导入时直接丢掉。
 * 设置→应用、阵容页、我的阵容共用这一份。
 */
const raw = useLocalStorage<number>('haru-lineup-max-age-v1', 7)

export const lineupMaxAge = computed<LineupMaxAgeDays>({
  get: () => normalizeMaxAge(raw.value),
  set: (v) => (raw.value = normalizeMaxAge(v))
})

export const lineupMaxAgeOptions = LINEUP_MAX_AGE_OPTIONS.map((d) => ({
  label: d ? `只收近 ${d} 天` : '不限时间',
  value: d
}))

export { maxAgeLabel }
