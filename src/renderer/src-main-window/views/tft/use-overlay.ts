import { useInstance } from '@renderer-shared/shards'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import { buildOverlayLineup } from '@shared/tft/lineup-insights'
import type { TftLineup } from '@shared/tft/tencent-data'

import { compressImage, dataUrlToBlob } from './use-my-lineups'
import { useTftData } from './use-tft-data'

async function shrinkDataUrl(src: string, maxSide: number, quality: number) {
  if (!src.startsWith('data:')) return src
  return compressImage(dataUrlToBlob(src), maxSide, quality)
}

/** 「设为小窗阵容」：把阵容快照写给置顶小窗（小窗只显示，不读游戏） */
export function useOverlay() {
  const wm = useInstance(WindowManagerRenderer)
  const store = useTftOverlayWindowStore()
  const { chessById, equipByKey } = useTftData()

  const setOverlay = async (lineup: TftLineup) => {
    const snapshot = buildOverlayLineup(lineup, chessById.value, equipByKey.value)
    await wm.tftOverlayWindow.setLineup(snapshot)
    return true
  }

  /** 我的阵容只有英雄列表（和可选图片）：包装成只有成型阶段的阵容，图片在小窗展开时显示 */
  const setOverlayFromHeroes = async (name: string, heroIds: string[], images: string[] = []) => {
    const snapshot = buildOverlayLineup({
      id: `mine:${name}`,
      name,
      quality: '',
      heroes: heroIds.map((heroId) => ({ heroId, equipment: [], star: 1, location: '' })),
      coreHeroIds: [],
      earlyHeroes: [],
      midHeroes: [],
      needLevel: null,
      dTimeInfo: ''
    } as unknown as TftLineup, chessById.value, equipByKey.value)
    // 小窗只放前两张，并缩到 1000 像素宽，避免设置文件过大、小窗加载慢
    const small: string[] = []
    for (const src of images.slice(0, 2)) {
      try {
        small.push(await shrinkDataUrl(src, 1000, 0.82))
      } catch {
        small.push(src)
      }
    }
    await wm.tftOverlayWindow.setLineup({ ...snapshot, images: small })
    return true
  }

  const isOverlay = (name: string) => store.settings.lineup?.name === name

  return { setOverlay, setOverlayFromHeroes, isOverlay, overlayStore: store, wm }
}
