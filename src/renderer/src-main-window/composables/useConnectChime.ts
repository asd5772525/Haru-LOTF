import connectSoundUrl from '@renderer-shared/assets/sound/haru-connect.ogg'
import { CHIME_ANY_GAP_MS, type ChimeGate, newChimeGate, stepChimeGate } from '@shared/haru/connect-chime'
import { watch } from 'vue'

import { connectSoundEnabled, connectSoundVolume, tftAcceptSoundEnabled } from './haru-prefs'

/** 两个客户端差不多同时连上时只响一次（比 3.9 s 的音效长，不会打断重播） */
const ANY_GAP_MS = CHIME_ANY_GAP_MS
let lastAnyAt = 0
let audio: HTMLAudioElement | null = null

/** 播放「连接成功」音效；force = 试听（不看开关和间隔） */
export function playConnectSound(force = false) {
  const now = Date.now()
  if (!force && now - lastAnyAt < ANY_GAP_MS) return
  lastAnyAt = now
  try {
    if (!audio) audio = new Audio(connectSoundUrl)
    audio.volume = Math.min(1, Math.max(0, Number(connectSoundVolume.value) || 0))
    audio.currentTime = 0
    void audio.play().catch(() => {})
  } catch {
    // 没有音频设备等：忽略
  }
}

/**
 * 连接成功音效：英雄联盟客户端（LCU）连上、云顶客户端打开时各响一次（断线快速重连不重复响）。
 * 只在主窗口调用一次（顶栏）。
 */
export function useConnectChime(sources: { lcu: () => boolean; tft: () => boolean }) {
  const gates: Record<'lcu' | 'tft', ChimeGate> = { lcu: newChimeGate(), tft: newChimeGate() }
  const step = (key: 'lcu' | 'tft', connected: boolean) => {
    const r = stepChimeGate(gates[key], connected, Date.now())
    gates[key] = r.gate
    if (r.play && connectSoundEnabled.value) playConnectSound()
  }
  watch(sources.lcu, (v) => step('lcu', !!v), { immediate: true })
  watch(sources.tft, (v) => step('tft', !!v), { immediate: true })
}

/** 云顶自动接受成功（可选，默认关） */
export function onTftAcceptedSound() {
  if (tftAcceptSoundEnabled.value) playConnectSound(true)
}

