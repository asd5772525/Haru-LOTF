<template>
  <!--
    大乱斗出装（1.6.35 重新设计）：选人页「英雄出装 · 海克斯搭配」和「英雄出装」页签共用。
    头部 → 推荐出装 → 符文·技能 → 海克斯强化 → 搭配建议；窗口 ≥1100px 两列，右列（海克斯）跟随滚动。
    一次只显示一个来源（国服掌盟 / OP.GG）。
  -->
  <div ref="rootEl" class="bp" :class="{ 'is-wide': wide }">
    <!-- 没有英雄 / 选人里数据还是上一个英雄 -->
    <section v-if="!targetChampionId" class="card">
      <div class="empty">
        <div class="empty__ic">?</div>
        <div>选好英雄后显示出装</div>
        <div class="meta">换英雄时旧数据会立刻清掉，不会显示上一个英雄的出装</div>
      </div>
    </section>

    <div v-else class="bp__grid">
      <!-- ① 头部 -->
      <section class="card bp__head">
        <div class="head">
          <ChampionIcon class="portrait" :champion-id="targetChampionId" />
          <div class="head__main">
            <div class="head__name">
              <h2>{{ championName }}</h2>
              <span v-if="tierText" class="tier" v-tip="tierTip">{{ tierText }}</span>
              <span
                v-if="patch"
                class="badge"
                :class="patch.tag === '增强' ? 'up' : patch.tag === '削弱' ? 'down' : 'flat'"
                v-tip="{ title: `海克斯大乱斗 ${patch.version} ${patch.tag ?? '调整'}`, body: patch.lines.join('\n') }"
                >{{ patch.tag === '增强' ? '↑' : patch.tag === '削弱' ? '↓' : '±' }} {{ patch.version }}
                {{ patch.tag ?? '调整' }}</span
              >
            </div>
            <div class="head__stats">
              <span v-if="headStats.winRate != null" class="stat"
                ><b :class="winRateClass(headStats.winRate)">{{ pct(headStats.winRate) }}</b>胜率</span
              >
              <span v-if="headStats.rank" class="stat"
                ><b>{{ headStats.rank }}</b>/ {{ headStats.total }} 名</span
              >
              <span v-if="headStats.pickRate != null" class="stat"
                ><b>{{ pct(headStats.pickRate) }}</b>出场</span
              >
              <span v-if="wide && headStats.games" class="stat"
                ><b>{{ formatGames(headStats.games) }}</b>场样本</span
              >
            </div>
          </div>
          <div class="head__right">
            <div class="seg" role="tablist" aria-label="数据来源">
              <button
                type="button"
                :class="{ on: activeSource === 'tencent', off: !!srcRes.unavailable.tencent }"
                v-tip="srcRes.unavailable.tencent ? '掌盟暂无这个英雄的出装' : '腾讯掌上英雄联盟 · 国服海克斯大乱斗'"
                @click="preferredBuildSource = 'tencent'"
              >
                国服{{ srcRes.unavailable.tencent ? ' · 暂无' : tencentDate ? ` · 掌盟 ${tencentDate}` : ' · 掌盟' }}
              </button>
              <button
                type="button"
                :class="{ on: activeSource === 'opgg', off: !!srcRes.unavailable.opgg }"
                v-tip="srcRes.unavailable.opgg ? 'OP.GG 暂无这个英雄的数据' : 'OP.GG 大乱斗（全球）'"
                @click="preferredBuildSource = 'opgg'"
              >
                OP.GG
              </button>
            </div>
            <button
              v-if="wide && build"
              type="button"
              class="btn"
              :disabled="!lcs.isConnected"
              v-tip="lcs.isConnected ? '写成客户端里的装备页：对局商店第三个页签（装备页）里排在最前；商店会记住上次的页签，切过去一次以后默认就是它' : '连接客户端后可导入'"
              @click="importItems"
            >
              ⇩ 导入装备页{{ importCount > 1 ? `（${importCount} 套）` : '' }}
            </button>
          </div>
        </div>
        <div v-if="patch || balanceText" class="patchline" :class="patchLineClass">
          <template v-if="patch">
            <span v-for="(l, i) in patch.lines.slice(0, 3)" :key="i">{{ l }}</span>
            <span v-if="patch.lines.length > 3" class="meta">等 {{ patch.lines.length }} 项</span>
          </template>
          <span v-if="balanceText" class="bal">{{ balanceText }}</span>
        </div>
      </section>

      <div class="col">
        <!-- ② 推荐出装 -->
        <section class="card card--build">
          <div class="sec-h">
            <span class="eyebrow">推荐出装</span>
            <span class="sp" />
            <span v-if="build" class="meta">{{ variantViews.length > 1 ? `${variantViews.length} 种流派 · ` : '' }}按出装顺序 · 胜率 / 出场率</span>
            <span v-else-if="isBuildLoading" class="meta">正在读取{{ championName }}的出装…</span>
            <button
              v-if="!wide && build"
              type="button"
              class="btn"
              :disabled="!lcs.isConnected"
              @click="importItems"
            >
              ⇩ 导入{{ importCount > 1 ? ` ${importCount} 套` : '' }}
            </button>
          </div>

          <!-- 1.6.40：模式说明（娱乐模式用了哪份数据） -->
          <div v-if="modeNote" class="mode-note" :class="{ warn: modeNote.warn }">{{ modeNote.text }}</div>

          <!-- 1.6.40：多套出装（流派）页签 -->
          <div v-if="variantViews.length > 1" class="variants" role="tablist" aria-label="出装流派">
            <button
              v-for="(v, i) in variantViews"
              :key="v.variant?.key ?? i"
              type="button"
              role="tab"
              class="variant"
              :class="{ on: i === variantIdx, imported: i < importCount }"
              v-tip="i < importCount ? '导入 / 自动注入时会写成一套装备页' : `超过「每个英雄最多写入 ${importCount} 套」，不写入`"
              @click="variantIdx = i"
            >
              <span class="variant__nm">{{ v.variant?.label ?? '推荐' }}</span>
              <span v-if="v.coreStats" class="variant__st"
                ><b :class="winRateClass(v.coreStats.winRate)">{{ pct(v.coreStats.winRate) }}</b>
                · {{ pct0(v.variant?.popularity ?? v.coreStats.pickRate) }} 出场</span
              >
            </button>
          </div>

          <!-- 加载中：骨架（尺寸与真实内容一致） -->
          <div v-if="isBuildLoading && !build" class="path">
            <template v-for="i in 7" :key="i">
              <span v-if="i === 2 || i === 5" class="arrow is-dim">›</span>
              <div class="it">
                <div class="skel" style="width: 40px; height: 40px" />
                <div class="skel" style="width: 34px; height: 9px; margin-top: 4px" />
              </div>
            </template>
          </div>

          <!-- 两个来源都失败 -->
          <div v-else-if="!build" class="empty">
            <div class="empty__ic">!</div>
            <div>{{ championName }}的出装没取到</div>
            <div class="meta">
              {{ loadError ? `国服掌盟和 OP.GG 都没有响应（${loadError}）` : '国服掌盟和 OP.GG 都没有这个英雄的出装' }}，{{
                retryIn
              }}
              秒后自动重试
            </div>
            <button type="button" class="btn" @click="retryNow">现在重试</button>
          </div>

          <template v-else>
            <div class="path">
              <div v-if="build.starter.length" class="grp">
                <span class="grp__label">出门</span>
                <div class="grp__items">
                  <BuildItemCell v-for="(x, i) in build.starter" :key="`s${i}`" :item="x" />
                </div>
              </div>
              <span v-if="build.starter.length && (build.shoes || build.core.length)" class="arrow">›</span>
              <div v-if="build.shoes" class="grp">
                <span class="grp__label">鞋</span>
                <div class="grp__items"><BuildItemCell :item="build.shoes" /></div>
              </div>
              <span v-if="build.shoes && build.core.length" class="arrow">›</span>
              <div v-if="build.core.length" class="grp">
                <span class="grp__label"
                  >核心三件<template v-if="build.coreStats && build.core.every((c) => c.winRate == null)">
                    ·
                    <b :class="winRateClass(build.coreStats.winRate)">{{ pct(build.coreStats.winRate) }}</b>
                    {{ pct0(build.coreStats.pickRate) }} 出场</template
                  ></span
                >
                <div class="grp__items">
                  <BuildItemCell
                    v-for="(x, i) in build.core"
                    :key="`c${x.id}`"
                    :item="x"
                    core
                    :n="i + 1"
                  />
                </div>
              </div>
              <span v-if="build.core.length && build.late.length" class="arrow">›</span>
              <div v-if="build.late.length" class="grp">
                <span class="grp__label">后期可选（按胜率）</span>
                <div class="grp__items">
                  <BuildItemCell v-for="x in build.late.slice(0, wide ? 4 : 3)" :key="`l${x.id}`" :item="x" />
                </div>
              </div>
            </div>

            <div class="alt">
              <div v-if="build.shoesAlt.length" class="alt__row">
                <span class="meta alt__label">换鞋</span>
                <template v-for="x in build.shoesAlt" :key="`sa${x.id}`">
                  <ItemDisplay :item-id="x.id" :size="24" />
                  <span v-if="x.winRate != null" class="alt__wr" :class="winRateClass(x.winRate)">{{
                    pct(x.winRate)
                  }}</span>
                </template>
                <span v-if="wide" class="meta alt__hint">对面物理多选铁板 · 控制多选水银</span>
              </div>
              <template v-if="showCombos">
                <div v-for="(r, i) in build.combos" :key="`cb${i}`" class="alt__row">
                  <span class="tag">{{ r.tag }}</span>
                  <template v-for="(id, j) in r.ids" :key="`${i}-${id}-${j}`">
                    <span v-if="j" class="sep">›</span>
                    <ItemDisplay :item-id="id" :size="24" />
                  </template>
                  <span class="metahi alt__stat"
                    ><span :class="winRateClass(r.winRate)">{{ pct(r.winRate) }}</span> ·
                    {{ pct0(r.pickRate) }} 出场</span
                  >
                </div>
                <button type="button" class="linkbtn dim" @click="showCombos = false">收起 ▴</button>
              </template>
              <button
                v-else-if="build.combos.length"
                type="button"
                class="linkbtn"
                @click="showCombos = true"
              >
                其它出装组合（{{ build.combos.length }}）▾
              </button>
            </div>
          </template>
        </section>

        <!-- ③ 符文 · 召唤师技能 · 技能加点 -->
        <section class="card card--loadout">
          <div class="sec-h">
            <span class="eyebrow">符文 · 召唤师技能</span>
            <span class="sp" />
            <button
              v-if="runesList.length > 1"
              type="button"
              class="linkbtn dim"
              @click="runeIdx = (runeIdx + 1) % runesList.length"
            >
              换一套（{{ runeIdx + 1 }}/{{ runesList.length }}）
            </button>
          </div>
          <div v-if="isOpggLoading && !runes" class="loadout">
            <div v-for="i in 8" :key="i" class="skel" style="width: 24px; height: 24px; border-radius: 50%" />
          </div>
          <div v-else-if="!runes && !spells.length" class="meta">
            OP.GG 暂无这个英雄的符文和召唤师技能（国服接口不提供符文）
          </div>
          <div v-else class="loadout">
            <div v-if="runes" class="runes">
              <PerkDisplay class="ks" :perk-id="runes.primary_rune_ids[0]" :size="36" />
              <PerkDisplay
                v-for="p in runes.primary_rune_ids.slice(1)"
                :key="`p${p}`"
                :perk-id="p"
                :size="24"
              />
              <PerkstyleDisplay class="ml-1.5" :perkstyle-id="runes.secondary_page_id" :size="20" />
              <PerkDisplay v-for="p in runes.secondary_rune_ids" :key="`s${p}`" :perk-id="p" :size="24" />
            </div>
            <span v-if="runes && spells.length" class="vsep" />
            <div v-if="spells.length" class="spells">
              <SummonerSpellDisplay v-for="sp in spells" :key="sp" :spell-id="sp" :size="30" />
            </div>
            <template v-if="skills.length">
              <span class="vsep" />
              <div class="skills" v-tip="'技能主升顺序'">
                <template v-for="(k, i) in skills" :key="k">
                  <i v-if="i">›</i>{{ k }}
                </template>
              </div>
            </template>
            <div class="loadout__st">
              <template v-if="loadoutView.kind === 'applied'">
                <span class="applied">已自动应用到 [Haru] 页</span>
              </template>
              <template v-else-if="loadoutView.kind === 'skipped'">
                <span class="metahi">用了「按英雄自定义」的配置</span>
              </template>
              <template v-else-if="loadoutView.kind === 'locked' || loadoutView.kind === 'full' || loadoutView.kind === 'failed'">
                <span class="metahi">{{ loadoutView.text }}</span>
                <button type="button" class="btn" :disabled="busyApply" @click="reapply">重新应用</button>
              </template>
              <template v-else-if="loadoutView.kind === 'other-set'">
                <button type="button" class="btn" :disabled="busyApply" @click="reapply">应用这套</button>
              </template>
              <template v-else-if="loadoutView.kind === 'manual'">
                <button
                  type="button"
                  class="btn"
                  :disabled="!lcs.isConnected || !runes"
                  v-tip="lcs.isConnected ? '写入一个新的符文页并设为当前' : '连接客户端后可应用'"
                  @click="applyManual"
                >
                  应用符文
                </button>
              </template>
            </div>
          </div>
        </section>

        <!-- ⑤ 搭配建议（窄窗时用 order 排到海克斯后面） -->
        <section v-if="synRows.length" class="card card--syn">
          <div class="sec-h">
            <span class="eyebrow">搭配建议</span>
            <span class="meta">海克斯 × 装备</span>
            <span class="sp" />
            <span class="meta">按强化描述与装备属性匹配，仅供参考</span>
          </div>
          <div
            v-for="r in showAllSyn ? synRows : synRows.slice(0, 3)"
            :key="`${r.augmentId}-${r.hot}`"
            class="syn-row"
            :class="{ hot: r.hot }"
          >
            <AugmentDisplay :augment-id="r.augmentId" :size="26" />
            <span class="nm">{{ augName(r.augmentId) }}</span>
            <span class="to">→</span>
            <ItemDisplay v-for="id in r.items" :key="id" :item-id="id" :size="24" />
            <span v-if="r.why" class="why" :class="{ named: r.named }">{{ r.why }}</span>
          </div>
          <div v-if="synRows.length > 3" class="mt-1.5">
            <button type="button" class="linkbtn" @click="showAllSyn = !showAllSyn">
              {{ showAllSyn ? '收起 ▴' : `展开另外 ${synRows.length - 3} 条 ▾` }}
            </button>
          </div>
        </section>
      </div>

      <div class="col" :class="{ 'col--sticky': wide }">
        <!-- ④ 海克斯强化 -->
        <section class="card card--aug">
          <div class="sec-h">
            <span class="eyebrow">海克斯强化</span>
            <span class="sp" />
            <div v-if="augCounts.total" class="seg">
              <button
                v-for="tb in AUGMENT_RARITY_TABS"
                :key="tb.key"
                type="button"
                :class="{ on: augTab === tb.key, off: !augCounts[tb.key] }"
                :disabled="!augCounts[tb.key]"
                @click="augTab = tb.key"
              >
                {{ tb.label }}
              </button>
            </div>
          </div>
          <div v-if="isAugLoading && !augCounts.total" class="aug-grid">
            <div v-for="i in wide ? 12 : 8" :key="i" class="aug">
              <div class="skel" style="width: 18px; height: 18px" />
              <div class="skel" style="width: 28px; height: 28px" />
              <div class="skel" style="width: 56px; height: 10px" />
            </div>
          </div>
          <div v-else-if="!augCounts.total" class="meta">
            暂时没有这个英雄的海克斯强化数据{{ activeSource === 'tencent' ? '（国服）' : '（OP.GG）' }}
          </div>
          <template v-else>
            <div class="aug-grid">
              <div
                v-for="a in visibleAugs"
                :key="a.id"
                class="aug"
                v-tip="augTip(a.id)"
              >
                <span class="t" :class="`t${Math.min(a.tier, 3)}`">{{ AUGMENT_TIER_LETTER[a.tier] ?? '?' }}</span>
                <LcuImage
                  v-if="augIcon(a.id)"
                  class="aug__img"
                  :src="augIcon(a.id)!"
                />
                <span v-else class="aug__img aug__img--empty" />
                <span class="nm">{{ augName(a.id) }}</span>
                <i v-if="synergyIds.has(a.id)" class="syn" />
              </div>
            </div>
            <div class="aug-foot">
              <button
                v-if="augsOfTab.length > augLimit"
                type="button"
                class="linkbtn"
                @click="showAllAugs = !showAllAugs"
              >
                {{ showAllAugs ? '收起 ▴' : `全部 ${augsOfTab.length} 个 ▾` }}
              </button>
              <span v-if="synergyIds.size" class="legend meta"><i />和推荐出装有搭配</span>
              <span class="sp" />
              <span class="meta">{{ activeSource === 'tencent' ? '国服排名' : 'OP.GG 排名' }} · 悬停看效果</span>
            </div>
          </template>
        </section>

      </div>
    </div>
  </div>
