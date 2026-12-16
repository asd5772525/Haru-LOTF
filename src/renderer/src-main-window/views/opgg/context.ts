import { useStableComputed } from '@renderer-shared/composables/useStableComputed'
import { aramAutoLoadoutEnabled } from '@main-window/views/aram/auto-loadout'
import { useAramAutoLoadout } from '@main-window/views/aram/use-aram-auto-loadout'
import { useInstance } from '@renderer-shared/shards'
import { useAutoChampConfigStore } from '@renderer-shared/shards/auto-champ-config/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import {
  TENCENT_DATA_NAMESPACE as TENCENT_DATA_MAIN_NAMESPACE,
  type TencentHextechRank,
  tencentRankToKiwiAugments
} from '@shared/tencent/hextech-rank'
import {
  ModeType,
  OpggAramMayhemChampionAugmentsResponse,
  OpggChampionBuildResponse,
  OpggChampionsResponse,
  PositionType,
  RegionType,
  TierType
} from '@shared/types/opgg'
import { QueueKeeper, isAbortError } from '@shared/utils/queue-keeper'
import { watchDebounced } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'
import { useMessage } from 'naive-ui'
import {
  ComputedRef,
  InjectionKey,
  Ref,
  computed,
  inject,
  onMounted,
  provide,
  ref,
  shallowRef,
  watch
} from 'vue'

import { OpggRenderer } from '@main-window/shards/opgg'
import { useOpggStore } from '@main-window/shards/opgg/store'

import { hasItemsSets, useLoadout } from './utils/loadout'

// 对齐 auto champ config (暂定)
const AUTO_CHAMP_CONFIG_GAME_MODE_MAP: Record<string, string> = {
  CLASSIC: 'normal',
  URF: 'urf',
  ARAM: 'aram',
  NEXUSBLITZ: 'nexusblitz',
  ULTBOOK: 'ultbook'
}

export const OpggContextKey: InjectionKey<OpggContext> = Symbol('OpggContext')

export type OpggContext = {
  currentTab: Ref<'champions' | 'champion'>

  setTab: (tab: 'champions' | 'champion', championId?: number) => void

  flashPosition: Ref<'auto' | 'd' | 'f'>

  championId: Ref<number | null>
  mode: Ref<ModeType>
  /** 掌盟（国服）有这个英雄的海克斯大乱斗出装：有就不再显示 OP.GG 的装备 */
  hasTencentBuild: ComputedRef<boolean>
  position: Ref<PositionType>
  region: Ref<RegionType>
  tier: Ref<TierType>
  version: Ref<string | null>
  queueKeeper: Readonly<QueueKeeper>

  versions: Ref<string[]>
  champions: Ref<OpggChampionsResponse | null>
  champion: Ref<OpggChampionBuildResponse | null>

  kiwiAugments: Ref<OpggAramMayhemChampionAugmentsResponse | null>
  /** 海克斯大乱斗强化符文排行的数据来源 */
  kiwiAugmentsSource: Ref<'tencent' | 'opgg' | null>
  /** 腾讯数据的统计日期，如 20261210 */
  kiwiAugmentsStatDate: Ref<string | null>
  /** 掌盟海克斯大乱斗原始数据（含国服出装），用于出装与海克斯搭配 */
  tencentAram: Ref<TencentHextechRank | null>

  isLoading: Ref<boolean>

  setFlashPosition: (flashPosition: 'auto' | 'd' | 'f') => void

  changeMode: (mode: ModeType) => Promise<void>
  changePosition: (position: PositionType) => Promise<void>
  changeRegion: (region: RegionType) => Promise<void>
  changeTier: (tier: TierType) => Promise<void>
  changeVersion: (version: string) => Promise<void>
  changeChampion: (championId: number) => Promise<void>

  refresh: () => Promise<void>

  cancel: () => void
}

type AutoChampConfigCheckOptions = {
  championId: number | null
  gameMode: string
  queueType: string
  assignedPosition?: string | null
}

type AutoChampConfigCheckResult = {
  hasRunesConfig: boolean
  hasSummonerSpellsConfig: boolean
}

type AutoChampConfigCheckFn = (options: AutoChampConfigCheckOptions) => AutoChampConfigCheckResult

