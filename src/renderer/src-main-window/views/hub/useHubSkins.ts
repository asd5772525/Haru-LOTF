/**
 * 1.6.95：从 Hub.vue 拆出——指挥台「我的皮肤」：跟当前英雄走，选人中可点选换上。
 */
import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { baseSkinIdOf, pickOwnedSkins } from '@shared/haru/hub'
import type { ChampionSkinItem } from '@shared/http-api-axios-helper/league-client/champions'
import { type Ref, computed, ref, shallowRef, watch } from 'vue'

import { useGameChampion } from '@main-window/composables/hub-region'

export interface HubSkinsOptions {
  myChamp: Readonly<Ref<number>>
  phase: Readonly<Ref<string>>
  topChampionId: () => number
  champName: (id: number) => string
  guard: (fn: () => Promise<unknown>, fail: string) => Promise<unknown>
}

export function useHubSkins(o: HubSkinsOptions) {
  const lcs = useLeagueClientStore()
  const lc = useInstance(LeagueClientRenderer)

  // ===== 1.6.68：我的皮肤（跟着选的英雄走；没选人时用近期本命） =====
  // 1.6.71：皮肤跟着当前英雄走（大乱斗随机到的 / 手选的 / 换过的），进游戏后也保持这局的英雄和皮肤，
  // 不再在没有英雄时轮播
  const lastChamp = ref(0)
  const lastSkinId = ref<number | null>(null)
  watch(
    () => lcs.champSelect.currentChampion || 0,
    (c) => {
      if (c > 0) {
        if (c !== lastChamp.value) lastSkinId.value = null
        lastChamp.value = c
      }
    },
    { immediate: true }
  )
  watch(
    () => lcs.champSelect.skinSelectorInfo?.selectedSkinId ?? null,
    (id) => {
      if (id && o.myChamp.value) lastSkinId.value = id
    },
    { immediate: true }
  )
  watch(
    () => lcs.isConnected,
    (c) => {
      if (!c) {
        lastChamp.value = 0
        lastSkinId.value = null
      }
    }
  )
  // 1.6.75：开着游戏时启动 Haru（没经过选人）也能拿到这局的英雄
  const gameChamp = useGameChampion()
  const skinChamp = computed(() =>
    lcs.isConnected ? o.myChamp.value || lastChamp.value || gameChamp.value || o.topChampionId() : 0
  )
  const equippedRaw = computed(() =>
    o.myChamp.value
      ? (lcs.champSelect.skinSelectorInfo?.selectedSkinId ?? lastSkinId.value)
      : skinChamp.value === lastChamp.value
        ? lastSkinId.value
        : null
  )
  const skinData = shallowRef<{ champ: number; items: ChampionSkinItem[]; owned: boolean }>({
    champ: 0,
    items: [],
    owned: true
  })
  // 1.6.98：选的是炫彩时按它所属的皮肤算（展示皮肤原画，不展示炫彩）
  const equippedSkin = computed(() => baseSkinIdOf(skinData.value.items, equippedRaw.value))
  // 1.6.87：刷新计数，清空列表后靠它触发重新请求（原来只看英雄和召唤师，不变就不重取）
  const skinRefetch = ref(0)
  watch(
    () => [skinChamp.value, lcs.summoner.me?.summonerId ?? 0, skinRefetch.value] as const,
    async ([champ, sid]) => {
      if (!champ || !sid) {
        skinData.value = { champ: 0, items: [], owned: true }
        return
      }
      if (skinData.value.champ === champ && skinData.value.items.length) return
      let items: ChampionSkinItem[] = []
      let owned = true
      try {
        const { data } = await lc.api.champions.getChampionSkins(sid, champ)
        items = data ?? []
      } catch {
        items = []
      }
      // 拿不到已拥有皮肤（接口失败或这个英雄一个都没有）时，用游戏数据里这个英雄的皮肤：
      // 正在用的那款 + 经典，保证展示的一定是当前英雄
      if (!items.some((s) => s?.ownership?.owned)) {
        try {
          const { data } = await lc.api.gameData.getChampDetails(champ)
          const all = (data?.skins ?? []) as unknown as ChampionSkinItem[]
          const eq = baseSkinIdOf(all, equippedRaw.value)
          const pick = all.filter((s) => s.isBase || s.id === eq)
          items = (pick.length ? pick : all.slice(0, 1)).map((s) => ({
            ...s,
            ownership: { owned: true }
          }))
          owned = false
        } catch {
          // 保持空
        }
      }
      if (skinChamp.value === champ) skinData.value = { champ, items, owned }
    },
    { immediate: true }
  )
  const mySkins = computed(() => {
    const r = pickOwnedSkins(skinData.value.items, equippedSkin.value, 3)
    return skinData.value.owned ? r : { total: 0, list: r.list }
  })
  // 换了皮肤但兜底列表里没有它：重新取一次
  watch(equippedSkin, (id) => {
    if (id && !skinData.value.owned && !skinData.value.items.some((s) => s.id === id)) {
      skinData.value = { ...skinData.value, items: [] }
      skinRefetch.value++
    }
  })
  // 1.6.83：皮肤三联（当前英雄已有皮肤里的 3 款，一样大）；选人中点一下 = 在客户端里换上
  const canApplySkin = computed(
    () =>
      o.phase.value === 'ChampSelect' &&
      !!o.myChamp.value &&
      o.myChamp.value === skinData.value.champ
  )
  const onPickSkin = (id: number) => {
    if (!canApplySkin.value) return
    void o.guard(async () => {
      await lc.api.champSelect.setSkin(id)
      lastSkinId.value = id
    }, '换皮肤失败')
  }
  const skinLabel = (name: string) => {
    // 1.6.75：皮肤名里带的可能是英雄名也可能是称号（如「冰雪女神 辛德拉」），两个都去掉
    const c = o.champName(skinChamp.value)
    if (name.includes(c)) return name.replace(c, '').trim() || name
    const i = name.lastIndexOf(' ')
    return i > 0 ? name.slice(0, i).trim() : name
  }

  return { skinChamp, equippedSkin, skinData, mySkins, canApplySkin, onPickSkin, skinLabel }
}
