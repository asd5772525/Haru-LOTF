/**
 * 1.6.110：房间工具和指挥台「选择模式」共用的模式列表 + 建房（从 LobbyTool 抽出来）。
 * 队列 / 资格 全窗口只读一份（连上 / 换连接时读一次），不再各自请求；
 * 官方模式图标来自客户端地图资源（game-select-icon-hover）。
 */
import { useComponentName } from '@renderer-shared/composables/useComponentName'
import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { type LobbyQueueLike, groupLobbyQueues } from '@shared/haru/lobby-queues'
import { useMessage } from 'naive-ui'
import { computed, effectScope, ref, shallowRef, watch } from 'vue'

import { errText } from '@main-window/views/hub/parts/hub-utils'

import { pushLog } from './haru-log'
import { useCreateLobby } from './useCreateLobby'
import { useMapAssets } from './useMapAssets'
import { useTftClientStatus } from './useTftClientStatus'

// ---- 全窗口一份 ----
/** null = 还没读到 / 读失败（指挥台会退回游戏数据里的队列） */
const queues = shallowRef<LobbyQueueLike[] | null>(null)
/** null = 不知道资格（都当可用） */
const eligible = shallowRef<Set<number> | null>(null)
const loading = ref(false)
/** 正在建房的队列（全窗口同一时间只建一个） */
const busyId = ref<number | null>(null)
let started = false
let loadSeq = 0
let loadFn: () => Promise<void> = async () => {}

function start(lc: LeagueClientRenderer, lcs: ReturnType<typeof useLeagueClientStore>) {
  started = true
  loadFn = async () => {
    if (!lcs.isConnected) return
    const seq = ++loadSeq
    loading.value = true
    let q: LobbyQueueLike[] | null = null
    let el: Set<number> | null = null
    try {
      const { data } = await lc.api.gameQueues.getQueues()
      q = (data ?? []) as unknown as LobbyQueueLike[]
    } catch {
      q = null
    }
    try {
      const [a, b] = await Promise.all([
        lc.api.lobby.getEligiblePartyQueues(),
        lc.api.lobby.getEligibleSelfQueues()
      ])
      const self = new Set(b.data.filter((x) => x.eligible).map((x) => x.queueId))
      el = new Set(a.data.filter((x) => x.eligible && self.has(x.queueId)).map((x) => x.queueId))
    } catch {
      el = null
    }
    if (seq !== loadSeq) return
    queues.value = q
    eligible.value = el
    loading.value = false
  }
  // 不跟着哪个组件走：指挥台 / 房间工具来回切不会重复请求
  effectScope(true).run(() => {
    watch(
      () => lcs.isConnected,
      (c) => {
        loadSeq++
        queues.value = null
        eligible.value = null
        loading.value = false
        if (c) void loadFn()
      },
      { immediate: true }
    )
  })
}

export function useLobbyQueues() {
  const lc = useInstance(LeagueClientRenderer)
  const lcs = useLeagueClientStore()
  const logger = useInstance(LoggerRenderer)
  const componentName = useComponentName()
  const message = useMessage()
  const { create: createLobby, isTftQueue } = useCreateLobby()
  const tft = useTftClientStatus()
  if (!started) start(lc, lcs)

  const groups = computed(() => groupLobbyQueues(queues.value, eligible.value))

  // 官方模式图标（客户端地图资源里的 game-select-icon）
  const mapAssets = useMapAssets()
  const iconMap = computed(() => {
    const m: Record<string, string> = {}
    for (const [mapId, list] of Object.entries(mapAssets.value ?? {})) {
      for (const item of list) {
        const k = `${mapId}_${item.gameMode}`
        if (!m[k] && item.assets?.['game-select-icon-hover'])
          m[k] = item.assets['game-select-icon-hover']
      }
    }
    return m
  })
  const iconOf = (q: { mapId?: number; gameMode?: string }) =>
    q.mapId !== undefined && q.gameMode ? iconMap.value[`${q.mapId}_${q.gameMode}`] : undefined

  /** 建房（云顶队列 + 云顶客户端开着 → 云顶小队接口）；成功 / 失败都弹提示并写进播报 */
  const create = async (id: number, name: string): Promise<boolean> => {
    if (busyId.value !== null) return false
    busyId.value = id
    const gm = queues.value?.find((q) => q.id === id)?.gameMode
    try {
      const via = await createLobby(id, gm)
      message.success(`已创建房间 · ${name}${via === 'tft' ? '（云顶客户端）' : ''}`)
      pushLog('LOBBY', `已创建房间 · ${name}`, 'ok')
      return true
    } catch (e) {
      logger.warn(componentName, 'Failed to create queue lobby', e)
      const tftIdle =
        isTftQueue(id, gm) && !(tft.status.value?.processRunning || tft.status.value?.clientActive)
      message.warning(
        `${name} 建房失败：${errText(e)}${tftIdle ? '（先打开云顶客户端再建）' : ''}`,
        {
          duration: 6000
        }
      )
      pushLog('LOBBY', `队列 ${id} 建房失败：${errText(e)}`, 'warn')
      return false
    } finally {
      busyId.value = null
    }
  }

  return {
    queues,
    eligible,
    loading,
    groups,
    iconOf,
    busyId,
    create,
    reload: () => loadFn()
  }
}
