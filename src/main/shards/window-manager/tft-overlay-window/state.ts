import type { AramOverlayAugments } from '@shared/haru/aram-build'
import type { AramOverlayBench } from '@shared/haru/aram-bench-overlay'
import type { OverlayLineup } from '@shared/tft/lineup-insights'
import { Rectangle } from 'electron'
import { makeAutoObservable, observable } from 'mobx'

/** 默认快捷键：Alt + Shift + T（Akari 快捷键写法：修饰键按读取顺序排列） */
export const TFT_OVERLAY_DEFAULT_SHORTCUT = 'LeftShift+LeftAlt+T'
/** 切换小窗阵容（收藏 + 我的阵容）：Alt + Shift + ← / → */
export const TFT_OVERLAY_PREV_SHORTCUT = 'LeftShift+LeftAlt+LeftArrow'
export const TFT_OVERLAY_NEXT_SHORTCUT = 'LeftShift+LeftAlt+RightArrow'

export class TftOverlayWindowSettings {
  pinned: boolean = true

  opacity: number = 0.9

  /** 快捷键开关小窗 */
  showShortcut: string | null = TFT_OVERLAY_DEFAULT_SHORTCUT

  /** 进入云顶对局时自动显示小窗，对局结束自动隐藏 */
  autoShowInTft: boolean = true

  /** 鼠标穿透：开启后点击会落到下面的游戏里 */
  clickThrough: boolean = false

  /** 展开模式：显示过渡阵容、运营思路、阵容图；收起就是只看成型阵容的小窗 */
  expanded: boolean = false

  /** 两种模式各自记住的窗口大小 */
  collapsedSize: { width: number; height: number } | null = null
  expandedSize: { width: number; height: number } | null = null

  /** 小窗显示的阵容快照（由主窗口「设为小窗阵容」写入） */
  lineup: OverlayLineup | null = null

  /** 快捷键切换阵容 */
  prevLineupShortcut: string | null = TFT_OVERLAY_PREV_SHORTCUT
  nextLineupShortcut: string | null = TFT_OVERLAY_NEXT_SHORTCUT

  /**
   * 1.6.42 小窗 B：第二个钉住的阵容（设新的小窗阵容时，原来的自动挪到这里）。
   * 小窗里两个圆点切换看哪个；散件推荐两个阵容一起算。
   */
  lineup2: OverlayLineup | null = null

  /** 1.6.42：小窗布局版本。旧版本记住的窗口大小（360×260 / 560×760）在升级时作废 */
  layoutRev: number = 0

  /** 可切换的阵容（收藏 + 我的阵容，主窗口写入；不含图片） */
  cycle: OverlayLineup[] = []

  /**
   * 1.6.38：大乱斗推荐海克斯快照（主窗口在选人确定英雄后写入，离开对局后清空）。
   * 不为空时小窗显示海克斯而不是云顶阵容；大乱斗对局开始时自动打开小窗。
   */
  aramAugments: AramOverlayAugments | null = null

  /** 1.6.46：大乱斗选人时的替补席胜率快照（选人阶段写入，离开选人清空；优先于海克斯显示） */
  aramBench: AramOverlayBench | null = null

  constructor() {
    makeAutoObservable(this, {
      lineup: observable.ref,
      lineup2: observable.ref,
      cycle: observable.ref,
      aramAugments: observable.ref,
      aramBench: observable.ref
    })
  }
}

export class TftOverlayWindowState {
  status: 'normal' | 'maximized' | 'minimized' = 'normal'

  focus: 'focused' | 'blurred' = 'blurred'

  ready: boolean = false

  show: boolean = false

  trackedBounds: Rectangle | null = null

  /** 快捷键实际用哪种方式注册：akari（管理员 + 原生钩子）/ electron（系统热键）/ none */
  shortcutBackend: 'akari' | 'electron' | 'none' = 'none'

  setShortcutBackend(b: 'akari' | 'electron' | 'none') {
    this.shortcutBackend = b
  }

  constructor() {
    makeAutoObservable(this, { trackedBounds: observable.ref })
  }
}
