<template>
  <section>
    <header class="top5__hd">大乱斗 TOP 5</header>
    <div class="top5__row">
      <button
        v-for="(r, i) in top"
        :key="r.id"
        class="flag"
        :style="{ '--flag': `url(${flag})` }"
        :title="`${champName(r.id)} · 胜率 ${pct(r.winRate)}`"
        @click="emit('open', r.id)"
      >
        <ChampionIcon class="flag__icon" :champion-id="r.id" />
        <b>{{ i + 1 }}</b>
      </button>
      <span v-if="!top.length" class="empty">榜单读取中…</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'

defineProps<{ top: { id: number; winRate?: number | null }[]; flag: string }>()
const emit = defineEmits<{ open: [id: number] }>()

const lcs = useLeagueClientStore()
const champName = (id: number) => lcs.gameData.champions[id]?.name ?? `#${id}`
const pct = (r: number | null | undefined) =>
  typeof r === 'number' ? `${(r * 100).toFixed(1)}%` : '-'
</script>

<style scoped src="./hub-common.css"></style>
<style scoped>
/* ===== TOP 5 ===== */
.top5__hd {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--rg-accent2);
  text-shadow: 0 1px 4px #000;
  margin-bottom: 4px;
}
.top5__row {
  display: flex;
  justify-content: space-between;
  gap: 6px;
}
.top5.is-v .top5__row {
  flex-wrap: wrap;
}
.flag {
  position: relative;
  flex: 1;
  max-width: 64px;
  height: 84px;
  padding: 10px 0 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  border: 0;
  background: var(--flag) center top / 100% 100% no-repeat;
  color: var(--rg-ink);
  cursor: pointer;
  filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.5));
}
.flag__icon {
  width: 36px;
  height: 36px;
  border: 1px solid var(--rg-accent2);
}
.flag b {
  font-size: 14px;
  text-shadow: 0 1px 4px #000;
}
.flag:hover .flag__icon {
  border-color: var(--rg-accent);
  box-shadow: 0 0 10px var(--rg-accent);
}
</style>
