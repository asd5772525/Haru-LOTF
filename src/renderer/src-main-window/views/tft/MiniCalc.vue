<template>
  <!-- 追三 / 利息小计算器（1.6.36）：阵容页右栏底部，常驻、可展开。算法与「工具资料 › 追三概率 / 升级与利息」相同 -->
  <section class="mc">
    <button type="button" class="mc__head" :aria-expanded="open" @click="open = !open">
      <span class="mc__title">追三 / 利息</span>
      <span class="mc__sum">{{ level }} 级 · {{ cost }} 费 · 已有 {{ owned }} · 场上见 {{ taken }} · {{ gold }} 金</span>
      <span class="mc__more">{{ open ? '收起' : '展开' }} ›</span>
    </button>
    <div class="mc__stats">
      <div class="mc__stat">
        <div class="mc__label">{{ gold }} 金内追到 {{ target === 9 ? '3★' : '2★' }}</div>
        <div class="mc__num" :class="{ 'is-bad': !roll.possible }">
          {{ roll.possible ? pct(roll.successChance) : '卡不够' }}
        </div>
      </div>
      <div class="mc__stat">
        <div class="mc__label">本回合利息 · 可花不掉档</div>
        <div class="mc__num">+{{ interest }}<small> · {{ spendable }} 金</small></div>
      </div>
    </div>
    <div v-if="open" class="mc__form">
      <label>等级<NInputNumber v-model:value="level" size="small" :min="1" :max="10" /></label>
      <label>
        费用
        <div class="la-segmented mc__seg">
          <button
            v-for="c in [1, 2, 3, 4, 5]"
            :key="c"
            type="button"
            class="la-segmented__item"
            :class="{ 'is-active': cost === c }"
            @click="cost = c"
          >
            {{ c }}
          </button>
        </div>
      </label>
      <label>已有几张<NInputNumber v-model:value="owned" size="small" :min="0" :max="9" /></label>
      <label>场上已见<NInputNumber v-model:value="taken" size="small" :min="0" :max="30" /></label>
      <label>金币<NInputNumber v-model:value="gold" size="small" :min="0" :max="999" /></label>
      <label>
        目标
        <div class="la-segmented mc__seg">
          <button type="button" class="la-segmented__item" :class="{ 'is-active': target === 3 }" @click="target = 3">2★</button>
          <button type="button" class="la-segmented__item" :class="{ 'is-active': target === 9 }" @click="target = 9">3★</button>
        </div>
      </label>
      <div class="mc__note">
        按当前版本卡池和商店概率估算，只算刷新费；同费其他英雄被拿走的不计入。完整版在「工具资料 › 追三概率」。
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { interestOf, spendableKeepingInterest } from '@shared/tft/economy'
import { calculateRoll } from '@shared/tft/odds'
import { countDistinctByCost } from '@shared/tft/tencent-data'
import { NInputNumber } from 'naive-ui'
import { computed, ref } from 'vue'

import { useTftData } from './use-tft-data'

const { chess } = useTftData()

const open = ref(false)
const level = ref<number | null>(8)
const cost = ref(4)
const owned = ref<number | null>(2)
const taken = ref<number | null>(0)
const gold = ref<number | null>(50)
const target = ref<3 | 9>(3)

const distinct = computed(() => countDistinctByCost(chess.value))
const roll = computed(() =>
  calculateRoll({
    level: level.value ?? 8,
    cost: cost.value,
    owned: owned.value ?? 0,
    takenByOthers: taken.value ?? 0,
    sameCostTakenOthers: 0,
    distinctChampions: distinct.value[cost.value] || 1,
    gold: gold.value ?? 0,
    target: target.value
  })
)
const interest = computed(() => interestOf(gold.value ?? 0))
const spendable = computed(() => spendableKeepingInterest(gold.value ?? 0))
const pct = (v: number) => `${Math.round(v * 100)}%`
</script>

<style scoped>
.mc {
  border-radius: var(--la-radius-m);
  border: 1px solid var(--la-gold-border);
  background: rgba(16, 16, 19, 0.92);
  padding: 10px 14px 12px;
}
.mc__head {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: var(--la-hit);
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  text-align: left;
}
.mc__title {
  font-size: var(--la-fs-body);
  font-weight: 600;
  color: var(--la-gold-1);
}
.mc__sum {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--la-fs-xs);
  color: var(--la-text-3);
  text-align: right;
}
.mc__more {
  font-size: var(--la-fs-xs);
  color: var(--la-text-2);
}
.mc__head:hover .mc__more {
  color: var(--la-gold-1);
}
.mc__stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 6px;
}
.mc__stat {
  padding: 6px 10px;
  border-radius: var(--la-radius-s);
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
}
.mc__label {
  font-size: var(--la-fs-xs);
  color: var(--la-text-2);
}
.mc__num {
  font-size: var(--la-fs-num);
  font-weight: 700;
  line-height: 1.2;
  color: var(--la-text-1);
}
.mc__num small {
  font-size: var(--la-fs-xs);
  font-weight: 400;
  color: var(--la-text-2);
}
.mc__num.is-bad {
  font-size: var(--la-fs-title);
  color: var(--la-bad);
}
.mc__form {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 10px;
  margin-top: 10px;
}
.mc__form label {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: var(--la-fs-xs);
  color: var(--la-text-2);
}
.mc__seg {
  align-self: flex-start;
}
.mc__seg :deep(.la-segmented__item),
.mc__seg .la-segmented__item {
  padding: 2px 9px;
}
.mc__note {
  grid-column: 1 / -1;
  font-size: var(--la-fs-xs);
  color: var(--la-text-3);
}
</style>