</template>

<script setup lang="tsx">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import AugmentDisplay from '@renderer-shared/components/widgets/AugmentDisplay.vue'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import ItemDisplay from '@renderer-shared/components/widgets/ItemDisplay.vue'
import PerkDisplay from '@renderer-shared/components/widgets/PerkDisplay.vue'
import PerkstyleDisplay from '@renderer-shared/components/widgets/PerkstyleDisplay.vue'
import SummonerSpellDisplay from '@renderer-shared/components/widgets/SummonerSpellDisplay.vue'
import { useGameResourceProvider } from '@renderer-shared/providers/game-resource'
import { useInstance } from '@renderer-shared/shards'
import { useExtraAssetsStore } from '@renderer-shared/shards/extra-assets/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { getOpggAramBalanceAdjustments } from '@shared/data-adapter/opgg-aram-balance'
import {
  AUGMENT_RARITY_TABS,
  AUGMENT_TIER_LETTER,
  type AugmentRarity,
  type BuildItem,
  augmentPlainText,
  augmentsOfRarity,
  defaultRarityTab,
  fromOpggBuild,
  fromTencentBuild,
  resolveBuildSource,
  tierOfRank,
  winRateClass
} from '@shared/haru/aram-build'
import {
  SYNERGY_TAG_NAME,
  type SynergyAugment,
  type SynergyItem,
  augmentItemSynergies,
  upgradeAugmentsForChampion
} from '@shared/haru/augment-items'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import { useElementSize, useIntervalFn } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'
import { computed, defineComponent, onMounted, ref, shallowRef, watch } from 'vue'

