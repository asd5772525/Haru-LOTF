<template>
  <div class="cs">
    <div class="cs__main">
      <!-- 手里的英雄 -->
      <section class="la-card mine">
        <div class="mine__head">
          <div class="eyebrow">你现在拿着</div>
          <div v-if="secondsLeft !== null" class="timer">
            <b>{{ secondsLeft }}</b>
            <span>{{ timerLabel }}</span>
          </div>
        </div>

        <div class="champ">
          <ChampionIcon class="champ__portrait" :champion-id="myChampionId || -1" />
          <div class="min-w-0">
            <h1 class="champ__name">{{ championName(myChampionId) || '还没选' }}</h1>
            <div class="champ__meta">
              <template v-if="myInfo">
                海克斯大乱斗 第 {{ myInfo.rank }} / {{ myInfo.total }} · 胜率
                {{ (myInfo.winRate * 100).toFixed(1) }}%
              </template>
              <template v-else-if="gameMode === 'KIWI'">掌盟排行里没有这个英雄</template>
              <template v-else>{{ modeName }}</template>
            </div>
            <div class="verdicts">
              <span v-if="myInfo?.verdict === 'recommended'" class="verdict good" v-tip="'国服海克斯大乱斗排名靠前，建议保留'">荐 · 保留</span>
              <span v-else-if="myInfo?.verdict === 'avoid'" class="verdict bad" v-tip="'国服海克斯大乱斗排名靠后，替补席有更好的就换'">慎 · 能换就换</span>
              <span v-else-if="myInfo" class="verdict">中游</span>
              <span
                v-if="myChampionId && isInPool(myChampionId)"
                v-tip="poolText(myChampionId)"
                class="verdict pool"
                >我的池</span
              >
              <span v-for="w in teamWarnings" :key="w" class="verdict">{{ w }}</span>
              <span
                v-if="myChange"
                class="verdict"
                :class="{ good: myChange.tag === '增强', bad: myChange.tag === '削弱' }"
              >
                {{ myChange.version }} {{ myChange.tag ?? '调整' }}
              </span>
              <button
                v-if="canReroll"
                class="verdict verdict--btn"
                :disabled="rerollsRemaining === 0 || isBusy"
                @click="handleReroll"
              >
                重随（剩 {{ rerollsRemaining }} 次）
              </button>
            </div>
          </div>
        </div>

        <div v-if="myChange" class="patch">
          <span class="patch__title">海克斯大乱斗 {{ myChange.version }} 调整</span>
          <span v-for="(l, i) in myChange.lines" :key="i">{{ l }}</span>
        </div>

        <div class="eyebrow mt-5">我方阵容</div>
        <div class="comp">
          <div class="comp__row">
            <span>伤害</span>
            <div class="bar">
              <i :style="{ width: `${teamStats.physical}%`, background: '#e0844a' }" />
              <i :style="{ width: `${teamStats.magic}%`, background: '#6a8cff' }" />
            </div>
            <em>{{ damageText }}</em>
          </div>
          <div class="comp__row">
            <span>前排</span>
            <div class="bar">
              <i
                :style="{
                  width: `${teamStats.frontline}%`,
                  background: teamStats.frontline < 40 ? 'var(--la-red)' : 'var(--la-teal)'
                }"
              />
            </div>
            <em>{{ teamStats.frontline < 40 ? '不足' : '够用' }}</em>
          </div>
          <div class="comp__row">
            <span>辅助</span>
            <div class="bar">
              <i :style="{ width: `${teamStats.support}%`, background: 'var(--la-gold-2)' }" />
            </div>
            <em>{{ teamStats.support ? '有保护' : '没有辅助' }}</em>
          </div>
        </div>
      </section>

      <!-- 替补席 -->
      <section class="la-card bench">
        <div class="eyebrow">
          替补席 · 点一下就换
          <span class="dim" v-tip="'百分比 = 海克斯大乱斗国服胜率；荐 = 国服排名前 25%，慎 = 后 25%'">（百分比为胜率 ⓘ）</span>
          <span v-if="!canUseBench" class="dim">（现在不能换）</span>
        </div>
        <div v-if="!benchChampions.length" class="dim mt-3">替补席是空的</div>
        <div class="chips">
          <button
            v-for="c in benchChampions"
            :key="c.championId"
            class="chip"
            :class="{
              rec: heroInfo(c.championId)?.verdict === 'recommended',
              warn: heroInfo(c.championId)?.verdict === 'avoid',
              off: !canUseBench || !isChampionSwappable(c.championId),
              pool: isInPool(c.championId)
            }"
            v-tip="benchTip(c.championId)"
            @click="handleSwap(c.championId)"
          >
            <span v-if="heroInfo(c.championId)?.label" class="chip__badge">
              {{ heroInfo(c.championId)!.label }}
            </span>
            <span
              v-if="changes.get(c.championId)"
              class="chip__patch"
              :class="{
                up: changes.get(c.championId)!.tag === '增强',
                down: changes.get(c.championId)!.tag === '削弱'
              }"
              v-tip="`${changes.get(c.championId)!.version} 调整：${changes.get(c.championId)!.lines.join('；')}`"
            >
              {{ changes.get(c.championId)!.tag === '增强' ? '↑' : changes.get(c.championId)!.tag === '削弱' ? '↓' : '±' }}
            </span>
            <ChampionIcon class="chip__icon" :champion-id="c.championId" />
            <span v-if="isInPool(c.championId)" class="chip__pool">我的池</span>
            <small>{{ championName(c.championId) }}</small>
            <span v-if="heroInfo(c.championId)" class="chip__wr">
              {{ (heroInfo(c.championId)!.winRate * 100).toFixed(1) }}%
            </span>
          </button>
        </div>
      </section>

      <!-- 出装 / 符文：沿用英雄数据页的组件 -->
      <section v-if="myChampionId" class="la-card build">
        <div class="eyebrow mb-2">{{ championName(myChampionId) }} · 出装与符文</div>
        <template v-if="buildSynced">
          <AramBuildSynergy />
          <OpggChampionRunes />
          <OpggChampionCoreItems v-if="!hasTencentBuild" />
        </template>
        <div v-else class="dim">{{ isLoading ? '正在读取这个英雄的出装和符文…' : '这个英雄的出装数据没取到，稍后会自动重试' }}</div>
      </section>
    </div>

    <div class="cs__side">
      <section class="la-card side">
        <div class="eyebrow mb-2">
          {{ championName(myChampionId) || '英雄' }} · 海克斯强化优先级
        </div>
        <template v-if="myChampionId && buildSynced">
          <OpggChampionKiwiAugments />
          <div v-if="!kiwiAugments" class="dim">
            {{ isLoading ? '正在读取强化数据…' : '暂时没有这个英雄的强化数据' }}
          </div>
        </template>
        <div v-else-if="myChampionId" class="dim">正在读取强化数据…</div>
        <div v-else class="dim">选好英雄后显示</div>
      </section>

      <section class="la-card side">
        <div class="eyebrow mb-1 flex items-center">
          队友
          <div class="flex-1" />
          <button class="mate__more" v-tip="'在「我的 → 当前对局」看双方近期战绩'" @click="goOngoing">
            近期战绩 →
          </button>
        </div>
        <div v-for="m in teammates" :key="m.cellId" class="mate">
          <ChampionIcon class="mate__icon" round :champion-id="m.championId || -1" />
          <div class="mate__name">
            <StreamerModeMaskedText>
              <template #masked>{{ m.isSelf ? '你' : '队友' }}</template>
              <span>{{ m.name }}</span>
            </StreamerModeMaskedText>
            <span v-if="m.tag" class="flag" v-tip="m.tag">你标记过：{{ m.tag }}</span>
            <small v-if="heroInfo(m.championId)" v-tip="'这个英雄的海克斯大乱斗国服胜率'">
              英雄胜率 {{ (heroInfo(m.championId)!.winRate * 100).toFixed(1) }}%{{
                heroInfo(m.championId)!.label ? `（${heroInfo(m.championId)!.label}）` : ''
              }}
            </small>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import StreamerModeMaskedText from '@renderer-shared/components/StreamerModeMaskedText.vue'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useHaruNews } from '@main-window/composables/useHaruNews'
