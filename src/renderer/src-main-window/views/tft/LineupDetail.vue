<template>
  <div class="lineup-detail">
    <div class="mb-2 flex flex-wrap items-center gap-2">
      <div class="stage-switch">
        <button
          v-for="s in stages"
          :key="s.key"
          class="stage-switch__item"
          :class="{ 'is-active': stage === s.key }"
          :disabled="!s.heroes.length"
          @click="stage = s.key"
        >
          {{ s.label }}
          <span v-if="s.hint" class="la-meta">{{ s.hint }}</span>
        </button>
      </div>
      <CopyButton
        :label="`复制${current.label}阵容码`"
        :disabled="!current.heroes.length"
        :action="() => copyQuiet(current.heroes.map((h) => h.heroId))"
      />
      <OverlayButton :lineup="lineup" />
    </div>

    <Transition name="la-fade" mode="out-in">
      <TftBoard :key="stage" :heroes="current.heroes" :cell="boardCell" />
    </Transition>

    <div v-if="lineup.hexRecommend.length || lineup.hexReplace.length" class="mt-3">
      <div class="la-meta mb-1 text-xs">作者推荐的强化符文（赛前参考，不含胜率）</div>
      <div class="flex flex-wrap gap-1.5">
        <NTooltip v-for="k in lineup.hexRecommend" :key="k">
          <template #trigger>
            <span class="hex-chip is-main">
              <img v-if="hexByKey.get(k)?.image" :src="hexByKey.get(k)!.image" loading="lazy" />
              {{ hexByKey.get(k)?.name ?? k }}
            </span>
          </template>
          <div class="max-w-64 text-xs">{{ hexByKey.get(k)?.description || k }}</div>
        </NTooltip>
        <NTooltip v-for="k in lineup.hexReplace" :key="'r' + k">
          <template #trigger>
            <span class="hex-chip">
              <img v-if="hexByKey.get(k)?.image" :src="hexByKey.get(k)!.image" loading="lazy" />
              {{ hexByKey.get(k)?.name ?? k }}
            </span>
          </template>
          <div class="max-w-64 text-xs">{{ hexByKey.get(k)?.description || k }}</div>
        </NTooltip>
      </div>
    </div>

    <TempoCard v-if="!hideTempo" :lineup="lineup" class="mt-3" />
    <TransitionRoutes
      v-if="!hideRoutes"
      :lineup="lineup"
      class="mt-3"
      :clickable="routesClickable"
      @select="(l) => emit('select', l)"
    />

    <div class="mt-3 grid gap-2 text-xs leading-relaxed">
      <InfoBlock v-if="lineup.earlyInfo" title="前期过渡">{{ lineup.earlyInfo }}</InfoBlock>
      <InfoBlock v-if="lineup.dTimeInfo" title="D 牌节奏">{{ lineup.dTimeInfo }}</InfoBlock>
      <InfoBlock v-if="lineup.equipmentInfo" title="出装">{{ lineup.equipmentInfo }}</InfoBlock>
      <InfoBlock v-if="lineup.hexInfo" title="强化符文思路">{{ lineup.hexInfo }}</InfoBlock>
      <InfoBlock v-if="lineup.locationInfo" title="站位">{{ lineup.locationInfo }}</InfoBlock>
    </div>
    <div class="la-meta mt-2 text-xs">
      作者 {{ lineup.author || '-' }} · 更新 {{ lineup.updatedAt }}
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TftLineup } from '@shared/tft/tencent-data'
import { NTooltip } from 'naive-ui'
import { computed, defineComponent, h, ref } from 'vue'

import CopyButton from './CopyButton.vue'
import OverlayButton from './OverlayButton.vue'
import TempoCard from './TempoCard.vue'
import TftBoard from './TftBoard.vue'
import TransitionRoutes from './TransitionRoutes.vue'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const props = defineProps<{
  lineup: TftLineup
  hideTempo?: boolean
  hideRoutes?: boolean
  routesClickable?: boolean
  /** 棋盘格子边长（详情栏按宽度算，默认 46） */
  boardCell?: number
}>()
const emit = defineEmits<{ select: [lineup: TftLineup] }>()

const { hexByKey } = useTftData()
const { copyQuiet } = useTeamCode()

const InfoBlock = defineComponent({
  props: { title: { type: String, required: true } },
  setup(p, { slots }) {
    return () =>
      h('div', { class: 'info-block' }, [
        h('div', { class: 'info-block__title' }, p.title),
        h('div', { class: 'whitespace-pre-wrap opacity-85' }, slots.default?.())
      ])
  }
})

type StageKey = 'early' | 'mid' | 'final'

const stages = computed(() => {
  const l = props.lineup
  return [
    {
      key: 'early' as StageKey,
      label: '前期',
      hint: [l.needLevelEarly ? `${l.needLevelEarly}级` : '', l.earlyRound]
        .filter(Boolean)
        .join(' '),
      heroes: l.earlyHeroes
    },
    {
      key: 'mid' as StageKey,
      label: '过渡',
      hint: [l.needLevelMid ? `${l.needLevelMid}级` : '', l.midRound].filter(Boolean).join(' '),
      heroes: l.midHeroes
    },
    {
      key: 'final' as StageKey,
      label: '成型',
      hint: l.needLevel ? `${l.needLevel}级` : '',
      heroes: l.heroes
    }
  ]
})

const stage = ref<StageKey>('final')
const current = computed(() => stages.value.find((s) => s.key === stage.value)!)

defineExpose({ setStage: (s: StageKey) => (stage.value = s) })
</script>

<style scoped>
.stage-switch {
  display: inline-flex;
  padding: 2px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(200, 170, 110, 0.18);
}
.stage-switch__item {
  appearance: none;
  border: 0;
  background: transparent;
  cursor: pointer;
  padding: 2px 10px;
  border-radius: 6px;
  font-size: 12px;
  color: #b9b29c;
  transition:
    background-color 0.2s,
    color 0.2s,
    transform 0.1s;
}
.stage-switch__item:not(:disabled):hover {
  color: #ecd8a8;
}
.stage-switch__item:not(:disabled):active {
  transform: scale(0.96);
}
.stage-switch__item:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.stage-switch__item.is-active {
  background: linear-gradient(180deg, #e3cb92, #a98a52);
  color: #1a1405;
  font-weight: 700;
}
.hex-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px 1px 2px;
  border-radius: 999px;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.hex-chip.is-main {
  border-color: rgba(200, 170, 110, 0.5);
  color: #ecd8a8;
}
.hex-chip img {
  width: 18px;
  height: 18px;
  border-radius: 999px;
}
:deep(.info-block) {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.03);
  border-left: 2px solid rgba(200, 170, 110, 0.5);
}
:deep(.info-block__title) {
  margin-bottom: 2px;
  font-weight: 600;
  color: #e9cf7f;
}
</style>