import { useHaruNews } from '@main-window/composables/useHaruNews'
import { itemSetsPerChampion } from '@main-window/composables/haru-prefs'
import { clampItemSetLimit } from '@shared/haru/item-sets'
import { aramAutoLoadoutEnabled } from '@main-window/views/aram/auto-loadout'

import { useOpgg } from '../context'
import { useLoadout } from '../utils/loadout'

const {
  championId,
  champion,
  tencentAram,
  kiwiAugments,
  kiwiAugmentsSource,
  isLoading,
  loadError,
  preferredBuildSource,
  opggKiwiAugments,
  opggKiwiAugmentsLoading,
  ensureOpggAugments,
  loadoutStatus,
  champSelectChampionId,
  reapplyLoadout,
  checkLoadoutManualChange,
  writeBuildItemSets,
  changeChampion,
  buildSet,
  buildMode,
  modeBuildInfo
} = useOpgg()

const { t } = useTranslation()
const lcs = useLeagueClientStore()
const extra = useExtraAssetsStore()
const resources = useGameResourceProvider()
const ipc = useInstance(AkariIpcRenderer)
const { setRunes } = useLoadout()

const rootEl = ref<HTMLElement>()
const { width } = useElementSize(rootEl)
const wide = computed(() => width.value >= 1100)

