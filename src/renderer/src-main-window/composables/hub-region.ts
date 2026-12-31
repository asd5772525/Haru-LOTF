/**
 * 1.6.82：当前城邦（全应用共用）。
 * 城邦 = 拿到的英雄的出身（大乱斗分到 / 选人锁定；已经在对局里时用这局的英雄），
 * 存在本机设置里，拿到新英雄前一直保持；第一次打开 = 符文之地；云顶没英雄 → 保持。
 * useHubRegionSync() 在 App 里调用一次（不管停在哪个页面都会记下来）。
 */
import { useInstance } from '@renderer-shared/shards'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import {
  useAuxWindowStore,
  useGameHintWindowStore
} from '@renderer-shared/shards/window-manager/store'
import { type RegionKey, pickRegion, regionToSave } from '@shared/haru/hub-regions'
import { computed, watch } from 'vue'

import { hubRegionLast, hubRegionPinChamp, hubRegionPref } from './haru-prefs'

/** 1.6.93：这局对局里自己的英雄（指挥台皮肤和城邦共用；国服 puuid 为空时按召唤师编号找） */
export function useGameChampion() {
  const lcs = useLeagueClientStore()
  return computed(() => {
    const gd = lcs.gameflow.session?.gameData
    const me = lcs.summoner.me
    if (!gd || !me) return 0
    const puuid = me.puuid
    const team = [...(gd.teamOne ?? []), ...(gd.teamTwo ?? [])]
    return (
      (puuid && gd.playerChampionSelections?.find((p) => p.puuid === puuid)?.championId) ||
      (puuid && team.find((p) => p.puuid === puuid)?.championId) ||
      (me.summonerId && team.find((p) => p.summonerId === me.summonerId)?.championId) ||
      0
    )
  })
}

/** 这局拿到的英雄：选人阶段 = 分到 / 锁定的英雄；对局中 = 这局的英雄 */
export function useObtainedChampion() {
  const lcs = useLeagueClientStore()
  const game = useGameChampion()
  return computed(() => {
    if (!lcs.isConnected) return 0
    return lcs.champSelect.currentChampion || game.value || 0
  })
}

/** 顶栏手动选城邦：记下当时的英雄 */
export function setHubRegionPref(k: string, champ: number) {
  hubRegionPref.value = k
  hubRegionPinChamp.value = k === 'auto' ? 0 : champ
}

export function useHubRegion() {
  const champ = useObtainedChampion()
  return computed<RegionKey>(() =>
    pickRegion({
      // 1.6.91：手动选的城邦只在「没英雄」或「还是选的时候那个英雄」时生效
      manual:
        champ.value > 0 && champ.value !== hubRegionPinChamp.value ? 'auto' : hubRegionPref.value,
      championId: champ.value,
      last: hubRegionLast.value
    })
  )
}

export function useHubRegionSync() {
  const champ = useObtainedChampion()
  const region = useHubRegion()
  const wmr = useInstance(WindowManagerRenderer)
  const wmHint = useGameHintWindowStore()
  const wmAux = useAuxWindowStore()
  watch(
    champ,
    (c) => {
      // 1.6.90/91：手动选的城邦只管到拿到另一个英雄为止（重启后也算），之后回到「跟随英雄」
      if (c > 0 && c !== hubRegionPinChamp.value && hubRegionPref.value !== 'auto') {
        hubRegionPref.value = 'auto'
      }
      const next = regionToSave(c, hubRegionLast.value)
      if (next && next !== hubRegionLast.value) hubRegionLast.value = next
    },
    { immediate: true }
  )
  // 对局内提示卡片、大厅助手跟着换城邦样式
  watch(
    region,
    (k) => {
      if (wmHint.settings.region !== k) void wmr.gameHintWindow.setRegion(k).catch(() => {})
      if (wmAux.settings.region !== k) void wmr.auxWindow.setRegion(k).catch(() => {})
    },
    { immediate: true }
  )
  return region
}
