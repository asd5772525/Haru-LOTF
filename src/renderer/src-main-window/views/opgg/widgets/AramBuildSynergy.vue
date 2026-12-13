<template>
  <!-- 海克斯大乱斗：国服出装（掌盟） + 海克斯 × 装备搭配 -->
  <div v-if="build" class="abs">
    <div class="abs__head">
      <b>海克斯大乱斗 · 国服出装</b>
      <span class="abs__src">数据：腾讯掌盟{{ statDate ? `（${statDate}）` : '' }}</span>
    </div>

    <div class="abs__rows">
      <div v-if="build.cores.length" class="abs__row">
        <span class="abs__label">核心三件</span>
        <div class="abs__list">
          <div v-for="(c, i) in build.cores.slice(0, 3)" :key="i" class="abs__combo">
            <div class="abs__icons">
              <template v-for="(id, j) in c.ids" :key="id">
                <span v-if="j" class="abs__arrow">›</span>
                <ItemDisplay :item-id="id" :size="26" />
              </template>
            </div>
            <span class="abs__stat">
              <b :class="wrClass(c.winRate)">{{ pct(c.winRate) }}</b> 胜率 · {{ pct(c.pickRate) }} 出场
            </span>
          </div>
        </div>
      </div>

      <div v-if="build.shoes.length" class="abs__row">
        <span class="abs__label">鞋子</span>
        <div class="abs__list abs__list--inline">
          <div v-for="s in build.shoes.slice(0, 3)" :key="s.id" class="abs__single">
            <ItemDisplay :item-id="s.id" :size="24" />
            <span class="abs__stat">
              <b :class="wrClass(s.winRate)">{{ pct(s.winRate) }}</b> · {{ pct(s.pickRate) }}
            </span>
          </div>
        </div>
      </div>

      <div v-if="build.items.length" class="abs__row">
        <span class="abs__label">常出单件</span>
        <div class="abs__list abs__list--inline">
          <div v-for="s in build.items.slice(0, 8)" :key="s.id" class="abs__single">
            <ItemDisplay :item-id="s.id" :size="24" />
            <span class="abs__stat">
              <b :class="wrClass(s.winRate)">{{ pct(s.winRate) }}</b>
            </span>
          </div>
        </div>
      </div>

      <div v-if="build.full.length" class="abs__row">
        <span class="abs__label">完整出装</span>
        <div class="abs__list">
          <div v-for="(c, i) in build.full.slice(0, 2)" :key="i" class="abs__combo">
            <div class="abs__icons">
              <ItemDisplay v-for="id in c.ids" :key="id" :item-id="id" :size="24" />
            </div>
            <span class="abs__stat">
              <b :class="wrClass(c.winRate)">{{ pct(c.winRate) }}</b> 胜率 · {{ pct(c.pickRate) }} 出场
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 装备强化：英雄本来就常出这件装备 -->
    <template v-if="upgrades.length">
      <div class="abs__head abs__head--sub">
        <b>选到就赚的装备强化</b>
        <span class="abs__src">强化点名的装备正好是这个英雄常出的</span>
      </div>
      <div class="abs__syn">
        <div v-for="u in upgrades" :key="u.augmentId" class="abs__syn-row">
          <AugmentDisplay :augment-id="u.augmentId" :size="24" />
          <span class="abs__aug-name">{{ augmentName(u.augmentId) }}</span>
          <span class="abs__arrow">→</span>
          <ItemDisplay v-for="id in u.itemIds" :key="id" :item-id="id" :size="22" />
          <span class="abs__hint">常出 {{ u.itemIds.map(itemName).join('、') }}</span>
        </div>
      </div>
    </template>

    <!-- 推荐海克斯 × 装备 -->
    <template v-if="synergyRows.length">
      <div class="abs__head abs__head--sub">
        <b>推荐海克斯 × 装备搭配</b>
        <span class="abs__src">按强化描述和装备属性匹配，仅供参考</span>
      </div>
      <div class="abs__syn">
        <div v-for="r in synergyRows" :key="r.augmentId" class="abs__syn-row">
          <span class="abs__tier" :class="`t${r.tier}`">{{ TIER[r.tier] ?? '' }}</span>
          <AugmentDisplay :augment-id="r.augmentId" :size="24" />
          <span class="abs__aug-name">{{ augmentName(r.augmentId) }}</span>
          <span class="abs__arrow">→</span>
          <template v-if="r.named.length">
            <ItemDisplay v-for="id in r.named" :key="`n${id}`" :item-id="id" :size="22" />
            <span class="abs__chip abs__chip--named">描述点名</span>
          </template>
          <template v-for="f in r.fits" :key="f.itemId">
            <ItemDisplay :item-id="f.itemId" :size="22" />
          </template>
          <span v-if="r.fitTags.length" class="abs__chip">{{ r.fitTags.join(' · ') }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import AugmentDisplay from '@renderer-shared/components/widgets/AugmentDisplay.vue'
import ItemDisplay from '@renderer-shared/components/widgets/ItemDisplay.vue'
import { useExtraAssetsStore } from '@renderer-shared/shards/extra-assets/store'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import {
  SYNERGY_TAG_NAME,
  type SynergyAugment,
  type SynergyItem,
  augmentItemSynergies,
  upgradeAugmentsForChampion
} from '@shared/haru/augment-items'
import { computed } from 'vue'

import { useOpgg } from '../context'

const { tencentAram, kiwiAugments } = useOpgg()
const lcs = useLeagueClientStore()
const extra = useExtraAssetsStore()

const TIER: Record<number, string> = { 0: 'S', 1: 'A', 2: 'B', 3: 'C', 4: 'D' }

const build = computed(() => {
  const b = tencentAram.value?.build
  if (!b) return null
  return b.cores.length || b.items.length || b.shoes.length ? b : null
})

const statDate = computed(() => {
  const d = tencentAram.value?.statDate ?? ''
  return /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : ''
})

const pct = (v: number) => `${(v * 100).toFixed(1)}%`
const wrClass = (v: number) => (v >= 0.53 ? 'good' : v < 0.48 ? 'bad' : '')

const allItems = computed<SynergyItem[]>(() =>
  Object.values(lcs.gameData.items ?? {})
    .filter((i) => i?.name && i.priceTotal >= 1500)
    .map((i) => ({ id: i.id, name: i.name, categories: i.categories, description: i.description }))
)
const itemName = (id: number) => lcs.gameData.items?.[id]?.name ?? String(id)

const augmentName = (id: number) =>
  extra.kiwiAugmentsMap?.[id]?.name_cn || lcs.gameData.augments?.[id]?.nameTRA || String(id)
const augmentOf = (id: number): SynergyAugment | null => {
  const g = extra.kiwiAugmentsMap?.[id]
  if (g) return { id, name: g.name_cn, desc: `${g.desc ?? ''} ${g.tooltip ?? ''}` }
  const l = lcs.gameData.augments?.[id] as any
  return l ? { id, name: l.nameTRA ?? '', desc: String(l.descriptionTRA ?? l.desc ?? '') } : null
}

/** 英雄常出的装备：核心三件、单件、完整出装 */
const championItems = computed(() => {
  const b = build.value
  if (!b) return []
  return [...b.cores.flatMap((c) => c.ids), ...b.items.map((i) => i.id), ...b.full.flatMap((f) => f.ids)]
})

/** 所有强化里点名了这个英雄常出装备的（如「升级：无尽之刃」） */
const upgrades = computed(() => {
  const ids = Object.keys(extra.kiwiAugmentsMap ?? {}).map(Number)
  const list = ids.map(augmentOf).filter((a): a is SynergyAugment => !!a)
  const syn = augmentItemSynergies(list, allItems.value, [])
  return upgradeAugmentsForChampion(syn, championItems.value).slice(0, 6)
})

/** 这个英雄排名靠前的强化，配上常出装备里属性契合的 */
const synergyRows = computed(() => {
  const top = (kiwiAugments.value?.data ?? [])
    .slice()
    .sort((a, b) => a.tier - b.tier)
    .slice(0, 16)
  const augs = top.map((a) => augmentOf(a.id)).filter((a): a is SynergyAugment => !!a)
  const tierOf = new Map(top.map((a) => [a.id, a.tier]))
  const upgradeIds = new Set(upgrades.value.map((u) => u.augmentId))
  return augmentItemSynergies(augs, allItems.value, championItems.value)
    .filter((s) => !upgradeIds.has(s.augmentId) && (s.named.length || s.fits.length))
    .map((s) => ({
      ...s,
      tier: tierOf.get(s.augmentId) ?? 9,
      fitTags: [...new Set(s.fits.flatMap((f) => f.tags))].map((t) => SYNERGY_TAG_NAME[t])
    }))
    .slice(0, 8)
})
</script>

<style scoped>
.abs {
  margin-bottom: 4px;
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid rgba(214, 178, 94, 0.35);
  background: rgba(214, 178, 94, 0.05);
}
.abs__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 13px;
  color: var(--la-gold-2, #e9cf7f);
}
.abs__head--sub {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}
.abs__src {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.5);
}
.abs__rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.abs__row {
  display: flex;
  gap: 10px;
}
.abs__label {
  flex-shrink: 0;
  width: 56px;
  padding-top: 4px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
}
.abs__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.abs__list--inline {
  flex-direction: row;
  flex-wrap: wrap;
  gap: 6px 12px;
}
.abs__combo,
.abs__single {
  display: flex;
  align-items: center;
  gap: 8px;
}
.abs__single {
  gap: 4px;
}
.abs__icons {
  display: flex;
  align-items: center;
  gap: 2px;
}
.abs__arrow {
  color: rgba(255, 255, 255, 0.4);
  font-size: 12px;
}
.abs__stat {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
  white-space: nowrap;
}
.abs__stat b {
  color: rgba(255, 255, 255, 0.9);
}
.abs__stat b.good {
  color: #7fe0b8;
}
.abs__stat b.bad {
  color: #ff8f8f;
}
.abs__syn {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.abs__syn-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 12px;
}
.abs__aug-name {
  min-width: 72px;
  font-weight: 600;
}
.abs__tier {
  width: 16px;
  height: 16px;
  border-radius: 3px;
  font-size: 11px;
  line-height: 16px;
  text-align: center;
  color: #fff;
  background: #555;
}
.abs__tier.t0 {
  background: #8b4dff;
}
.abs__tier.t1 {
  background: #3b82f6;
}
.abs__chip {
  padding: 0 6px;
  border-radius: 8px;
  font-size: 10.5px;
  color: rgba(255, 255, 255, 0.7);
  background: rgba(255, 255, 255, 0.08);
}
.abs__chip--named {
  color: #0f2a1f;
  background: #e9cf7f;
}
.abs__hint {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.55);
}
</style>
