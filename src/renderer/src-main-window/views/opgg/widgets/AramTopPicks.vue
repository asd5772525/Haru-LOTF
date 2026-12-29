<template>
  <!-- 1.6.54：本版前五，点卡片进出装。1.6.60：跟英雄榜同一来源（国服 / 全球），样本少的不算 -->
  <div v-if="top.length" class="atp">
    <div class="atp-head">
      <span class="atp-title">本版前五</span>
      <span class="atp-sub">{{ sourceLabel }}{{ t1Count ? ` · T1 共 ${t1Count} 个` : '' }}{{ versionLabel ? ` · ${versionLabel}` : '' }}</span>
    </div>
    <div class="atp-grid">
      <button v-for="(c, i) in top" :key="c.id" class="atp-card" @click="setTab('champion', c.id)">
        <span class="atp-no">{{ i + 1 }}</span>
        <ChampionIcon class="atp-icon" :champion-id="c.id" />
        <span class="atp-text">
          <b>{{ lcs.gameData.championName(c.id) }}</b>
          <small>
            <span :class="['atp-wr', wrClass(c.winRate)]">{{ pct(c.winRate) }}</span>
            <span class="atp-pr">登场 {{ pct(c.pickRate) }}</span>
          </small>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { computed } from 'vue'

import { topPicks } from '@shared/haru/aram-hero-board'

import { championFilterText } from '../champion-filter'
import { useOpgg } from '../context'
import { useAramBoard } from '../use-aram-board'

const lcs = useLeagueClientStore()
const { setTab, version } = useOpgg()
const { rows, source, heroRank, lowSampleThreshold } = useAramBoard()

const top = computed(() => (championFilterText.value ? [] : topPicks(rows.value, lowSampleThreshold.value, 5)))
const t1Count = computed(() => rows.value.filter((c) => c.tier === 1 || c.tier === 0).length)
const sourceLabel = computed(() => (source.value === 'tencent' ? '国服' : 'OP.GG 全球'))
const versionLabel = computed(() => (source.value === 'tencent' ? (heroRank.value?.patch ?? '') : (version.value ?? '')))

const pct = (r: number | null | undefined) => (typeof r === 'number' ? `${(r * 100).toFixed(1)}%` : '-')
const wrClass = (r: number | null | undefined) =>
  typeof r !== 'number' ? '' : r >= 0.53 ? 'good' : r < 0.48 ? 'bad' : ''
</script>

<style scoped>
.atp-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 2px 2px 6px;
}
.atp-title {
  font-size: 13px;
  font-weight: 700;
  color: #e9cf7f;
}
.atp-sub {
  font-size: 11px;
  opacity: 0.55;
}
.atp-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}
.atp-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 10px 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.07);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015));
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.atp-card:hover {
  border-color: rgba(200, 170, 110, 0.45);
  background: linear-gradient(180deg, rgba(200, 170, 110, 0.1), rgba(255, 255, 255, 0.02));
}
.atp-no {
  position: absolute;
  top: 4px;
  left: 6px;
  font-size: 10px;
  opacity: 0.45;
}
.atp-icon {
  width: 42px !important;
  height: 42px !important;
  flex-shrink: 0;
  /* 1.6.63：头像改方框（圆角 6px） */
  border-radius: 6px;
  overflow: hidden;
  box-shadow: 0 0 0 2px rgba(200, 170, 110, 0.35);
}
.atp-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.atp-text b {
  font-size: 13.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.atp-text small {
  display: flex;
  flex-wrap: wrap;
  column-gap: 6px;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
}
.atp-wr.good {
  color: #6fdc8c;
}
.atp-wr.bad {
  color: #ff7a7a;
}
.atp-pr {
  opacity: 0.55;
}
@media (max-width: 1000px) {
  .atp-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .atp-card:nth-child(n + 4) {
    display: none;
  }
}
</style>