function useHasAutoChampConfig(): AutoChampConfigCheckFn {
  const acs = useAutoChampConfigStore()

  const resolveConfigKeys = (options: AutoChampConfigCheckOptions): string[] => {
    if (options.gameMode === 'CLASSIC') {
      if (options.queueType.startsWith('RANKED_')) {
        const rankedKey = `ranked-${options.assignedPosition ?? 'undefined'}`
        return [rankedKey, 'ranked-default']
      }

      return ['normal']
    }

    const mappedKey = AUTO_CHAMP_CONFIG_GAME_MODE_MAP[options.gameMode]
    return mappedKey ? [mappedKey] : []
  }

  return (options) => {
    if (!options.championId) {
      return {
        hasRunesConfig: false,
        hasSummonerSpellsConfig: false
      }
    }

    const configKeys = resolveConfigKeys(options)
    if (configKeys.length === 0) {
      return {
        hasRunesConfig: false,
        hasSummonerSpellsConfig: false
      }
    }

    const runesConfig = acs.settings.runesV2[options.championId]
    const spellsConfig = acs.settings.summonerSpells[options.championId]

    return {
      hasRunesConfig: configKeys.some((key) => Boolean(runesConfig?.[key])),
      hasSummonerSpellsConfig: configKeys.some((key) => Boolean(spellsConfig?.[key]))
    }
  }
}

