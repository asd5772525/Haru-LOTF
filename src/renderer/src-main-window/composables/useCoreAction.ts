/**
 * 1.6.97：指挥台中央核心（从 Hub.vue 抽出）。状态机在 core-action.ts（纯函数 + 单测），
 * 这里只把各个 store 的状态喂进去，并执行点核心的那一个主操作。
 */
import { useInstance } from '@renderer-shared/shards'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { TFT_CLIENT_NAMESPACE } from '@shared/haru/tft-client'
import { useDocumentVisibility } from '@vueuse/core'
import { type Ref, computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import { type CoreAction, coreActionOf, tftReadyPending } from './core-action'
import { useTftClientStatus } from './useTftClientStatus'

export function useCoreAction(opts: {
  mode: Ref<{ label: string; unavailable?: boolean } | null>
  verb: Ref<string>
  busy: Ref<boolean>
  champName: Ref<string>
  guard: (fn: () => Promise<unknown>, fail: string) => Promise<void>
  /** 待命时：建房并开始匹配（Hub 里的建房逻辑） */
  startFromIdle: () => void
  /** 1.6.110：核心两侧正摆着「选择模式」 */
  picking?: Ref<boolean>
  /** 1.6.110：英雄联盟里挂着的大乱斗房间让给云顶显示 */
  lobbyYieldsToTft?: Ref<boolean>
  /** 1.6.110：点「选择模式」的核心：把焦点放到模式上 */
  onPick?: () => void
}) {
  const lcs = useLeagueClientStore()
  const lc = useInstance(LeagueClientRenderer)
  const ipc = useInstance(AkariIpcRenderer)
  const agfs = useAutoGameflowStore()
  const router = useRouter()
  const { status: tftStatus } = useTftClientStatus()
  const visible = useDocumentVisibility()

  // ---- 本地时钟：只在需要倒计时（排队限制 / 自动接受 / 云顶确认框）且窗口可见时走 ----
  const now = ref(Date.now())
  let tick: ReturnType<typeof setInterval> | null = null
  const penaltySnap = ref<{ secs: number; at: number } | null>(null)
  watch(
    () => {
      const s = lcs.matchmaking.search
      if (!s) return 0
      const errs = (s.errors ?? []) as { penaltyTimeRemaining?: number }[]
      const fromErr = errs.reduce((m, e) => Math.max(m, e.penaltyTimeRemaining ?? 0), 0)
      return Math.max(fromErr, s.lowPriorityData?.penaltyTimeRemaining ?? 0)
    },
    (secs) => (penaltySnap.value = secs > 0 ? { secs, at: Date.now() } : null),
    { immediate: true }
  )
  const needsTick = computed(
    () =>
      visible.value !== 'hidden' &&
      (!!penaltySnap.value ||
        agfs.willAcceptAt > 0 ||
        // 读 now 让它在确认框过期后自己停下
        tftReadyPending(tftStatus.value, Math.max(now.value, Date.now())))
  )
  watch(
    needsTick,
    (on) => {
      if (tick) clearInterval(tick)
      tick = null
      if (on) {
        now.value = Date.now()
        tick = setInterval(() => (now.value = Date.now()), 200)
      }
    },
    { immediate: true }
  )
  onBeforeUnmount(() => tick && clearInterval(tick))

  const action = computed<CoreAction>(() => {
    const lobby = lcs.lobby.lobby
    const st = tftStatus.value
    const willAt = agfs.willAcceptAt
    const pen = penaltySnap.value
    return coreActionOf({
      connected: lcs.isConnected,
      phase: lcs.gameflow.phase,
      mode: opts.mode.value,
      queueName:
        lcs.gameflow.session?.gameData?.queue?.description ||
        lcs.gameflow.session?.gameData?.queue?.name ||
        '',
      lobby: lobby
        ? {
            isCustom: !!lobby.gameConfig?.isCustom,
            isLeader: lobby.localMember ? !!lobby.localMember.isLeader : true,
            customName: lobby.gameConfig?.customLobbyName || undefined
          }
        : null,
      search: lcs.matchmaking.search,
      penaltyLeft: pen ? pen.secs - (now.value - pen.at) / 1000 : 0,
      readyCheck: {
        accepted: lcs.matchmaking.readyCheck?.playerResponse === 'Accepted',
        autoAcceptIn: willAt > 0 ? Math.max(0, (willAt - now.value) / 1000) : null,
        autoAcceptTotal: agfs.settings.autoAcceptDelaySeconds
      },
      champName: opts.champName.value,
      verb: opts.verb.value,
      busy: opts.busy.value,
      picking: !!opts.picking?.value,
      lobbyYieldsToTft: !!opts.lobbyYieldsToTft?.value,
      tft: st
        ? {
            active: !!st.clientActive,
            lobbyState: st.lobbyState,
            readyPending: tftReadyPending(st, now.value),
            sessionReady: !!st.sessionReady,
            autoAcceptOn: !!agfs.settings.autoAcceptEnabled
          }
        : null
    })
  })

  const activate = () => {
    if (opts.busy.value) return
    const a = action.value
    switch (a.action) {
      case 'accept':
        return void opts.guard(() => lc.api.matchmaking.accept(), '接受对局失败')
      case 'cancel':
        return void opts.guard(() => lc.api.lobby.deleteSearchMatch(), '取消匹配失败')
      case 'start':
        return void opts.guard(() => lc.api.lobby.searchMatch(), '开始匹配失败')
      case 'create-and-start':
        return opts.startFromIdle()
      case 'play-again':
        return void opts.guard(() => lc.api.lobby.playAgain(), '再来一局失败')
      case 'reconnect':
        return void opts.guard(() => lc.api.gameflow.reconnect(), '重新连接失败')
      case 'tft-accept':
        return void opts.guard(async () => {
          await ipc.call(TFT_CLIENT_NAMESPACE, 'acceptNow')
        }, '接受云顶对局失败')
      case 'pick':
        return opts.onPick?.()
      case 'go-tft':
        return void router.replace({ name: 'tft', params: { section: 'lineups' } })
    }
  }

  return { action, activate }
}
