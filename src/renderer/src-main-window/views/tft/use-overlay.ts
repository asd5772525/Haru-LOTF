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

  /** 1.6.42：新设一个小窗阵容时，原来的主阵容挪到第二个钉位（同名不挪） */
  const pinPrevious = async (nextName: string) => {
    const cur = store.settings.lineup
    if (cur && cur.name !== nextName) {
      const { images: _i, ...rest } = cur
      await wm.tftOverlayWindow.setLineup2(rest)
    } else if (store.settings.lineup2?.name === nextName) {
      await wm.tftOverlayWindow.setLineup2(null)
    }
  }

  const setOverlay = async (lineup: TftLineup, extra: { code?: string } = {}) => {
    const snapshot = buildOverlayLineup(lineup, chessById.value, equipByKey.value)
    await pinPrevious(snapshot.name)
    await wm.tftOverlayWindow.setLineup({ ...snapshot, ...extra })
    return true
  }

  /** 我的阵容只有英雄列表（和可选图片）：包装成只有成型阶段的阵容，图片在小窗展开时显示 */
  const setOverlayFromHeroes = async (
    name: string,
    heroIds: string[],
    images: string[] = [],
    extra: { code?: string } = {}
  ) => {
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
    // 小窗只放前两张，缩到 1600 像素（够放大看清，又不至于设置文件过大）
    const small: string[] = []
    for (const src of images.slice(0, 2)) {
      try {
        small.push(await shrinkDataUrl(src, 1600, 0.85))
      } catch {
        small.push(src)
      }
    }
    await pinPrevious(snapshot.name)
    await wm.tftOverlayWindow.setLineup({ ...snapshot, images: small, ...extra })
    // 有阵容图时切到展开模式（更大的窗口），图才看得清
    if (small.length && !store.settings.expanded) await wm.tftOverlayWindow.setExpanded(true)
    return true
  }

  const isOverlay = (name: string) => store.settings.lineup?.name === name

  return { setOverlay, setOverlayFromHeroes, isOverlay, overlayStore: store, wm }
}
