<template>
  <section class="pool la-card">
    <div class="pool__head">
      <span class="pool__title">我的大乱斗英雄池</span>
      <span class="pool__sub">
        <template v-if="pool">最近 {{ pool.total }} 局极地 / 海克斯大乱斗</template>
        <template v-else-if="loading">正在读战绩…</template>
        <template v-else-if="!lcs.isConnected">连上英雄联盟客户端后从战绩里统计</template>
        <template v-else-if="error">战绩没读到：{{ error }}</template>
        <template v-else>战绩里还没有大乱斗对局</template>
      </span>
      <button v-if="lcs.isConnected" class="pool__refresh" :disabled="loading" @click="load(true)">
        {{ loading ? '更新中' : '更新' }}
      </button>
    </div>
    <div v-if="pool" class="pool__cols">
      <div class="pool__col">
        <div class="pool__label">最常玩</div>
        <div class="pool__list">
          <button
            v-for="c in pool.mostPlayed"
            :key="c.championId"
            v-tip="tipOf(c)"
            class="pool__item"
            @click="$emit('pick', c.championId)"
          >
            <ChampionIcon class="pool__icon" :champion-id="c.championId" />
            <span class="pool__name">{{ name(c.championId) }}</span>
            <small>{{ c.games }} 局 · {{ pct(c.winRate) }}</small>
          </button>
        </div>
      </div>
      <div class="pool__col">
        <div class="pool__label">胜率最高 <em>（至少 {{ POOL_MIN_GAMES }} 局）</em></div>
        <div v-if="pool.bestWinRate.length" class="pool__list">
          <button
            v-for="c in pool.bestWinRate"
            :key="c.championId"
            v-tip="tipOf(c)"
            class="pool__item"
            @click="$emit('pick', c.championId)"
          >
            <ChampionIcon class="pool__icon" :champion-id="c.championId" />
            <span class="pool__name">{{ name(c.championId) }}</span>
            <small :class="{ good: c.winRate >= 0.55 }">{{ pct(c.winRate) }} · {{ c.games }} 局</small>
          </button>
        </div>
        <div v-else class="pool__empty">还没有玩够 {{ POOL_MIN_GAMES }} 局的英雄</div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'

import type { PoolChampion } from './champion-pool'
import { POOL_MIN_GAMES, useChampionPool } from './use-champion-pool'

defineEmits<{ pick: [championId: number] }>()

const lcs = useLeagueClientStore()
const { pool, loading, error, load } = useChampionPool()

const name = (id: number) => lcs.gameData.championName(id)
const pct = (r: number) => `${(r * 100).toFixed(0)}%`
const tipOf = (c: PoolChampion) => ({
  title: name(c.championId),
  body: `${c.games} 局 ${c.wins} 胜 · 胜率 ${pct(c.winRate)}\n上次：${new Date(c.lastAt).toLocaleDateString('sv-SE')}\n点击看出装`
})
</script>

<style scoped>
.pool {
  margin: 12px 0 4px;
  padding: 12px 14px;
}
.pool__head {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}
.pool__title {
  font-weight: 800;
  color: var(--la-gold-1);
}
.pool__sub {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--la-dim);
}
.pool__refresh {
  flex-shrink: 0;
  padding: 2px 10px;
  border-radius: 6px;
  font-size: 12px;
  border: 1px solid rgba(212, 175, 55, 0.4);
  color: #f4dc8c;
  background: rgba(212, 175, 55, 0.08);
  cursor: pointer;
}
.pool__cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 10px 18px;
  margin-top: 10px;
}
.pool__label {
  font-size: 12px;
  color: var(--la-dim);
  margin-bottom: 6px;
  white-space: nowrap;
}
.pool__label em {
  font-style: normal;
  opacity: 0.7;
}
.pool__list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pool__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 64px;
  padding: 6px 0 4px;
  border-radius: 8px;
  border: 1px solid var(--la-line);
  background: rgba(255, 255, 255, 0.02);
  color: inherit;
  cursor: pointer;
}
.pool__item:hover {
  border-color: rgba(212, 175, 55, 0.5);
}
.pool__icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  overflow: hidden;
}
.pool__name {
  margin-top: 3px;
  max-width: 58px;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pool__item small {
  font-size: 12px;
  color: var(--la-dim);
  white-space: nowrap;
}
.pool__item small.good {
  color: #4fd1a5;
}
.pool__empty {
  font-size: 12px;
  color: var(--la-dim);
}
</style>