import { useAramBench } from '@renderer-shared/composables/useAramBench'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { useOngoingGameStore } from '@renderer-shared/shards/ongoing-game/store'
import { useIntervalFn } from '@vueuse/core'
import { useMessage } from 'naive-ui'
import { useRouter } from 'vue-router'
import { computed, onMounted, onUnmounted, ref } from 'vue'

import { useOpgg } from '../opgg/context'
import { useChampionPool } from './use-champion-pool'
import AramBuildSynergy from '../opgg/widgets/AramBuildSynergy.vue'
import OpggChampionCoreItems from '../opgg/widgets/OpggChampionCoreItems.vue'
import OpggChampionKiwiAugments from '../opgg/widgets/OpggChampionKiwiAugments.vue'
import OpggChampionRunes from '../opgg/widgets/OpggChampionRunes.vue'

defineOptions({ name: 'AramChampSelect' })

const lcs = useLeagueClientStore()
const ogs = useOngoingGameStore()
const message = useMessage()
const {
  kiwiAugments,
  isLoading,
  hasTencentBuild,
  championId: opggChampionId,
  changeChampion
} = useOpgg()
// 右侧数据和当前英雄对得上才显示，避免新一局还挂着上一局英雄的出装/强化
const buildSynced = computed(() => !!myChampionId.value && opggChampionId.value === myChampionId.value)

