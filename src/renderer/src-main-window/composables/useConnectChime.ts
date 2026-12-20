import acceptSoundUrl from '@renderer-shared/assets/sound/haru-accepted.ogg'
import connectSoundUrl from '@renderer-shared/assets/sound/haru-connect.ogg'
import praiseSoundUrl from '@renderer-shared/assets/sound/haru-praise.ogg'
import updateSoundUrl from '@renderer-shared/assets/sound/haru-update-available.ogg'
import { type ChimeGate, newChimeGate, stepChimeGate } from '@shared/haru/connect-chime'
import {
  type VoiceCue,
  createCueQueue,
  isAutoAcceptSuccess,
  launchCues,
  shouldAnnounceUpdate
} from '@shared/haru/voice-cues'
import { watch } from 'vue'

import {
  acceptSoundEnabled,
  announcedUpdateVersion,
  connectSoundEnabled,
  connectSoundVolume,
  lastRunVersion,
  praiseSoundEnabled,
  updateSoundEnabled
} from './haru-prefs'

const URLS: Record<VoiceCue, string> = {
  connect: connectSoundUrl,
  update: updateSoundUrl,
  accept: acceptSoundUrl,
  praise: praiseSoundUrl
}

/** 播一条，播完（或出错 / 最长 8 秒）才 resolve，队列里下一条再开始 */
function playOnce(cue: VoiceCue): Promise<void> {
  return new Promise<void>((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(finish, 8000)
    try {
      const a = new Audio(URLS[cue])
      a.volume = Math.min(1, Math.max(0, Number(connectSoundVolume.value) || 0))
      a.addEventListener('ended', finish)
      a.addEventListener('error', finish)
      void a.play().catch(finish)
    } catch {
      finish()
    }
  })
}

/** 1.6.45：所有语音提示排队播放，不重叠；同一种 5 秒内只播一次 */
const queue = createCueQueue(playOnce)

export function playCue(cue: VoiceCue, force = false) {
  queue.push(cue, { force })
}

/** 播放「连接成功」音效；force = 试听（不看开关和间隔） */
export function playConnectSound(force = false) {
  playCue('connect', force)
}

/**
 * 连接成功音效：英雄联盟客户端（LCU）连上时响一次（断线快速重连不重复响；1.6.53 起云顶客户端打开不响）。
 * 只在主窗口调用一次（顶栏）。
 */
export function useConnectChime(sources: { lcu: () => boolean; tft: () => boolean }) {
  const gates: Record<'lcu' | 'tft', ChimeGate> = { lcu: newChimeGate(), tft: newChimeGate() }
  const step = (key: 'lcu' | 'tft', connected: boolean) => {
    const r = stepChimeGate(gates[key], connected, Date.now())
    gates[key] = r.gate
    if (r.play && connectSoundEnabled.value) playCue('connect')
  }
  watch(sources.lcu, (v) => step('lcu', !!v), { immediate: true })
  // 1.6.53：云顶客户端打开不再单独播（跟 LCU 连接重复，太密）
  void sources.tft
}

/** 云顶自动接受成功 */
export function onTftAcceptedSound() {
  if (acceptSoundEnabled.value) playCue('accept')
}

const LAUNCH_KEY = 'haru-praise-played-this-launch'

/**
 * 1.6.45 其它语音提示（主窗口顶栏调用一次）：
 * - 每次打开 Haru 播一次「哈鲁哥真帅」（升级后第一次打开也只播这一次）；
 * - 英雄联盟自动接受成功 →「已接受，祝好运」；
 * - Haru 有新版本可用 →「A new version is available.」（同一版本只提示一次）。
 */
export function useVoiceCues(sources: {
  appVersion: () => string | null | undefined
  readyCheckResponse: () => string | null | undefined
  autoAcceptEnabled: () => boolean
  update: () => { isNew?: boolean; version?: string } | null | undefined
}) {
  const stop = watch(
    sources.appVersion,
    (v) => {
      if (!v) return
      let played = false
      try {
        played = sessionStorage.getItem(LAUNCH_KEY) === '1'
      } catch {}
      const r = launchCues(lastRunVersion.value, v, {
        praise: praiseSoundEnabled.value,
        alreadyPlayedThisLaunch: played
      })
      r.cues.forEach((c) => playCue(c))
      try {
        sessionStorage.setItem(LAUNCH_KEY, '1')
      } catch {}
      lastRunVersion.value = v
      queueMicrotask(() => stop())
    },
    { immediate: true }
  )

  watch(sources.readyCheckResponse, (next, prev) => {
    if (acceptSoundEnabled.value && isAutoAcceptSuccess(prev, next, sources.autoAcceptEnabled())) playCue('accept')
  })

  watch(
    () => [sources.update()?.isNew, sources.update()?.version] as const,
    ([isNew, version]) => {
      if (!shouldAnnounceUpdate(isNew, version, announcedUpdateVersion.value)) return
      announcedUpdateVersion.value = version ?? null
      if (updateSoundEnabled.value) playCue('update')
    },
    { immediate: true }
  )
}
