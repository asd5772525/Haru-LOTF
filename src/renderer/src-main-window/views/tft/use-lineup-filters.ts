import type { QualityFilter } from '@shared/tft/lineup-filter'
import { ref } from 'vue'

/**
 * 阵容页筛选（1.6.36）：工具条在 LineupsPage，列表在 LineupRanking，两边共用这一份。
 * 只在本次运行里记住（和以前一样不写 localStorage）。「隐藏旧版本」仍是 use-lineup-freshness 里持久化的那个。
 */
export const lineupKeyword = ref('')
export const lineupQuality = ref<QualityFilter>('all')
export const lineupHeroFilter = ref<string | null>(null)
export const lineupAuthorFilter = ref<string | null>(null)
export const lineupOnlyFavorites = ref(false)
