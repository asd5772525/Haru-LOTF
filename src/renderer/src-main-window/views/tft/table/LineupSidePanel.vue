<template>
  <!-- 1.6.81 阵容详情栏（B7）：头部评级 + 名称 + 标签 → 站位（4×7 棋盘，有站位时）→ 运营节奏 → 装备分配 → 羁绊 → 转型路线；底部固定 复制阵容码 / 加入我的阵容 -->
  <div class="sp">
    <div ref="scrollEl" class="sp__scroll">
      <div class="sp__head">
        <TierBadge :tier="tier ?? lineup.quality" :size="48" />
        <div class="sp__hd">
          <div class="sp__name" :title="lineup.name">{{ lineup.name }}</div>
          <div class="sp__tags">
            <span v-if="lineup.needLevel" class="sp__tag">{{ lineup.needLevel }} 级成型</span>
            <TempoBadge :lineup="lineup" />
            <span v-if="lineup.author" class="sp__meta" :title="lineup.author">{{ lineup.author }}</span>
          </div>
        </div>
      </div>

      <slot name="top" />

      <template v-if="hasBoard">
        <div class="sp__title"><i />站位图<small>4 × 7 棋盘</small></div>
        <LineupDetail
          :lineup="lineup"
          hide-tempo
          hide-routes
          :board-cell="boardCell"
          class="sp__detail"
        />
      </template>

      <template v-if="hasTempo">
        <div class="sp__title"><i />运营节奏</div>
        <TempoCard :lineup="lineup" show-text />
      </template>

      <template v-if="itemHeroes.length">
        <div class="sp__title"><i />装备分配</div>
        <div class="sp__items">
          <div v-for="h in itemHeroes" :key="h.heroId + h.location" class="sp__ir">
            <TftChampionAvatar
              :champion="chessById.get(h.heroId)"
              :fallback="h.heroId"
              :size="28"
              :carry="carries.has(h.heroId)"
            />
            <span class="sp__hn" :title="chessById.get(h.heroId)?.name ?? h.heroId">{{
              chessById.get(h.heroId)?.name ?? h.heroId
            }}</span>
            <img
              v-for="(e, i) in h.equipment"
              :key="i"
              class="sp__eq"
              :src="equipByKey.get(e)?.image"
              :title="equipByKey.get(e)?.name ?? e"
              alt=""
              loading="lazy"
            />
          </div>
        </div>
      </template>

      <template v-if="traitList.length">
        <div class="sp__title"><i />羁绊</div>
        <div class="sp__traits">
          <span
            v-for="t in traitList"
            :key="t.id"
            class="sp__trait"
            :class="{ 'is-on': t.active > 0 }"
            :title="t.next ? `${t.name}：下一档需要 ${t.next} 个` : `${t.name}：已满档`"
          >
            <img v-if="t.image" :src="t.image" alt="" loading="lazy" />{{ t.count }} {{ t.name }}
          </span>
        </div>
      </template>

      <TransitionRoutes
        v-if="routes"
        :lineup="lineup"
        class="mt-4"
        clickable
        :limit="8"
        @select="(x) => emit('select', x)"
      />
      <slot />
    </div>

    <div class="sp__foot">
      <CopyButton
        primary
        size="small"
        label="复制阵容码"
        class="sp__btn"
        :action="() => copyQuiet(lineup.heroes.map((h) => h.heroId))"
      />
      <NButton size="small" class="sp__btn" :loading="adding" @click="addMine">
        {{ added ? '已加入 ✓' : '加入我的阵容' }}
      </NButton>
      <OverlayButton :lineup="lineup" size="small" short />
    </div>
  </div>
</template>

<script setup lang="ts">
import { carryHeroIds, lineupTraits, tempoCard } from '@shared/tft/lineup-insights'
import { buildTeamCodeFromIds } from '@shared/tft/team-code'
import { type TftLineup, parseBoardLocation } from '@shared/tft/tencent-data'
import { NButton, useMessage } from 'naive-ui'
import { useElementSize } from '@vueuse/core'
import { computed, ref, watch } from 'vue'

import CopyButton from '../CopyButton.vue'
import LineupDetail from '../LineupDetail.vue'
import OverlayButton from '../OverlayButton.vue'
import TempoBadge from '../TempoBadge.vue'
import TempoCard from '../TempoCard.vue'
import TftChampionAvatar from '../TftChampionAvatar.vue'
import TransitionRoutes from '../TransitionRoutes.vue'
import { useMyLineups } from '../use-my-lineups'
import { useTeamCode } from '../use-team-code'
import { useTftData } from '../use-tft-data'
import TierBadge from './TierBadge.vue'