const pct = (v: number) => `${(v * 100).toFixed(1)}%`
const pct0 = (v: number) => `${(v * 100).toFixed(0)}%`
const formatGames = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1)} 万` : String(n))

/** 选人里：数据和当前英雄对上之前不显示（避免挂着上一个英雄） */
const targetChampionId = computed(() => champSelectChampionId.value ?? championId.value)
const synced = computed(() => !!targetChampionId.value && championId.value === targetChampionId.value)
const championName = computed(() => lcs.gameData.championName(targetChampionId.value ?? 0) || '这个英雄')

// ===== 数据来源：一次只显示一个 =====
const isBoots = (id: number) => !!lcs.gameData.items?.[id]?.categories?.includes('Boots')
const tencentBuild = computed(() =>
  synced.value ? fromTencentBuild(tencentAram.value?.build ?? null, { isBoots }) : null
)
const opggData = computed(() =>
  synced.value && champion.value?.data.summary?.id === targetChampionId.value ? champion.value.data : null
)
const opggBuild = computed(() => fromOpggBuild(opggData.value))
// 1.6.40：多套出装（流派），来自 context 的 buildSet（娱乐模式优先模式专属数据）
const variantViews = computed(() => (synced.value ? buildSet.value.views : []))
const variantIdx = ref(0)
watch(
  () => variantViews.value.map((v) => v.variant?.key ?? '').join('|'),
  () => {
    variantIdx.value = 0
  }
)
const importCount = computed(() => Math.min(variantViews.value.length, clampItemSetLimit(itemSetsPerChampion.value)))
const modeNote = computed(() => {
  const bm = buildMode.value
  if (!bm || bm.kind !== 'special' || !synced.value) return null
  if (buildSet.value.origin === 'mode') {
    const info = modeBuildInfo.value
    return {
      warn: !!info?.outdated,
      text: `${bm.label} · 用 OP.GG ${bm.label}数据${info?.version ? ` ${info.version}` : ''}${info?.outdated ? '（不是最新版本，仅供参考）' : ''}`
    }
  }
  if (modeBuildInfo.value?.loading) return { warn: false, text: `${bm.label} · 正在读取 OP.GG ${bm.label}数据…` }
  const why =
    modeBuildInfo.value && modeBuildInfo.value.version && !modeBuildInfo.value.usable
      ? `OP.GG 的${bm.label}数据停在 ${modeBuildInfo.value.version}，太旧`
      : `${bm.label}没有专属数据`
  return { warn: true, text: `${why}，下面是这个英雄的大乱斗出装（装备页只在${bm.mapId === 12 ? '嚎哭深渊' : bm.mapId === 21 ? '极限闪击地图' : '召唤师峡谷'}显示）` }
})
const isOpggLoading = computed(() => isLoading.value && !opggData.value)
const srcRes = computed(() =>
  resolveBuildSource(
    preferredBuildSource.value,
    { tencent: !!tencentBuild.value, opgg: !!opggBuild.value },
    { tencent: isLoading.value && !tencentAram.value, opgg: isOpggLoading.value }
  )
)
const activeSource = computed(() => srcRes.value.source ?? preferredBuildSource.value)
const build = computed(
  () =>
    variantViews.value[variantIdx.value] ??
    variantViews.value[0] ??
    (activeSource.value === 'tencent' ? tencentBuild.value : activeSource.value === 'opgg' ? opggBuild.value : null)
)
const isBuildLoading = computed(() => (isLoading.value || !synced.value) && !build.value)
const tencentDate = computed(() => {
  const d = tencentAram.value?.statDate ?? ''
  return /^\d{8}$/.test(d) ? `${d.slice(4, 6)}-${d.slice(6)}` : ''
})

// 两个来源都失败：30 秒后自动重试
const retryIn = ref(30)
const failed = computed(() => !!targetChampionId.value && !isLoading.value && synced.value && !build.value)
useIntervalFn(() => {
  if (!failed.value) {
    retryIn.value = 30
    return
  }
  retryIn.value -= 1
  if (retryIn.value <= 0) retryNow()
}, 1000)
const retryNow = () => {
  retryIn.value = 30
  if (targetChampionId.value) void changeChampion(targetChampionId.value)
}

// ===== 头部 =====
const heroRank = shallowRef<AramHeroRank | null>(null)
onMounted(async () => {
  heroRank.value = await ipc
    .call<AramHeroRank | null>(TENCENT_DATA_NAMESPACE, 'getAramHeroRank')
    .catch(() => null)
})
const tencentHero = computed(() => heroRank.value?.heroes.find((h) => h.championId === targetChampionId.value) ?? null)
const opggStats = computed(() => opggData.value?.summary?.average_stats ?? null)
const headStats = computed(() => {
  if (activeSource.value === 'tencent' && tencentHero.value) {
    return {
      winRate: tencentHero.value.winRate,
      pickRate: tencentHero.value.pickRate,
      rank: tencentHero.value.rank,
      total: heroRank.value!.heroes.length,
      games: null as number | null
    }
  }
  const s = opggStats.value
  return {
    winRate: s?.win_rate ?? tencentHero.value?.winRate ?? null,
    pickRate: s?.pick_rate ?? tencentHero.value?.pickRate ?? null,
    rank: tencentHero.value?.rank ?? 0,
    total: heroRank.value?.heroes.length ?? 0,
    games: s?.play ?? null
  }
})
const tierText = computed(() => {
  if (activeSource.value === 'tencent' && tencentHero.value) {
    const n = tierOfRank(tencentHero.value.rank, heroRank.value!.heroes.length)
    return n ? `T${n}` : ''
  }
  const tier = opggStats.value?.tier_data?.tier
  if (tier === undefined || tier === null) return ''
  return tier === 0 ? 'OP' : `T${tier}`
})
const tierTip = computed(() =>
  activeSource.value === 'tencent' ? '国服海克斯大乱斗英雄排名五等分：T1 = 前 20%' : 'OP.GG 大乱斗英雄梯队'
)

const { latestChampionChanges, loadPatchNotes } = useHaruNews()
onMounted(() => loadPatchNotes())
const patch = computed(() =>
  targetChampionId.value ? (latestChampionChanges.value.get(targetChampionId.value) ?? null) : null
)
const patchLineClass = computed(() =>
  patch.value?.tag === '削弱' ? 'is-down' : patch.value?.tag === '增强' ? 'is-up' : 'is-flat'
)
const fmtBalance = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, signDisplay: 'exceptZero' })
const balanceText = computed(() => {
  const id = targetChampionId.value
  const b = id ? extra.opggAramBalanceMap[id] : null
  if (!b) return ''
  const parts = getOpggAramBalanceAdjustments(b).map(
    (a) =>
      `${t(`opgg.champion.balance.${a.field}`)} ${a.display === 'literal' ? fmtBalance.format(a.value) : `${fmtBalance.format(a.value - 100)}%`}`
  )
  return parts.length ? `大乱斗平衡：${parts.join(' · ')}` : ''
})

const importItems = () => {
  // 1.6.40：所有流派一起导入（最多 N 套）
  const views = variantViews.value.length ? variantViews.value : build.value ? [build.value] : []
  if (views.length) void writeBuildItemSets(views)
}

// ===== 推荐出装：单元格 =====
const showCombos = ref(false)
const BuildItemCell = defineComponent({
  props: {
    item: { type: Object as () => BuildItem, required: true },
    core: Boolean,
    n: Number
  },
  setup(props) {
    return () => (
      <div class={['it', { core: props.core }]}>
        {props.n ? <span class="n">{props.n}</span> : null}
        <ItemDisplay itemId={props.item.id} size={40} />
        {props.item.winRate != null ? (
          <span class={['wr', winRateClass(props.item.winRate)]}>{pct(props.item.winRate)}</span>
        ) : (
          <span class="wr mid">—</span>
        )}
        {props.item.pickRate != null ? (
          <span class="pk">{pct0(props.item.pickRate)} 出场</span>
        ) : (
          <span class="pk">&nbsp;</span>
        )}
      </div>
    )
  }
})

// ===== 符文 · 技能 =====
const runesList = computed(() => opggData.value?.runes ?? [])
const runeIdx = ref(0)
const runes = computed(() => runesList.value[runeIdx.value] ?? null)
const spells = computed(() => opggData.value?.summoner_spells?.[0]?.ids ?? [])
const skills = computed(() =>
  (opggData.value?.skill_masteries?.[0]?.ids ?? []).filter((k) => /^[QWE]$/.test(String(k))).map(String)
)
const appliedIdx = ref(0)
const busyApply = ref(false)
watch(targetChampionId, () => {
  runeIdx.value = 0
  appliedIdx.value = 0
  showCombos.value = false
  showAllAugs.value = false
  showAllSyn.value = false
})
const inChampSelect = computed(
  () => !!champSelectChampionId.value && champSelectChampionId.value === targetChampionId.value
)
const loadoutView = computed<{ kind: string; text?: string }>(() => {
  const st = loadoutStatus.value
  if (inChampSelect.value && aramAutoLoadoutEnabled.value && st && st.championId === targetChampionId.value) {
    if (st.runes === 'skipped' && (st.spells === 'skipped' || !st.spells)) return { kind: 'skipped' }
    if (st.runes === 'locked' || st.spells === 'locked')
      return { kind: 'locked', text: '你手动改过，本局不再自动应用' }
    if (st.runes === 'full') return { kind: 'full', text: '符文页满了，没新建 [Haru] 页' }
    if (st.runes === 'failed' || st.spells === 'failed') return { kind: 'failed', text: '没设上' }
    if (runeIdx.value !== appliedIdx.value) return { kind: 'other-set' }
    if (st.runes === 'applied' || st.spells === 'applied') return { kind: 'applied' }
  }
  if (inChampSelect.value && aramAutoLoadoutEnabled.value) {
    return runeIdx.value === appliedIdx.value && !st ? { kind: 'pending' } : { kind: 'other-set' }
  }
  return { kind: 'manual' }
})
const reapply = async () => {
  busyApply.value = true
  try {
    await reapplyLoadout(runeIdx.value)
    appliedIdx.value = runeIdx.value
  } finally {
    busyApply.value = false
  }
}
const applyManual = () => {
  if (runes.value && targetChampionId.value)
    void setRunes(runes.value, { championId: targetChampionId.value, position: 'none' })
}
// 选人里每 3 秒看一下符文 / 技能是不是被手动改了
useIntervalFn(() => {
  if (inChampSelect.value && loadoutStatus.value?.championId === targetChampionId.value)
    void checkLoadoutManualChange()
}, 3000)

// ===== 海克斯强化 =====
const augData = computed(() => {
  if (!synced.value) return []
  if (activeSource.value === 'tencent' && kiwiAugmentsSource.value === 'tencent')
    return kiwiAugments.value?.data ?? []
  if (activeSource.value === 'opgg') {
    if (kiwiAugmentsSource.value === 'opgg') return kiwiAugments.value?.data ?? []
    return opggKiwiAugments.value?.data ?? []
  }
  return kiwiAugments.value?.data ?? []
})
watch(
  [activeSource, targetChampionId, kiwiAugmentsSource],
  ([src]) => {
    if (src === 'opgg' && kiwiAugmentsSource.value !== 'opgg') void ensureOpggAugments()
  },
  { immediate: true }
)
const isAugLoading = computed(
  () => isLoading.value || !synced.value || (activeSource.value === 'opgg' && opggKiwiAugmentsLoading.value)
)
const rarityOf = (id: number) => lcs.gameData.augments?.[id]?.rarity ?? null
const augCounts = computed(() => {
  const c = { kPrismatic: 0, kGold: 0, kSilver: 0, total: 0 }
  for (const a of augData.value) {
    const r = rarityOf(a.id)
    if (r === 'kPrismatic' || r === 'kGold' || r === 'kSilver') {
      c[r]++
      c.total++
    }
  }
  return c
})
const augTab = ref<AugmentRarity>('kPrismatic')
watch(
  () => [targetChampionId.value, augCounts.value.total] as const,
  () => {
    if (!augCounts.value[augTab.value]) augTab.value = defaultRarityTab(augCounts.value)
  },
  { immediate: true }
)
const showAllAugs = ref(false)
const augLimit = computed(() => (wide.value ? 12 : 8))
const augsOfTab = computed(() => augmentsOfRarity(augData.value, rarityOf, augTab.value))
const visibleAugs = computed(() => (showAllAugs.value ? augsOfTab.value : augsOfTab.value.slice(0, augLimit.value)))
const augName = (id: number) =>
  extra.kiwiAugmentsMap?.[id]?.name_cn || lcs.gameData.augments?.[id]?.nameTRA || String(id)
const augIcon = (id: number) => resources.augments.display(id)?.iconPath ?? null

// ===== 搭配（海克斯 × 装备）=====
const allItems = computed<SynergyItem[]>(() =>
  Object.values(lcs.gameData.items ?? {})
    .filter((i) => i?.name && i.priceTotal >= 1500)
    .map((i) => ({ id: i.id, name: i.name, categories: i.categories, description: i.description }))
)
const itemName = (id: number) => lcs.gameData.items?.[id]?.name ?? String(id)
const augmentOf = (id: number): SynergyAugment | null => {
  const g = extra.kiwiAugmentsMap?.[id]
  if (g) return { id, name: g.name_cn, desc: `${g.desc ?? ''} ${g.tooltip ?? ''}` }
  const l = lcs.gameData.augments?.[id] as any
  return l ? { id, name: l.nameTRA ?? '', desc: String(l.descriptionTRA ?? l.desc ?? '') } : null
}
const championItems = computed(() => {
  const b = build.value
  if (!b) return []
  return [
    ...b.core.map((i) => i.id),
    ...b.late.map((i) => i.id),
    ...b.combos.flatMap((c) => c.ids)
  ]
})
const upgrades = computed(() => {
  const ids = Object.keys(extra.kiwiAugmentsMap ?? {}).map(Number)
  const list = ids.map(augmentOf).filter((a): a is SynergyAugment => !!a)
  return upgradeAugmentsForChampion(augmentItemSynergies(list, allItems.value, []), championItems.value).slice(0, 4)
})
const synergyRows = computed(() => {
  const top = augData.value
    .slice()
    .sort((a, b) => a.tier - b.tier)
    .slice(0, 16)
  const augs = top.map((a) => augmentOf(a.id)).filter((a): a is SynergyAugment => !!a)
  const upgradeIds = new Set(upgrades.value.map((u) => u.augmentId))
  return augmentItemSynergies(augs, allItems.value, championItems.value)
    .filter((s) => !upgradeIds.has(s.augmentId) && (s.named.length || s.fits.length))
    .map((s) => ({
      augmentId: s.augmentId,
      items: [...s.named, ...s.fits.map((f) => f.itemId)].slice(0, 3),
      why: s.named.length
        ? '描述点名'
        : [...new Set(s.fits.flatMap((f) => f.tags))].map((tg) => SYNERGY_TAG_NAME[tg]).slice(0, 2).join(' · '),
      named: s.named.length > 0
    }))
    .slice(0, 8)
})
/** 选到就赚置顶，其余按强化排名 */
const synRows = computed(() => [
  ...upgrades.value.map((u) => ({
    augmentId: u.augmentId,
    items: u.itemIds,
    why: '选到就赚 · 常出这件',
    named: true,
    hot: true
  })),
  ...synergyRows.value.map((r) => ({ ...r, hot: false }))
])
const synergyIds = computed(() => new Set(synRows.value.map((r) => r.augmentId)))
const synItemsOf = (augId: number) => synRows.value.find((r) => r.augmentId === augId)?.items ?? []
const augTip = (id: number) => {
  const desc = augmentPlainText(extra.kiwiAugmentsMap?.[id]?.tooltip || extra.kiwiAugmentsMap?.[id]?.desc)
  const items = synItemsOf(id)
  const body = [desc, items.length ? `搭配：${items.map(itemName).join('、')}` : ''].filter(Boolean).join('\n')
  return { title: augName(id), body: body || undefined }
}
const showAllSyn = ref(false)

</script>

<style scoped>
.bp {
  --gold-1: #f3d98b;
  --gold-2: #d4af37;
  --gold-3: #a8842a;
  --hair: rgba(212, 175, 55, 0.18);
  --green: #5fd38a;
  --red: #ff6b6b;
  --teal: #3fd0c2;
  --meta: #8c8778;
  --meta-hi: rgba(236, 230, 214, 0.74);
  --panel2: rgba(28, 31, 40, 0.78);
  padding: 4px 2px 20px;
  color: #ece6d6;
  font-size: 13px;
}
.bp__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.bp.is-wide .bp__grid {
  grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
  align-items: start;
}
.bp.is-wide .bp__head {
  grid-column: 1 / -1;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.bp:not(.is-wide) .col {
  display: contents;
}
/* 窄窗一列：出装 → 符文 → 海克斯 → 搭配 */
.bp:not(.is-wide) .card--build {
  order: 1;
}
.bp:not(.is-wide) .card--loadout {
  order: 2;
}
.bp:not(.is-wide) .card--aug {
  order: 3;
}
.bp:not(.is-wide) .card--syn {
  order: 4;
}
.col--sticky {
  position: sticky;
  top: 0;
}
.card {
  position: relative;
  border-radius: 10px;
  border: 1px solid rgba(212, 175, 55, 0.16);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.01)),
    rgba(14, 14, 16, 0.86);
  box-shadow:
    0 10px 30px rgba(0, 0, 0, 0.4),
    inset 0 1px 0 rgba(255, 255, 255, 0.04);
  padding: 14px 16px;
}
.sec-h {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  min-width: 0;
}
.eyebrow {
  font-size: 12px;
  letter-spacing: 2px;
  color: var(--gold-3);
  font-weight: 700;
  white-space: nowrap;
}
.sp {
  flex: 1;
}
.meta {
  font-size: 12px;
  color: var(--meta);
}
.metahi {
  font-size: 12px;
  color: var(--meta-hi);
}
.good {
  color: var(--green);
}
.bad {
  color: var(--red);
}
.mid {
  color: #ece6d6;
}

/* 头部 */
.head {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.portrait {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  overflow: hidden;
  box-shadow:
    0 0 0 2px var(--gold-2),
    0 0 18px rgba(212, 175, 55, 0.25);
  flex-shrink: 0;
}
.head__main {
  min-width: 0;
  flex: 1;
}
.head__name {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.head__name h2 {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.5px;
}
.tier {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 20px;
  padding: 0 6px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 800;
  color: #1b1608;
  background: linear-gradient(180deg, #f3d27a, #b8901f);
}
.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border-radius: 11px;
  font-size: 12px;
  font-weight: 700;
  border: 1px solid;
  cursor: default;
}
.badge.up {
  color: var(--green);
  border-color: rgba(95, 211, 138, 0.4);
  background: rgba(95, 211, 138, 0.1);
}
.badge.down {
  color: var(--red);
  border-color: rgba(255, 107, 107, 0.4);
  background: rgba(255, 107, 107, 0.1);
}
.badge.flat {
  color: var(--meta-hi);
  border-color: var(--hair);
}
.head__stats {
  display: flex;
  gap: 14px;
  margin-top: 4px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--meta-hi);
}
.stat b {
  font-size: 14px;
  font-weight: 700;
  margin-right: 3px;
}
.stat b:not(.good):not(.bad) {
  color: #ece6d6;
}
.head__right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  margin-left: auto;
}
.seg {
  display: inline-flex;
  padding: 3px;
  gap: 2px;
  border-radius: 9px;
  border: 1px solid var(--hair);
  background: rgba(255, 255, 255, 0.02);
}
.seg button {
  padding: 3px 10px;
  border: 0;
  border-radius: 6px;
  font-size: 12px;
  color: var(--meta-hi);
  white-space: nowrap;
  background: transparent;
  cursor: pointer;
}
.seg button.on {
  background: linear-gradient(135deg, #3a2f15, #2a2410);
  color: var(--gold-1);
  box-shadow: inset 0 0 0 1px #6b5524;
}
.seg button.off {
  color: #5b574d;
}
.seg button:disabled {
  cursor: default;
}
/* 1.6.40 多套出装页签 / 模式说明 */
.variants {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 2px 0 10px;
}
.variant {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  min-height: 28px;
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid var(--hair);
  background: rgba(255, 255, 255, 0.02);
  color: var(--meta-hi);
  cursor: pointer;
  text-align: left;
}
.variant.on {
  background: linear-gradient(135deg, #3a2f15, #2a2410);
  border-color: #6b5524;
  color: var(--gold-1);
}
.variant:not(.imported) {
  opacity: 0.6;
}
.variant__nm {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}
.variant__st {
  font-size: 12px;
  color: var(--meta);
  white-space: nowrap;
}
.variant__st b.good {
  color: var(--green);
}
.variant__st b.bad {
  color: #e06c6c;
}
.mode-note {
  margin: 0 0 8px;
  padding: 5px 10px;
  border-radius: 6px;
  font-size: 12px;
  color: var(--meta-hi);
  background: rgba(255, 255, 255, 0.03);
  border-left: 2px solid var(--gold-2);
}
.mode-note.warn {
  border-left-color: #d9a441;
}
.patchline {
  margin-top: 10px;
  padding: 6px 10px;
  border-radius: 6px;
  background: rgba(95, 211, 138, 0.06);
  border-left: 2px solid var(--green);
  font-size: 12px;
  color: var(--meta-hi);
  display: flex;
  flex-wrap: wrap;
  column-gap: 16px;
  row-gap: 2px;
}
.patchline.is-down {
  background: rgba(255, 107, 107, 0.06);
  border-left-color: var(--red);
}
.patchline.is-flat {
  background: rgba(255, 255, 255, 0.03);
  border-left-color: var(--hair);
}
.patchline .bal {
  color: var(--meta);
  margin-left: auto;
}

/* 推荐出装 */
.path {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  flex-wrap: wrap;
}
.grp {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.grp__label {
  font-size: 12px;
  color: var(--meta);
  letter-spacing: 1px;
  white-space: nowrap;
}
.grp__items {
  display: flex;
  gap: 8px;
}
.arrow {
  align-self: center;
  color: var(--gold-3);
  font-size: 16px;
  padding: 14px 2px 0;
}
.arrow.is-dim {
  opacity: 0.3;
}
.path :deep(.it) {
  width: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  position: relative;
}
.path :deep(.it .item) {
  border-radius: 7px;
  border: 1px solid rgba(212, 175, 55, 0.35);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
}
.path :deep(.it.core .item) {
  border-color: var(--gold-2);
  box-shadow:
    0 0 0 1px rgba(212, 175, 55, 0.35),
    0 0 12px rgba(212, 175, 55, 0.22);
}
.path :deep(.it .n) {
  position: absolute;
  top: -5px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #1b1608;
  border: 1px solid var(--gold-2);
  color: var(--gold-1);
  font-size: 12px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1;
}
.path :deep(.it .wr) {
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}
.path :deep(.it .pk) {
  font-size: 12px;
  color: var(--meta);
  line-height: 1;
  white-space: nowrap;
}
.alt {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--hair);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 7px;
}
.alt__row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  width: 100%;
  flex-wrap: wrap;
}
.alt__label {
  width: 56px;
}
.alt__wr {
  font-size: 12px;
  margin: 0 10px 0 2px;
}
.alt__hint {
  margin-left: auto;
}
.alt__stat {
  margin-left: 8px;
  white-space: nowrap;
}
.alt .sep {
  color: var(--gold-3);
  font-size: 12px;
}
.alt .tag {
  font-size: 12px;
  color: var(--meta);
  border: 1px solid var(--hair);
  border-radius: 4px;
  padding: 0 5px;
  margin-right: 2px;
  white-space: nowrap;
}
.linkbtn {
  border: 0;
  padding: 0;
  background: transparent;
  font-size: 12px;
  color: var(--gold-1);
  cursor: pointer;
  white-space: nowrap;
}
.linkbtn.dim {
  color: var(--meta-hi);
}
.btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px solid rgba(212, 175, 55, 0.35);
  color: var(--gold-1);
  font-size: 12px;
  background: rgba(212, 175, 55, 0.06);
  white-space: nowrap;
  cursor: pointer;
}
.btn:hover:not(:disabled) {
  border-color: rgba(212, 175, 55, 0.6);
}
.btn:disabled {
  opacity: 0.5;
  cursor: default;
}

/* 符文 · 技能 */
.loadout {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.runes {
  display: flex;
  align-items: center;
  gap: 4px;
}
.runes :deep(.ks) {
  border-radius: 50%;
  background: #000;
  box-shadow: 0 0 0 1px var(--gold-2);
}
.vsep {
  width: 1px;
  height: 28px;
  background: var(--hair);
}
.spells {
  display: flex;
  gap: 4px;
}
.skills {
  display: flex;
  align-items: center;
  gap: 4px;
  font-weight: 800;
  font-size: 13px;
  color: var(--gold-1);
}
.skills i {
  font-style: normal;
  color: var(--gold-3);
  font-weight: 400;
}
.applied {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 10px;
  border-radius: 12px;
  background: rgba(63, 208, 194, 0.14);
  color: var(--teal);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.applied::before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--teal);
  box-shadow: 0 0 6px var(--teal);
}
.loadout__st {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

/* 海克斯强化 */
.aug-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 6px;
}
.aug {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 8px 0 5px;
  border-radius: 8px;
  background: var(--panel2);
  border: 1px solid rgba(255, 255, 255, 0.04);
  min-width: 0;
  position: relative;
  cursor: default;
}
.aug:hover {
  border-color: rgba(212, 175, 55, 0.3);
}
.aug__img {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  flex-shrink: 0;
}
.aug__img--empty {
  background: rgba(255, 255, 255, 0.06);
}
.aug .nm {
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.aug .syn {
  position: absolute;
  top: 3px;
  right: 4px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--gold-2);
  box-shadow: 0 0 5px var(--gold-2);
}
.t {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}
.t.t0 {
  color: #1b1608;
  background: linear-gradient(180deg, #f3d27a, #b8901f);
}
.t.t1 {
  color: #0c2421;
  background: #3fd0c2;
}
.t.t2 {
  color: #dfe6ff;
  background: #3a4566;
}
.t.t3 {
  color: #bbb;
  background: #34343a;
}
.aug-foot {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
}
.legend {
  display: flex;
  align-items: center;
  gap: 5px;
}
.legend i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--gold-2);
  box-shadow: 0 0 5px var(--gold-2);
}

/* 搭配建议 */
.syn-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 8px;
  min-width: 0;
}
.syn-row + .syn-row {
  border-top: 1px solid rgba(255, 255, 255, 0.04);
}
.syn-row.hot {
  background: linear-gradient(90deg, rgba(212, 175, 55, 0.09), transparent 70%);
}
.syn-row .nm {
  font-size: 13px;
  white-space: nowrap;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 140px;
}
.syn-row .to {
  color: var(--gold-3);
}
.syn-row .why {
  margin-left: auto;
  font-size: 12px;
  color: var(--meta-hi);
  border: 1px solid var(--hair);
  border-radius: 4px;
  padding: 1px 6px;
  white-space: nowrap;
}
.syn-row .why.named {
  color: var(--gold-1);
  border-color: rgba(212, 175, 55, 0.45);
}

/* 状态 */
.skel {
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.04), rgba(255, 255, 255, 0.09), rgba(255, 255, 255, 0.04));
  background-size: 200% 100%;
  border-radius: 7px;
  animation: bp-skel 1.4s ease-in-out infinite;
}
@keyframes bp-skel {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: -100% 0;
  }
}
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 10px;
  text-align: center;
}
.empty__ic {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px dashed rgba(212, 175, 55, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--gold-3);
  font-size: 16px;
}
</style>