const {
  gameMode,
  heroInfo,
  canUseBench,
  benchChampions,
  isChampionSwappable,
  rerollsRemaining,
  canReroll,
  isBusy,
  swapOrPick,
  reroll
} = useAramBench()

const myChampionId = computed(() => lcs.champSelect.currentChampion || null)
// 我的大乱斗英雄池：替补席 / 重随里常玩、胜率高的英雄标出来
const { pool: championPool, isInPool } = useChampionPool()
const poolText = (id: number) => {
  const c = championPool.value?.byId.get(id)
  return c ? `你的大乱斗战绩：${c.games} 局 ${c.wins} 胜（胜率 ${(c.winRate * 100).toFixed(0)}%）` : ''
}
const benchTip = (id: number) => {
  const t = poolText(id)
  return t && isInPool(id) ? { title: `${championName(id)} · 我的池`, body: t } : championName(id)
}
const myInfo = computed(() => heroInfo(myChampionId.value))

// 海克斯大乱斗版本调整（官网版本公告）
const { latestChampionChanges: changes, loadPatchNotes } = useHaruNews()
const myChange = computed(() => (myChampionId.value ? changes.value.get(myChampionId.value) : null))
onMounted(() => loadPatchNotes())
const championName = (id: number | null | undefined) =>
  id && id > 0 ? (lcs.gameData.champions[id]?.name ?? '') : ''

const modeName = computed(() => (gameMode.value === 'ARAM' ? '极地大乱斗' : '大乱斗'))

// 倒计时：客户端给的是「进入该阶段时还剩多少毫秒」，自己按本地时钟往下数
const now = ref(Date.now())
useIntervalFn(() => (now.value = Date.now()), 500)
const secondsLeft = computed(() => {
  const t = lcs.champSelect.session?.timer
  if (!t || t.isInfinite) return null
  const left = t.adjustedTimeLeftInPhase - (now.value - t.internalNowInEpochMs)
  return Math.max(0, Math.ceil(left / 1000))
})
const timerLabel = computed(() =>
  lcs.champSelect.session?.timer.phase === 'FINALIZATION' ? '秒后开局' : '秒后锁定'
)