const props = withDefaults(
  defineProps<{ lineup: TftLineup; tier?: string; routes?: boolean }>(),
  { routes: true }
)
const emit = defineEmits<{ select: [lineup: TftLineup] }>()

const { chessById, equipByKey, traits } = useTftData()
const { copyQuiet, ensureTeamPlanner } = useTeamCode()
const message = useMessage()

// 棋盘宽 = 7.5 格 + 6 个 4px 间隔 + 内边距 22 + 边框 2：按详情栏内容宽度算格子，放不下时缩小，不再横向溢出
const scrollEl = ref<HTMLElement>()
const { width: scrollW } = useElementSize(scrollEl)
const boardCell = computed(() => {
  const w = scrollW.value // contentRect，不含内边距
  if (w <= 0) return 40
  return Math.max(28, Math.min(46, Math.floor((w - 24 - 24) / 7.5)))
})
const carries = computed(() => carryHeroIds(props.lineup))
const itemHeroes = computed(() => props.lineup.heroes.filter((h) => h.equipment.length))
const traitList = computed(() => lineupTraits(props.lineup, chessById.value, traits.value))
const hasBoard = computed(() => props.lineup.heroes.some((h) => !!parseBoardLocation(h.location)))
const hasTempo = computed(() => {
  const c = tempoCard(props.lineup)
  return !!c.label || c.levels.length > 0 || !!c.text
})

// 加入我的阵容：按当前客户端的阵容规划器生成阵容码后存进「我的阵容」
const mine = useMyLineups()
const adding = ref(false)
const added = ref(false)
watch(
  () => props.lineup.id,
  () => (added.value = false)
)
const addMine = async () => {
  if (adding.value || added.value) return
  adding.value = true
  try {
    const planner = await ensureTeamPlanner()
    if (!planner) {
      message.warning('需要先连接游戏客户端，才能生成和当前版本一致的阵容码')
      return
    }
    const r = buildTeamCodeFromIds(
      props.lineup.heroes.map((h) => h.heroId),
      planner
    )
    if (!r.matched.length) {
      message.warning('客户端里找不到这些英雄，可能资料库和客户端赛季不一致')
      return
    }
    await mine.save({
      name: props.lineup.name,
      code: r.code,
      images: [],
      tier: props.tier ?? props.lineup.quality,
      author: props.lineup.author || undefined
    })
    added.value = true
    message.success('已加入「我的阵容」')
  } catch (e) {
    message.warning(`加入失败：${e instanceof Error ? e.message : String(e)}`)
  } finally {
    adding.value = false
  }
}
</script>

<style scoped>
.sp {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
.sp__scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 14px 10px;
}
.sp__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(200, 170, 110, 0.16);
}
.sp__hd {
  min-width: 0;
  flex: 1;
}
.sp__name {
  font-size: 18px;
  font-weight: 700;
  color: #f4ecd6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sp__tags {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}
.sp__tag {
  flex-shrink: 0;
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  line-height: 18px;
  color: #9fd8d2;
  background: rgba(10, 200, 185, 0.1);
  border: 1px solid rgba(10, 200, 185, 0.3);
}
.sp__meta {
  min-width: 0;
  font-size: 12px;
  color: var(--la-text-3);
  overflow: hidden;
  text-overflow: ellipsis;
}
.sp__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: #ecd8a8;
  white-space: nowrap;
}
.sp__title i {
  width: 7px;
  height: 7px;
  transform: rotate(45deg);
  border: 1px solid var(--hx-gold);
}
.sp__title small {
  margin-left: auto;
  font-size: 11px;
  font-weight: 400;
  color: var(--la-text-3);
}
.sp__items {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.sp__ir {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.sp__hn {
  width: 64px;
  flex-shrink: 0;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sp__eq {
  width: 26px;
  height: 26px;
  border-radius: 3px;
  box-shadow: 0 0 0 1px rgba(200, 170, 110, 0.35);
}
.sp__traits {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.sp__trait {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 7px 1px 2px;
  border-radius: 3px;
  font-size: 12px;
  white-space: nowrap;
  color: var(--la-text-2);
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.sp__trait.is-on {
  color: #ecd8a8;
  border-color: rgba(200, 170, 110, 0.45);
}
.sp__trait img {
  width: 16px;
  height: 16px;
}
.sp__foot {
  flex-shrink: 0;
  display: flex;
  gap: 8px;
  padding: 10px 14px 12px;
  border-top: 1px solid rgba(200, 170, 110, 0.18);
  background: rgba(8, 12, 20, 0.9);
}
.sp__btn {
  flex: 1;
  min-width: 0;
}
</style>