export function provideOpgg() {
  const og = useInstance(OpggRenderer)

  const lcs = useLeagueClientStore()
  const ogs = useOpggStore()
  const resolveAutoChampConfig = useHasAutoChampConfig()

  const message = useMessage()

  const { setSummonerSpells, setRunes, writeItemSets } = useLoadout()
  const aramAutoLoadout = useAramAutoLoadout()

  const { t } = useTranslation()

  const currentTab = ref<'champions' | 'champion'>('champions')

  const flashPosition = ref<'auto' | 'd' | 'f'>(ogs.savedPreferences.flashPosition)

  const setFlashPosition = (flashPosition0: 'auto' | 'd' | 'f') => {
    flashPosition.value = flashPosition0
  }

  // 只做海克斯大乱斗 / 极地大乱斗：OP.GG 固定 aram 模式
  const mode = ref<ModeType>('aram')
  const position = ref<PositionType>('none')
  const region = ref<RegionType>(ogs.savedPreferences.region)
  const tier = ref<TierType>(ogs.savedPreferences.tier)
  const version = ref<string | null>(null)

  const championId = ref<number | null>(null)
  const versions = shallowRef<string[]>([])
  const champions = shallowRef<OpggChampionsResponse | null>(null)
  const champion = shallowRef<OpggChampionBuildResponse | null>(null)

  // 目前 op.gg 榜单依然采用 aram 总榜，但额外加了 Kiwi 模式的 augments 榜单
  const kiwiAugments = shallowRef<OpggAramMayhemChampionAugmentsResponse | null>(null)
  const kiwiAugmentsSource = ref<'tencent' | 'opgg' | null>(null)
  const kiwiAugmentsStatDate = ref<string | null>(null)
  const tencentAram = shallowRef<TencentHextechRank | null>(null)
  const ipc = useInstance(AkariIpcRenderer)

  const queueKeeper = new QueueKeeper([{ id: 'default' }])

  const isLoading = ref(false)

  const ensureVersionFor = async (
    region0: RegionType,
    mode0: ModeType,
    opts: {
      reload: boolean
      preferredVersion?: string | null
    }
  ): Promise<string | null> => {
    const preferred = opts.preferredVersion ?? version.value

    if (opts.reload || !version.value || versions.value.length === 0) {
      const {
        data: { data: versions0 }
      } = await queueKeeper.add(
        'default',
        'opgg-load-versions',
        ({ signal }) => og.api.getVersions(region0, mode0, { signal }),
        { tags: ['opgg-group'] }
      )

      versions.value = versions0
    }

    if (versions.value.length === 0) {
      return null
    }

    let nextVersion =
      preferred && versions.value.includes(preferred) ? preferred : versions.value[0]

    if (!versions.value.includes(nextVersion)) {
      nextVersion = versions.value[0]
    }

    return nextVersion
  }

  let updateSeq = 0

  const update = async (opts: {
    region?: RegionType
    mode?: ModeType
    tier?: TierType
    version?: string
    championId?: number
    position?: PositionType
    force?: boolean
  }) => {
    queueKeeper.cancelAll()
    // 只有最后一次调用能写结果：换英雄很快时，前一次（比如慢的腾讯请求）晚回来不能把旧英雄盖回去
    const seq = ++updateSeq
    const isStale = () => seq !== updateSeq

    isLoading.value = true

    const reqMode = opts.mode ?? mode.value
    const reqChampionId = opts.championId ?? championId.value
    // 换了英雄：先清掉上一个英雄的强化，避免新一局还显示上一局的
    if (reqChampionId !== championId.value) {
      champion.value = null
      kiwiAugments.value = null
      kiwiAugmentsSource.value = null
      kiwiAugmentsStatDate.value = null
      tencentAram.value = null
    }
    // 腾讯国服数据和 OP.GG 分开取：OP.GG 连不上时也能显示
    const tencentTask: Promise<TencentHextechRank | null> =
      reqChampionId && reqMode === 'aram'
        ? ipc
            .call<TencentHextechRank | null>(
              TENCENT_DATA_MAIN_NAMESPACE,
              'getHextechAugmentRank',
              reqChampionId
            )
            .catch(() => null)
        : Promise.resolve(null)

    const applyTencentOnly = async () => {
      const tencent = await tencentTask
      if (isStale() || !reqChampionId || reqMode !== 'aram') return
      championId.value = reqChampionId
      mode.value = reqMode
      tencentAram.value = tencent
      if (tencent && tencent.augments.length) {
        kiwiAugments.value = tencentRankToKiwiAugments(tencent)
        kiwiAugmentsSource.value = 'tencent'
        kiwiAugmentsStatDate.value = tencent.stale
          ? `${tencent.statDate ?? ''}|stale`
          : tencent.statDate
      }
    }

    try {
      const nextVersion = await ensureVersionFor(
        opts.region ?? region.value,
        opts.mode ?? mode.value,
        {
          // version 和 mode 需要刷新 version
          // 但也没那么强制，但 mode 变化必须刷新 version
          reload: opts.force || opts.mode !== undefined || opts.version !== undefined,
          preferredVersion: opts.version ?? version.value
        }
      )

      if (!nextVersion) {
        if (isStale()) return
        message.warning(() => t('opgg.view.noVersionFound'))
        await applyTencentOnly()
        return
      }

      const targetMode = opts.mode ?? mode.value
      const targetRegion = opts.region ?? region.value
      const targetTier = opts.tier ?? tier.value
      const targetChampionId = opts.championId ?? championId.value
      let targetPosition = opts.position ?? position.value

      // 硬性限制：非 ranked 模式必须为 none
      // ranked 模式下不能为 none
      if (targetMode === 'ranked') {
        if (targetPosition === 'none') {
          targetPosition = 'mid'
        }
      } else {
        targetPosition = 'none'
      }

      let updatedChampionsData: OpggChampionsResponse | null = null

      if (opts.force || opts.region || opts.mode || opts.version || opts.tier) {
        const { data: championsData } = await queueKeeper.add(
          'default',
          'opgg-load-champions',
          ({ signal }) =>
            og.api.getChampions(targetRegion, targetMode, {
              tier: targetMode === 'arena' ? undefined : targetTier,
              version: nextVersion,
              signal
            }),
          { tags: ['opgg-group'] }
        )

        updatedChampionsData = championsData
      }

      let updatedChampionData: OpggChampionBuildResponse | null = null

      if (targetChampionId) {
        const { data: championData } = await queueKeeper.add(
          'default',
          'opgg-load-champion',
          ({ signal }) =>
            og.api.getChampion(targetRegion, targetMode, targetChampionId, targetPosition, {
              tier: targetMode === 'arena' ? undefined : targetTier,
              version: nextVersion,
              signal
            }),
          { tags: ['opgg-group'] }
        )

        updatedChampionData = championData
      }

      let updatedKiwiAugmentsData: OpggAramMayhemChampionAugmentsResponse | null = null
      let updatedKiwiAugmentsSource: 'tencent' | 'opgg' | null = null
      let updatedKiwiAugmentsStatDate: string | null = null
      let updatedTencentAram: TencentHextechRank | null = null

      // 海克斯大乱斗：优先使用腾讯掌盟的国服数据，失败时回退到 OP.GG
      if (targetChampionId && targetMode === 'aram') {
        const tencent = await tencentTask

        if (tencent) updatedTencentAram = tencent
        if (tencent && tencent.augments.length) {
          updatedKiwiAugmentsData = tencentRankToKiwiAugments(tencent)
          updatedKiwiAugmentsSource = 'tencent'
          updatedKiwiAugmentsStatDate = tencent.stale
            ? `${tencent.statDate ?? ''}|stale`
            : tencent.statDate
        } else {
          const { data: kiwiAugmentsData } = await queueKeeper.add(
            'default',
            'opgg-load-kiwi-augments',
            ({ signal }) => og.api.getAramMayhemChampionAugments(targetChampionId, { signal }),
            { tags: ['opgg-group'] }
          )

          updatedKiwiAugmentsData = kiwiAugmentsData
          updatedKiwiAugmentsSource = 'opgg'
        }
      }

      if (isStale()) return

      // commit
      version.value = nextVersion
      region.value = targetRegion
      mode.value = targetMode
      tier.value = targetTier
      position.value = targetPosition
      championId.value = targetChampionId

      if (updatedChampionsData) {
        champions.value = updatedChampionsData
      }

      if (updatedChampionData) {
        champion.value = updatedChampionData
      }

      // 会在模式不匹配时主动清空
      kiwiAugments.value = updatedKiwiAugmentsData
      kiwiAugmentsSource.value = updatedKiwiAugmentsSource
      kiwiAugmentsStatDate.value = updatedKiwiAugmentsStatDate
      tencentAram.value = updatedTencentAram
    } catch (error) {
      if (isAbortError(error) || isStale()) {
        return
      }

      const err = error as Error
      message.error(err.message || String(error))
      // OP.GG 出错时仍显示腾讯国服的强化
      await applyTencentOnly()
    } finally {
      if (!isStale()) isLoading.value = false
    }
  }

  const changeMode = async (mode0: ModeType) => {
    await update({ mode: mode0 })
  }

  const changePosition = async (position0: PositionType) => {
    if (mode.value !== 'ranked') {
      return
    }

    await update({ position: position0 })
  }

  const changeRegion = async (region0: RegionType) => {
    await update({ region: region0 })
  }

  const changeTier = async (tier0: TierType) => {
    await update({ tier: tier0 })
  }

  const changeVersion = async (version0: string) => {
    await update({ version: version0 })
  }

  const changeChampion = async (championId0: number) => {
    await update({ championId: championId0 })
  }

  const cancel = () => {
    queueKeeper.cancelAll()
  }

  const setTab = (tab: 'champions' | 'champion', championId0?: number) => {
    currentTab.value = tab

    if (championId0) {
      championId.value = championId0
      changeChampion(championId0)
    }
  }

  const refresh = async () => {
    await update({ force: true })
  }

  onMounted(() => {
    refresh()
  })

  // persistent
  watch(
    [flashPosition, mode, position, region, tier],
    ([flashPosition, mode, position, region, tier]) => {
      og.updatePreferences({
        flashPosition,
        mode,
        position,
        region,
        tier
      })
    }
  )

  // sync game
  const activeSession = useStableComputed(() => {
    if (!lcs.champSelect.session || !lcs.gameflow.session) {
      return null
    }

    const selfCellId = lcs.champSelect.session.localPlayerCellId
    const self = lcs.champSelect.session.myTeam.find((p) => p.cellId === selfCellId)
    const selfActionChampionId = lcs.champSelect.session.actions
      .flat(1)
      .find((a) => a.actorCellId === selfCellId && a.type === 'pick' && a.championId)?.championId

    if (!self) {
      return null
    }

    const championId = selfActionChampionId ?? self.championId // 可能是 0

    if (!championId) {
      return null
    }

    // 避免和 auto champ config 冲突，优先按照那边的来
    const queue = lcs.gameflow.session.gameData.queue
    const autoChampConfig = resolveAutoChampConfig({
      championId,
      gameMode: queue.gameMode,
      queueType: queue.type,
      assignedPosition: self.assignedPosition
    })

    return {
      championId,
      assignedPosition: self.assignedPosition,
      gameMode: queue.gameMode,
      hasAutoRunesConfig: autoChampConfig.hasRunesConfig,
      hasAutoSpellsConfig: autoChampConfig.hasSummonerSpellsConfig
    }
  })

  // handle to champion (if supported)
  // and auto
  watchDebounced(
    activeSession,
    async (active) => {
      if (!active) {
        return
      }

      let mode0 = mode.value
      let isUnsupportedMode = false
      let isFakeKiwi = false

      switch (active.gameMode) {
        case 'ARAM':
          mode0 = 'aram'
          position.value = 'none'
          break
        case 'KIWI':
          isFakeKiwi = true
          mode0 = 'aram'
          position.value = 'none'
          break
        default:
          isUnsupportedMode = true
          break
      }

      if (isUnsupportedMode) {
        return
      }

      let position0 = position.value

      if (active.assignedPosition) {
        switch (active.assignedPosition.toLowerCase()) {
          case 'top':
            position0 = 'top'
            break
          case 'jungle':
            position0 = 'jungle'
            break
          case 'middle':
            position0 = 'mid'
            break
          case 'bottom':
            position0 = 'adc'
            break
          case 'utility':
            position0 = 'support'
            break
        }
      }

      if (
        active.championId &&
        active.championId !== -3 /* cherry bravery */ &&
        !lcs.champSelect.disabledChampionIds.has(active.championId)
      ) {
        currentTab.value = 'champion'
        championId.value = active.championId

        await update({
          championId: active.championId,
          mode: mode0,
          position: position0
        })

        // 处理自动化
        const summonerSpells = champion.value?.data.summoner_spells
        const runes = champion.value?.data.runes

        // Haru：大乱斗 / 海克斯大乱斗英雄确定后自动换符文和技能（默认开，设置 → 自动化 → 英雄配置）
        const haruAuto = aramAutoLoadoutEnabled.value
        if (haruAuto && champion.value?.data.summary?.id === active.championId) {
          void aramAutoLoadout.apply({
            session: lcs.gameflow.session?.gameData?.gameId ?? null,
            championId: active.championId,
            spells: summonerSpells?.[0]?.ids ?? null,
            runes: runes?.[0] ?? null,
            flashPosition: flashPosition.value,
            skipSpells: active.hasAutoSpellsConfig,
            skipRunes: active.hasAutoRunesConfig
          })
        }

        if (
          !haruAuto &&
          !isFakeKiwi &&
          !active.hasAutoSpellsConfig &&
          summonerSpells &&
          summonerSpells[0] &&
          ogs.frontendSettings.autoApplySpells
        ) {
          setSummonerSpells(summonerSpells[0].ids, flashPosition.value)
        }

        if (
          !haruAuto &&
          !isFakeKiwi &&
          !active.hasAutoRunesConfig &&
          runes &&
          runes[0] &&
          ogs.frontendSettings.autoApplyRunes
        ) {
          setRunes(runes[0], { championId: active.championId, position: position0 })
        }

        if (champion.value && hasItemsSets(champion.value) && ogs.frontendSettings.autoApplyItems) {
          writeItemSets(champion.value, {
            position: position0,
            mode: mode0,
            region: region.value,
            tier: tier.value
          })
        }
      }
    },
    { immediate: true, debounce: 500 }
  )

  const hasTencentBuild = computed(() => {
    const b = tencentAram.value?.build
    return !!b && (b.cores.length > 0 || b.items.length > 0 || b.shoes.length > 0)
  })

  const context: OpggContext = {
    currentTab,

    setTab,

    flashPosition,
    setFlashPosition,

    championId,
    mode,
    position,
    region,
    tier,
    version,
    queueKeeper,

    versions,
    champions,
    champion,

    kiwiAugments,
    kiwiAugmentsSource,
    kiwiAugmentsStatDate,
    tencentAram,
    hasTencentBuild,

    isLoading,

    changeMode,
    changePosition,
    changeRegion,
    changeTier,
    changeVersion,
    changeChampion,
    refresh,

    cancel
  }

  provide(OpggContextKey, context)

  return context
}

export function useOpgg() {
  const context = inject(OpggContextKey)

  if (!context) {
    throw new Error('no opgg context found')
  }

  return context
}
