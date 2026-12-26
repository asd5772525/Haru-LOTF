import type { GameHint } from '@shared/haru/game-hint'
import { Rectangle } from 'electron'
import { makeAutoObservable, observable } from 'mobx'

/** 1.6.65：对局内提示小卡片（阵亡时出现，鼠标穿透） */
export class GameHintWindowSettings {
  /** 总开关，默认开（只在阵亡时出现，不打扰操作） */
  enabled: boolean = true

  pinned: boolean = true

  opacity: number = 1

  /** 显示哪些行 */
  showThreat: boolean = true
  showAntiHeal: boolean = true
  showEvent: boolean = true

  setEnabled(v: boolean) {
    this.enabled = v
  }

  setPinned(v: boolean) {
    this.pinned = v
  }

  setOpacity(v: number) {
    this.opacity = v
  }

  constructor() {
    makeAutoObservable(this)
  }
}

export class GameHintWindowState {
  status: 'normal' | 'maximized' | 'minimized' = 'normal'

  focus: 'focused' | 'blurred' = 'blurred'

  ready: boolean = false

  show: boolean = false

  trackedBounds: Rectangle | null = null

  /** 当前要显示的卡片；null = 不显示 */
  hint: GameHint | null = null

  /** 是不是设置里点的预览 */
  preview: boolean = false

  setStatus(status: 'normal' | 'maximized' | 'minimized') {
    this.status = status
  }

  setReady(ready: boolean) {
    this.ready = ready
  }

  setShow(show: boolean) {
    this.show = show
  }

  setTrackedBounds(bounds: Rectangle | null) {
    this.trackedBounds = bounds
  }

  setHint(hint: GameHint | null, preview = false) {
    this.hint = hint
    this.preview = preview
  }

  constructor() {
    makeAutoObservable(this, {
      trackedBounds: observable.ref,
      hint: observable.ref
    })
  }
}
