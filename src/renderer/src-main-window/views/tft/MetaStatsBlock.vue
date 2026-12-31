<template>
  <!-- 1.6.42 高分段阵容的统计块：节奏节点、成型等级分布、主C 毕业装 / 替代装 -->
  <div class="msb">
    <div class="msb__grid">
      <div class="msb__kv"><span>均名</span><b>{{ m.stats.avgRank.toFixed(2) }}</b></div>
      <div class="msb__kv"><span>前四</span><b>{{ pct(m.stats.top4) }}</b></div>
      <div class="msb__kv"><span>吃鸡</span><b>{{ pct(m.stats.top1) }}</b></div>
      <div class="msb__kv"><span>场次</span><b>{{ m.stats.games.toLocaleString('zh-CN') }}</b></div>
    </div>

    <div class="msb__title">节奏（{{ m.levels.length ? '按最终等级分布选模板' : '按棋子数估计，点开后用等级分布修正' }}）</div>
    <div class="msb__steps">
      <span v-for="(s, i) in m.steps" :key="i" class="msb__step" :title="s.text">
        <b>{{ s.at }}</b> {{ s.title }}
      </span>
    </div>

    <template v-if="m.levels.length">
      <div class="msb__title">最终等级分布</div>
      <div class="msb__levels">
        <div v-for="lv in m.levels" :key="lv.level" class="msb__lv">
          <span class="msb__lv-k">{{ lv.level }} 级</span>
          <span class="msb__lv-bar"><i :style="{ width: `${Math.max(2, lv.pct * 100)}%` }" /></span>
          <span class="msb__lv-v">{{ pct(lv.pct) }} · 均名 {{ lv.avgRank.toFixed(1) }}</span>
        </div>
      </div>
    </template>

    <div class="msb__title">主C 装备</div>
    <div class="msb__items">
      <TftChampionAvatar :champion="chessById.get(m.carryHeroId)" :size="28" carry />
      <span v-for="k in m.bis" :key="k" class="equip-chip">
        <img :src="equipByKey.get(k)?.image" loading="lazy" />{{ equipByKey.get(k)?.name ?? k }}
      </span>
    </div>
    <div v-if="m.altItems.length" class="msb__alt">
      均名更好的替代：
      <span v-for="a in m.altItems" :key="a.key" class="equip-chip is-alt" :title="`出场 ${pct(a.useRate)}`">
        <img :src="equipByKey.get(a.key)?.image" loading="lazy" />{{ equipByKey.get(a.key)?.name ?? a.key }}
        <small>{{ a.avgRank.toFixed(2) }}</small>
      </span>
    </div>

    <div v-if="loading" class="msb__note">正在获取等级分布 / 站位（掌盟站位接口较慢）…</div>
    <div v-else-if="!m.detailed && m.source === 'zm'" class="msb__note">详情还没加载</div>
    <div class="msb__note" :title="noteTitle">
      {{ m.sourceLabel }} · 统计 {{ m.statDate }}<template v-if="m.variants > 1"> · 合并 {{ m.variants }} 个变体</template
      ><template v-if="m.guide"> · 文字思路借用攻略「{{ m.guide.name }}」（{{ m.guide.author }}）</template
      ><template v-else> · 提示由数据生成</template>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { MetaTftLineup } from '@shared/tft/meta-normalize'
import { computed } from 'vue'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTftData } from './use-tft-data'

const props = defineProps<{ lineup: MetaTftLineup; loading?: boolean }>()
const m = computed(() => props.lineup.meta)
const noteTitle = computed(() => {
  const x = m.value
  return (
    `${x.sourceLabel} · 统计 ${x.statDate}${x.variants > 1 ? ` · 合并 ${x.variants} 个变体` : ''}` +
    (x.guide ? ` · 文字思路借用攻略「${x.guide.name}」（${x.guide.author}）` : ' · 提示由数据生成')
  )
})
const { chessById, equipByKey } = useTftData()
const pct = (x: number) => `${(x * 100).toFixed(1)}%`
</script>

<style scoped>
.msb {
  font-size: var(--la-fs-xs);
  color: var(--la-text-1);
}
.msb__grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.msb__kv {
  display: flex;
  flex-direction: column;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid var(--la-hairline);
}
.msb__kv span {
  color: var(--la-text-3);
}
.msb__kv b {
  font-size: var(--la-fs-title);
  font-variant-numeric: tabular-nums;
  color: #f4ecd6;
}
.msb__title {
  margin: 12px 0 6px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--la-gold-1);
}
.msb__steps {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.msb__step {
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid rgba(10, 200, 185, 0.35);
  background: rgba(10, 200, 185, 0.07);
  white-space: nowrap;
}
.msb__step b {
  color: #0ac8b9;
}
.msb__levels {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.msb__lv {
  display: grid;
  grid-template-columns: 38px 1fr 130px;
  align-items: center;
  gap: 8px;
}
.msb__lv-bar {
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.msb__lv-bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--la-gold, #c8aa6e), #0ac8b9);
}
.msb__lv-v {
  color: var(--la-text-2);
  font-variant-numeric: tabular-nums;
}
.msb__items,
.msb__alt {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
.msb__alt {
  margin-top: 6px;
  color: var(--la-text-3);
}
.equip-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px 1px 2px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.equip-chip img {
  width: 16px;
  height: 16px;
  border-radius: 3px;
}
.equip-chip small {
  color: var(--la-text-3);
}
.equip-chip.is-alt {
  color: var(--la-text-2);
}
.msb__note {
  margin-top: 8px;
  color: var(--la-text-3);
  line-height: 1.5;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
