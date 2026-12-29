<template>
  <section>
    <header class="hd">
      战绩 · 近 {{ record.total || 20 }} 场
      <button class="hd__link" @click="goMyHistory">完整 ›</button>
    </header>
    <template v-if="record.total">
      <div class="rec">
        <div class="rec__big" :class="winRate >= 0.5 ? 'good' : 'bad'">
          {{ Math.round(winRate * 100) }}<i>%</i>
        </div>
        <dl class="rec__stats">
          <div>
            <dt>胜负</dt>
            <dd>{{ record.wins }}胜 {{ record.total - record.wins }}负</dd>
          </div>
          <div>
            <dt>KDA</dt>
            <dd>{{ record.kda.toFixed(1) }}</dd>
          </div>
          <div>
            <dt>状态</dt>
            <dd :class="record.streak >= 2 ? 'good' : record.streak <= -2 ? 'bad' : ''">
              {{ streakText }}
            </dd>
          </div>
          <div>
            <dt>场均伤害</dt>
            <dd>{{ shortNumber(record.avgDamage) }}</dd>
          </div>
        </dl>
      </div>
      <div class="tiles">
        <span
          v-for="g in record.games.slice(0, 10)"
          :key="g.gameId"
          class="tile"
          :class="g.win ? 'w' : 'l'"
          :title="`${champName(g.championId)} · ${modeLabel(g.mode)} · ${g.kills}/${g.deaths}/${g.assists}`"
        >
          <ChampionIcon class="tile__img" :champion-id="g.championId" />
        </span>
      </div>
    </template>
    <div v-else class="empty">{{ loading ? '读取中…' : '连上客户端后显示' }}</div>
  </section>
</template>

<script setup lang="ts">
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { type HubRecord, modeLabel, shortNumber } from '@shared/haru/hub'
import { computed } from 'vue'
import { useRouter } from 'vue-router'

const props = defineProps<{ record: HubRecord; loading: boolean }>()

const lcs = useLeagueClientStore()
const router = useRouter()
const champName = (id: number) => lcs.gameData.champions[id]?.name ?? `#${id}`

const winRate = computed(() => (props.record.total ? props.record.wins / props.record.total : 0))
const streakText = computed(() => {
  const s = props.record.streak
  if (s >= 2) return `${s} 连胜`
  if (s <= -2) return `${-s} 连败`
  return s > 0 ? '上把赢' : s < 0 ? '上把输' : '-'
})
const goMyHistory = () => void router.replace({ name: 'player-tabs' })
</script>

<style scoped src="./hub-common.css"></style>
<style scoped>
/* ===== 战绩 ===== */
.rec {
  display: flex;
  gap: 12px;
  align-items: center;
}
.record.is-v .rec {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}
.rec__big {
  font-size: 40px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
}
.rec__big i {
  font-style: normal;
  font-size: 18px;
  margin-left: 2px;
}
.rec__stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 12px;
  margin: 0;
  flex: 1;
}
.rec__stats dt {
  font-size: 10px;
  opacity: 0.6;
}
.rec__stats dd {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  gap: 3px;
  margin-top: 10px;
}
.record.is-v .tiles {
  grid-template-columns: repeat(5, 1fr);
}
.tile {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border-bottom: 2px solid #6be39a;
}
.tile.l {
  border-bottom-color: #ff7b7b;
}
.tile__img {
  width: 100%;
  height: 100%;
  display: block;
}
.tile.l .tile__img {
  filter: grayscale(0.6) brightness(0.8);
}
</style>
