import acceptSoundUrl from '@renderer-shared/assets/sound/haru-accepted.ogg'
import connectSoundUrl from '@renderer-shared/assets/sound/haru-connect.ogg'
import greet1Url from '@renderer-shared/assets/sound/haru-greet-1.ogg'
import greet2Url from '@renderer-shared/assets/sound/haru-greet-2.ogg'
import greet3Url from '@renderer-shared/assets/sound/haru-greet-3.ogg'
import greet4Url from '@renderer-shared/assets/sound/haru-greet-4.ogg'
import greet5Url from '@renderer-shared/assets/sound/haru-greet-5.ogg'
import greet6Url from '@renderer-shared/assets/sound/haru-greet-6.ogg'
import praise2SoundUrl from '@renderer-shared/assets/sound/haru-praise-2.ogg'
import updateSoundUrl from '@renderer-shared/assets/sound/haru-update-available.ogg'
import { type ChimeGate, newChimeGate, stepChimeGate } from '@shared/haru/connect-chime'
import { VOICE_SUBTITLES } from '@shared/haru/haru-log'
import {
  GREETING_EASTER_EGG,
  type VoiceCue,
  createCueQueue,
  isAutoAcceptSuccess,
  launchCues,
  pickGreeting,
  shouldAnnounceUpdate,
  voiceLevelAllows
} from '@shared/haru/voice-cues'
import { watch } from 'vue'

import { pushLog } from './haru-log'
import {
  acceptSoundEnabled,
  announcedUpdateVersion,
  connectSoundEnabled,
  connectSoundVolume,
  lastRunVersion,
  praiseSoundEnabled,
  updateSoundEnabled,
  voiceLevel
} from './haru-prefs'

const URLS: Record<Exclude<VoiceCue, 'praise'>, string> = {
  connect: connectSoundUrl,
  update: updateSoundUrl,
  accept: acceptSoundUrl
}

/** 1.6.60 启动问候：和 GREETING_LINES 顺序一一对应 */
const GREETING_URLS = [greet1Url, greet2Url, greet3Url, greet4Url, greet5Url, greet6Url]
const LAST_GREETING_AT_KEY = 'haru-last-greeting-at'
const LAST_GREETING_KEY = 'haru-last-greeting'

/** 1.6.108：彩蛋只播御姐「Haru哥，真帅。」（Haru 英文读、其余中文）；自录版不再播 */
const praiseUrl = () => praise2SoundUrl

function nextGreetingUrl() {
  let last: number | null = null
  try {
    const raw = localStorage.getItem(LAST_GREETING_KEY)
    if (raw !== null && raw !== '') last = Number(raw)
  } catch {}
  const pick = pickGreeting(Number.isFinite(last) ? last : null)
  try {
    localStorage.setItem(LAST_GREETING_KEY, String(pick))
  } catch {}
  return pick === GREETING_EASTER_EGG ? praiseUrl() : (GREETING_URLS[pick] ?? praiseUrl())
}

function urlOf(cue: VoiceCue) {
  return cue === 'praise' ? nextGreetingUrl() : URLS[cue]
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
      const a = new Audio(urlOf(cue))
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
  // 1.6.65：话多程度「安静」时只播关键提示（试听 force 不受限）
  if (!force && !voiceLevelAllows(voiceLevel.value, cue)) return
  // 1.6.63：真正排上播放的语音也记进播报流（字幕）
  if (queue.push(cue, { force })) pushLog('VOICE', VOICE_SUBTITLES[cue] ?? cue, 'ok')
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
 * - 每次打开 Haru 播一句启动问候（1.6.60 起多条轮播，「哈鲁哥真帅」变成小概率彩蛋；升级后第一次打开也只播这一次）；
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
      let lastGreetingAt: number | null = null
      try {
        const raw = Number(localStorage.getItem(LAST_GREETING_AT_KEY))
        if (Number.isFinite(raw) && raw > 0) lastGreetingAt = raw
      } catch {}
      const r = launchCues(lastRunVersion.value, v, {
        praise: praiseSoundEnabled.value,
        alreadyPlayedThisLaunch: played,
        // 1.6.65：「话多」时每次打开都问候
        lastGreetingAt: voiceLevel.value === 'chatty' ? null : lastGreetingAt
      })
      r.cues.forEach((c) => playCue(c))
      if (r.cues.includes('praise')) {
        try {
          localStorage.setItem(LAST_GREETING_AT_KEY, String(Date.now()))
        } catch {}
      }
      try {
        sessionStorage.setItem(LAUNCH_KEY, '1')
      } catch {}
      lastRunVersion.value = v
      queueMicrotask(() => stop())
    },
    { immediate: true }
  )

  watch(sources.readyCheckResponse, (next, prev) => {
    if (acceptSoundEnabled.value && isAutoAcceptSuccess(prev, next, sources.autoAcceptEnabled()))
      playCue('accept')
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