// 我方阵容：按客户端给的英雄定位粗分
const teamStats = computed(() => {
  const ids = (lcs.champSelect.session?.myTeam ?? [])
    .map((m) => m.championId)
    .filter((id) => id > 0)
  let physical = 0
  let magic = 0
  let front = 0
  let support = 0
  for (const id of ids) {
    const roles = lcs.gameData.champions[id]?.roles ?? []
    if (roles.includes('mage')) magic++
    else if (roles.some((r) => r === 'marksman' || r === 'assassin' || r === 'fighter')) physical++
    else magic += 0.5
    if (roles.includes('tank')) front += 1
    else if (roles.includes('fighter')) front += 0.6
    if (roles.includes('support')) support++
  }
  const dmg = physical + magic || 1
  return {
    physical: Math.round((physical / dmg) * 100),
    magic: Math.round((magic / dmg) * 100),
    frontline: Math.min(100, Math.round((front / 2) * 100)),
    support: Math.min(100, support * 50)
  }
})
const damageText = computed(() => {
  const { physical, magic } = teamStats.value
  if (physical >= 75) return '物理偏多'
  if (magic >= 75) return '法术偏多'
  return '混合伤害'
})
const teamWarnings = computed(() => {
  const list: string[] = []
  if (teamStats.value.frontline < 40) list.push('队里缺前排')
  if (teamStats.value.physical >= 80) list.push('物理伤害太集中')
  if (teamStats.value.magic >= 80) list.push('法术伤害太集中')
  return list
})

// 队友：名字 + 英雄胜率 + 你给他的标记；近期战绩在「当前对局」
const router = useRouter()
const goOngoing = () => void router.replace({ name: 'ongoing-game' })
const teammates = computed(() => {
  const s = lcs.champSelect.session
  if (!s) return []
  return s.myTeam.map((m) => {
    const summoner = ogs.summoner[m.puuid]
    const name =
      summoner?.gameName ||
      m.gameName ||
      (m.cellId === s.localPlayerCellId ? lcs.summoner.me?.gameName : '') ||
      '队友'
    return {
      cellId: m.cellId,
      championId: m.championId,
      isSelf: m.cellId === s.localPlayerCellId,
      name,
      tag: ogs.savedInfo[m.puuid]?.tag ?? null,
    }
  })
})

const handleSwap = async (championId: number) => {
  if (!canUseBench.value || !isChampionSwappable(championId)) return
  try {
    await swapOrPick(championId)
  } catch (error: any) {
    message.warning(`换英雄失败：${error?.message ?? error}`)
  }
}

const handleReroll = async () => {
  try {
    await reroll()
  } catch (error: any) {
    message.warning(`重随失败：${error?.message ?? error}`)
  }
}

// 当前英雄的数据没对上（请求失败或被打断）时每 5 秒补一次
const resyncTimer = window.setInterval(() => {
  const id = myChampionId.value
  if (id && !buildSynced.value && !isLoading.value) void changeChampion(id)
}, 5000)
onUnmounted(() => window.clearInterval(resyncTimer))
</script>

<style scoped>
.cs {
  display: flex;
  gap: 16px;
  padding: 18px 22px 24px;
  align-items: flex-start;
}

