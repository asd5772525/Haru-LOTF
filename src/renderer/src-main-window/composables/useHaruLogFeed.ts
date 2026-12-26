/**
 * 1.6.63 播报流的数据来源（主窗口顶栏调用一次）：连接、游戏流程、自动接受、更新。
 * 语音字幕在 playCue 里记（useConnectChime.ts）。
 */
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { useSelfUpdateStore } from '@renderer-shared/shards/self-update/store'
import { phaseLog } from '@shared/haru/haru-log'
import { isAutoAcceptSuccess } from '@shared/haru/voice-cues'
import { watch } from 'vue'

import { pushLog } from './haru-log'

export function useHaruLogFeed() {
  const lcs = useLeagueClientStore()
  const ags = useAutoGameflowStore()
  const sus = useSelfUpdateStore()

  watch(
    () => lcs.isConnected,
    (v, prev) => {
      if (v) pushLog('CONNECT', '英雄联盟客户端已连接', 'ok')
      else if (prev) pushLog('CONNECT', '客户端已断开，待命中', 'warn')
    },
    { immediate: true }
  )

  watch(
    () => lcs.gameflow.phase,
    (phase) => {
      const q = lcs.gameflow.session?.gameData?.queue
      const r = phaseLog(phase, q?.description || q?.name || null)
      if (r) pushLog(r.tag, r.text, r.tone)
    }
  )

  watch(
    () => lcs.matchmaking.readyCheck?.playerResponse ?? null,
    (next, prev) => {
      if (isAutoAcceptSuccess(prev, next, ags.settings.autoAcceptEnabled)) {
        pushLog('AUTO', '已自动接受对局', 'ok')
      }
    }
  )

  watch(
    () => (sus.releaseInfo?.isNew ? sus.releaseInfo.version : null),
    (v) => v && pushLog('UPDATE', `发现新版本 ${v}`, 'info'),
    { immediate: true }
  )

  watch(
    () => sus.updateProgressInfo?.phase ?? null,
    (phase) => {
      const v = sus.releaseInfo?.version ?? ''
      if (phase === 'downloading') pushLog('UPDATE', `开始下载 ${v}`, 'info')
      else if (phase === 'waiting-for-restart') pushLog('UPDATE', `${v} 已下载，退出时安装`, 'ok')
      else if (phase === 'download-failed') pushLog('UPDATE', `${v} 下载失败`, 'bad')
    }
  )
}
