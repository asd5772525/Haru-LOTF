import { useLocalStorage } from '@vueuse/core'

/** 相同阵容码的阵容自动折叠成一张卡（设置 → 云顶 → 阵容；默认开）。只影响显示，不删除任何阵容。 */
export const collapseSameCode = useLocalStorage<boolean>('haru-tft-collapse-same-code-v1', true)