.cs__main {
  flex: 1.25;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.cs__side {
  width: 400px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

@media (max-width: 1100px) {
  .cs {
    flex-direction: column;
  }

  .cs__side {
    width: 100%;
  }
}

.eyebrow {
  font-size: 12px;
  letter-spacing: 2px;
  font-weight: 700;
  color: var(--la-dim);
}

.dim {
  font-size: 12px;
  color: var(--la-dim);
  letter-spacing: 0;
  font-weight: 400;
}

.mine {
  padding: 22px 24px;
  background:
    linear-gradient(140deg, rgba(22, 80, 74, 0.35), rgba(18, 18, 21, 0.92) 60%),
    rgba(18, 18, 21, 0.9);
  border-color: rgba(63, 208, 194, 0.28);
}

.mine__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.timer {
  position: absolute;
  top: 18px;
  right: 24px;
  text-align: right;
}

.timer b {
  display: block;
  font-size: 42px;
  line-height: 1;
  font-weight: 800;
  color: var(--la-teal);
}

.timer span {
  font-size: 12px;
  letter-spacing: 2px;
  color: var(--la-dim);
}

.champ {
  display: flex;
  gap: 20px;
  align-items: center;
  margin-top: 8px;
}

.champ__portrait {
  width: 110px;
  height: 110px;
  border-radius: 18px;
  border: 2px solid var(--la-gold-2);
  overflow: hidden;
  flex-shrink: 0;
}

.champ__name {
  font-size: 28px;
  font-weight: 800;
  color: #fff;
}

.champ__meta {
  margin-top: 2px;
  color: var(--la-dim);
  font-size: 13px;
}

.verdicts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.verdict {
  padding: 3px 10px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  background: var(--la-panel-2);
  color: var(--la-dim);
  border: 0;
}

.verdict.good {
  background: var(--la-teal-bg);
  color: var(--la-teal);
}

.verdict.bad {
  background: rgba(255, 107, 107, 0.16);
  color: var(--la-red);
}

.verdict--btn {
  cursor: pointer;
  color: var(--la-gold-1);
}

.verdict--btn:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.build {
  padding: 16px 18px;
}

.comp {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.comp__row {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 13px;
}

.comp__row > span {
  width: 40px;
  color: var(--la-dim);
}

.bar {
  flex: 1;
  max-width: 420px;
  height: 8px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.07);
  display: flex;
  overflow: hidden;
}

.bar i {
  display: block;
  height: 100%;
  transition: width 0.3s var(--la-ease-out);
}

.comp__row em {
  font-style: normal;
  font-size: 12px;
  color: var(--la-dim);
}

.bench {
  padding: 16px 18px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}

.chip {
  position: relative;
  width: 88px;
  padding: 8px 0 6px;
  border-radius: 10px;
  background: var(--la-panel-2);
  border: 1px solid var(--la-line);
  color: inherit;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  transition:
    border-color 0.2s,
    transform 0.1s;
}

.chip:hover {
  border-color: var(--la-gold-border);
}

.chip:active {
  transform: scale(0.97);
}

.chip.rec {
  border-color: rgba(63, 208, 194, 0.45);
}

.chip.pool {
  border-color: rgba(212, 175, 55, 0.75);
  box-shadow: 0 0 10px rgba(212, 175, 55, 0.25);
}

.chip__pool {
  margin-top: -9px;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 10px;
  line-height: 14px;
  font-weight: 800;
  color: #1a1408;
  background: #d4af37;
  white-space: nowrap;
  z-index: 1;
}

.verdict.pool {
  color: #f4dc8c;
  border-color: rgba(212, 175, 55, 0.6);
}

.chip.off {
  cursor: not-allowed;
  filter: grayscale(0.7);
  opacity: 0.7;
}

.chip__icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  overflow: hidden;
  margin-bottom: 5px;
}

.chip small {
  font-size: 12px;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chip__wr {
  font-size: 11px;
  color: var(--la-dim);
}

.chip__badge {
  position: absolute;
  top: -6px;
  right: -4px;
  padding: 0 6px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 800;
  z-index: 1;
}

.chip.rec .chip__badge {
  background: var(--la-teal);
  color: #06201d;
}

.chip.warn .chip__badge {
  background: var(--la-red);
  color: #2a0507;
}

.side {
  padding: 16px 18px;
}

.mate {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--la-line);
}

.mate:last-child {
  border-bottom: 0;
}

.mate__icon {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
}

.mate__name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
}

.mate__name small {
  display: block;
  color: var(--la-dim);
  font-size: 12px;
}

.flag {
  margin-left: 6px;
  padding: 0 6px;
  border-radius: 5px;
  font-size: 11px;
  background: rgba(255, 107, 107, 0.16);
  color: var(--la-red);
}

.mate__more {
  border: 0;
  background: transparent;
  padding: 0;
  font-size: 11px;
  color: var(--la-gold-2, #c8aa6e);
  cursor: pointer;
}

.patch {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px dashed var(--la-line);
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
}

.patch__title {
  width: 100%;
  font-weight: 700;
  color: var(--la-gold-2);
}

.chip__patch {
  position: absolute;
  top: 2px;
  left: 4px;
  z-index: 1;
  font-size: 11px;
  font-weight: 800;
  color: var(--la-gold-2);
}

.chip__patch.up {
  color: var(--la-teal);
}

.chip__patch.down {
  color: var(--la-red);
}
</style>
