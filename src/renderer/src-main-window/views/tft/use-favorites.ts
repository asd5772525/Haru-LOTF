import type { TftLineup } from '@shared/tft/tencent-data'
import { reactive } from 'vue'

/**
 * 阵容收藏（模块级单例，阵容排行和云顶首页共用一份）
 * 按阵容 ID 和名称记录，腾讯更新阵容 ID 后仍能按名称认出来；
 * 同时保存英雄快照，阵容下榜后仍能一键复制阵容码
 */
const FAVORITES_KEY = 'tft-lineup-favorites-v1'
const SNAPSHOT_KEY = 'tft-lineup-favorite-snapshots-v1'

export interface FavoriteSnapshot {
  name: string
  heroIds: string[]
  quality: string
  savedAt: number
}

const readJson = <T>(key: string, fallback: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    return v ?? fallback
  } catch {
    return fallback
  }
}

const favorites = reactive(
  new Set<string>(
    readJson<unknown[]>(FAVORITES_KEY, []).filter((x) => typeof x === 'string') as string[]
  )
)
const snapshots = reactive(
  new Map<string, FavoriteSnapshot>(
    Object.entries(readJson<Record<string, FavoriteSnapshot>>(SNAPSHOT_KEY, {}))
  )
)

const save = () => {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]))
  localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(Object.fromEntries(snapshots)))
}

const isFavorite = (l: TftLineup) => favorites.has(`id:${l.id}`) || favorites.has(`name:${l.name}`)

const toggleFavorite = (l: TftLineup) => {
  if (isFavorite(l)) {
    favorites.delete(`id:${l.id}`)
    favorites.delete(`name:${l.name}`)
    snapshots.delete(l.name)
  } else {
    favorites.add(`id:${l.id}`)
    favorites.add(`name:${l.name}`)
    snapshots.set(l.name, {
      name: l.name,
      heroIds: l.heroes.map((h) => h.heroId),
      quality: l.quality,
      savedAt: Date.now()
    })
  }
  save()
}

const removeSnapshot = (name: string) => {
  snapshots.delete(name)
  favorites.delete(`name:${name}`)
  save()
}

export function useFavorites() {
  return { favorites, snapshots, isFavorite, toggleFavorite, removeSnapshot, save }
}
