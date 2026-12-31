<template>
  <!--
    大乱斗出装（1.6.35 重新设计）：选人页「英雄出装 · 海克斯搭配」和「英雄出装」页签共用。
    头部 → 推荐出装 → 符文·技能 → 海克斯强化 → 搭配建议；窗口 ≥1100px 两列，右列（海克斯）跟随滚动。
    一次只显示一个来源（国服掌盟 / OP.GG）。
  -->
  <div ref="rootEl" class="bpw"><div class="bp" :class="{ 'is-wide': wide, 'is-xwide': xwide }">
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
                  <BuildItemCell v-for="x in build.late.slice(0, wide ? 5 : 3)" :key="`l${x.id}`" :item="x" />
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
            <span class="eyebrow">召唤师 · 加点 · 符文</span>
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
              <span v-if="skillOrder?.winRate != null" class="meta"
                >{{ pct(skillOrder.winRate) }}{{ skillOrder.pickRate != null ? ` · ${pct0(skillOrder.pickRate)}` : '' }}</span
              >
              <div v-if="wide && skillOrder && skillOrder.levels.length >= 6" class="skg">
                <template v-for="r in SKILL_ROWS" :key="r">
                  <span class="kl">{{ r }}</span>
                  <i
                    v-for="(x, n) in skillOrder.levels.slice(0, 15)"
                    :key="n"
                    :class="{ on: x === r, r: x === r && r === 'R' }"
                    >{{ x === r ? n + 1 : '' }}</i
                  >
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

      </div>

      <!-- ④ 海克斯推荐（1.6.45：唯一一处，只用国服掌盟；行内带和本套出装的搭配装备） -->
      <section class="card card--aug">
        <div class="sec-h">
          <span class="eyebrow">海克斯推荐</span>
          <span class="meta"
            >国服掌盟{{ augStatDate ? ` · ${augStatDate}` : '' }}{{ augPatch ? ` · ${augPatch} 胜率` : '' }}{{ augStale ? '（离线缓存）' : '' }} · 同品质 S→C，再按选取率</span
          >
          <span class="sp" />
          <span v-if="augTotal" class="meta hide-narrow">右侧小图 = 和本套出装的搭配</span>
        </div>
        <div v-if="augLoading" class="ags">
          <div v-for="i in 3" :key="i" class="ag">
            <div v-for="j in 5" :key="j" class="ar"><div class="skel" style="width: 100%; height: 14px" /></div>
          </div>
        </div>
        <div v-else-if="!augTotal" class="meta">掌盟暂无{{ championName }}的海克斯数据</div>
        <!-- 1.6.55：S 级速览——三个品质的 S 级放一排，一眼看完 -->
        <div v-if="!augLoading && sTierAugs.length" class="sq">
          <span class="sq__h">S 级速览</span>
          <span
            v-for="a in sTierAugs"
            :key="a.id"
            class="sq__c"
            :class="`is-${a.rarity}`"
            v-tip="augTip(a.id, a.pickRate, a.tierLetter)"
          >
            <span class="ai"><LcuImage v-if="augIcon(a.id)" :src="augIcon(a.id)!" /></span>
            <span class="sq__n">{{ augName(a.id) }}</span>
          </span>
        </div>
        <div v-if="!augLoading && augTotal" class="ags">
          <div v-for="g in augGroups" :key="g.rarity" class="ag" :class="`is-${g.rarity}`">
            <div class="agh">
              <span class="rb" />{{ g.label }}<span class="sp" />
              <span v-if="xwide" class="meta">{{ g.rows.length }} 个</span>
              <button
                v-if="!xwide && g.rows.length > 5"
                type="button"
                class="linkbtn"
                @click="openGroups[g.rarity] = !openGroups[g.rarity]"
              >
                {{ openGroups[g.rarity] ? '收起 ▴' : `全部 ${g.rows.length} ▾` }}
              </button>
            </div>
            <div v-if="!g.rows.length" class="meta ar">掌盟暂无</div>
            <div
              v-for="(a, k) in xwide || openGroups[g.rarity] ? g.rows : g.rows.slice(0, 6)"
              :key="a.id"
              class="ar"
              :class="{ x6: !xwide && k === 5 && !openGroups[g.rarity], 'is-hot': pairing.get(a.id)?.hot }"
              v-tip="augTip(a.id, a.pickRate, a.tierLetter)"
            >
              <span class="tr" :class="`t${a.tierLetter}`">{{ a.tierLetter }}</span>
              <span class="ai">
                <LcuImage v-if="augIcon(a.id)" :src="augIcon(a.id)!" />
              </span>
              <span class="an"
                ><span class="nm">{{ augName(a.id) }}</span
                ><span v-if="pairing.get(a.id)?.hot" class="hot">选到就赚</span></span
              >
              <span v-if="pairing.get(a.id)" class="syn">
                <ItemDisplay v-for="id in pairing.get(a.id)!.items" :key="id" :item-id="id" :size="18" />
              </span>
              <i v-if="pairing.get(a.id)" class="sd" />
              <span class="pk"
                ><b>{{ pct(a.pickRate) }}</b><i :style="{ width: `${(a.pickRate / maxPick(g.rows)) * 100}%` }"
              /></span>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div></div>
</template>

<script setup lang="tsx">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import LcuImage from '@renderer-shared/components/LcuImage.vue'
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
  type BuildItem,
  augmentPlainText,
  fromOpggBuild,
  fromTencentBuild,
  resolveBuildSource,
  tierOfRank,
  winRateClass
} from '@shared/haru/aram-build'
import { type SynergyAugment, type SynergyItem, pairAugmentsWithBuild } from '@shared/haru/augment-items'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import { useElementSize, useIntervalFn } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'
import { computed, defineComponent, onMounted, reactive, ref, shallowRef, watch } from 'vue'

import { useHaruNews } from '@main-window/composables/useHaruNews'
import { itemSetsPerChampion } from '@main-window/composables/haru-prefs'
import { clampItemSetLimit } from '@shared/haru/item-sets'
import { aramAutoLoadoutEnabled } from '@main-window/views/aram/auto-loadout'
import { useAramAugmentPicks } from '@main-window/views/aram/use-aram-augment-picks'

import { useOpgg } from '../context'
import { useLoadout } from '../utils/loadout'

const opggCtx = useOpgg()
const {
  championId,
  champion,
  tencentAram,
  isLoading,
  loadError,
  preferredBuildSource,
  loadoutStatus,
  champSelectChampionId,
  reapplyLoadout,
  checkLoadoutManualChange,
  writeBuildItemSets,
  changeChampion,
  buildSet,
  buildMode,
  modeBuildInfo
} = opggCtx

const { t } = useTranslation()
const lcs = useLeagueClientStore()
const extra = useExtraAssetsStore()
const resources = useGameResourceProvider()
const ipc = useInstance(AkariIpcRenderer)
const { setRunes } = useLoadout()

const rootEl = ref<HTMLElement>()
const { width } = useElementSize(rootEl)
const wide = computed(() => width.value >= 980)
// 1.6.55：宽屏（≥1240）改两列：左边头部 + 出装 + 符文，右边整列海克斯（全部展开、置顶跟随、内部滚动）
const xwide = computed(() => width.value >= 1240)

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
const fmtBalance = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2, signDisplay: 'exceptZero' })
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
const skills = computed(() => skillOrder.value?.main ?? [])
const appliedIdx = ref(0)
const busyApply = ref(false)
watch(targetChampionId, () => {
  runeIdx.value = 0
  appliedIdx.value = 0
  showCombos.value = false
  for (const k of Object.keys(openGroups)) delete openGroups[k]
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

// ===== 海克斯推荐（1.6.45：只用国服掌盟）=====
const {
  groups: augGroups,
  total: augTotal,
  loading: augLoading,
  statDate: augStatDate,
  stale: augStale,
  patch: augPatch,
  nameOf: augName
} = useAramAugmentPicks(targetChampionId, opggCtx)
const openGroups = reactive<Record<string, boolean>>({})
const sTierAugs = computed(() =>
  augGroups.value
    .flatMap((g) => g.rows.filter((r) => r.tierLetter === 'S').map((r) => ({ ...r, rarity: g.rarity })))
    .slice(0, 18)
)
const maxPick = (rows: { pickRate: number }[]) => Math.max(0.0001, ...rows.map((r) => r.pickRate))
const augIcon = (id: number) => resources.augments.display(id)?.iconPath ?? null

// 行内搭配装备（原「搭配建议」卡）：按当前这套出装算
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
  return [...b.core.map((i) => i.id), ...b.late.map((i) => i.id), ...b.combos.flatMap((c) => c.ids)]
})
const pairing = computed(() => {
  const ids = augGroups.value.flatMap((g) => g.rows.map((r) => r.id))
  const augs = ids.map(augmentOf).filter((a): a is SynergyAugment => !!a)
  return pairAugmentsWithBuild(augs, allItems.value, championItems.value)
})
const augStatsById = computed(() => {
  const m = new Map<number, { winRate?: number; lift?: number; games?: number }>()
  for (const g of augGroups.value) for (const r of g.rows) if (r.winRate !== undefined) m.set(r.id, r)
  return m
})
const fmtGames = (n?: number) => (!n ? '' : n >= 10000 ? `${(n / 10000).toFixed(1)} 万局` : `${n} 局`)
const augTip = (id: number, pickRate: number, letter: string) => {
  const desc = augmentPlainText(extra.kiwiAugmentsMap?.[id]?.tooltip || extra.kiwiAugmentsMap?.[id]?.desc)
  const p = pairing.value.get(id)
  const st = augStatsById.value.get(id)
  const stat =
    st?.winRate !== undefined
      ? `胜率 ${pct(st.winRate)}${st.lift !== undefined ? `（比该英雄平均 ${st.lift >= 0 ? '+' : ''}${(st.lift * 100).toFixed(1)}）` : ''}${st.games ? ` · ${fmtGames(st.games)}` : ''}`
      : ''
  const body = [
    desc,
    p ? `搭配：${p.items.map(itemName).join('、')}（${p.why}）` : '',
    [`${letter} 级`, pickRate > 0 ? `选取率 ${pct(pickRate)}` : '', stat].filter(Boolean).join(' · ')
  ]
    .filter(Boolean)
    .join('\n')
  return { title: augName(id), body }
}

// ===== 技能加点（掌盟 skill_json 优先，否则 OP.GG）=====
const skillOrder = computed(() => {
  const t = synced.value ? tencentAram.value?.build?.skills?.[0] : null
  const o = opggData.value?.skill_masteries?.[0]
  const fromOpgg = o
    ? {
        main: o.ids.map(String).filter((k) => /^[QWE]$/.test(k)),
        winRate: o.play ? o.win / o.play : null,
        pickRate: o.pick_rate ?? null,
        levels: (o.builds?.[0]?.order ?? opggData.value?.skills?.[0]?.order ?? []).map(String)
      }
    : null
  const fromT = t ? { main: t.main, winRate: t.winRate, pickRate: t.pickRate, levels: t.levels } : null
  return activeSource.value === 'opgg' ? (fromOpgg ?? fromT) : (fromT ?? fromOpgg)
})
const SKILL_ROWS = ['Q', 'W', 'E', 'R']
</script>

<style scoped>
.bp {
  --gold-1: #ecd8a8;
  --gold-2: var(--la-gold, #c8aa6e);
  --gold-3: #a8842a;
  --hair: rgba(200, 170, 110, 0.18);
  --green: #5fd38a;
  --red: #e5484d;
  --teal: #0ac8b9;
  --meta: #8c8778;
  --meta-hi: rgba(236, 230, 214, 0.74);
  --panel2: rgba(28, 31, 40, 0.78);
  /* 1.6.45：尺寸跟内容区宽度走（容器查询），装备 28→38、海克斯 22→28 */
  --gap: clamp(6px, 0.7cqi, 10px);
  --pad: clamp(8px, 0.9cqi, 14px);
  --ic: clamp(28px, 1.6cqi + 15px, 38px);
  --aic: clamp(22px, 0.8cqi + 16px, 28px);
  --sic: clamp(16px, 0.5cqi + 12px, 20px);
  padding: 4px 2px 20px;
  color: #ece6d6;
  font-size: clamp(12px, 0.2cqi + 10.4px, 13.5px);
}
.bpw {
  container: bp / inline-size;
}
.bp:not(.is-wide) .hide-narrow {
  display: none;
}
.path :deep(.it .item) {
  width: var(--ic) !important;
  height: var(--ic) !important;
}
.path :deep(.it) {
  width: calc(var(--ic) + 12px) !important;
}
.alt :deep(.item) {
  width: var(--sic) !important;
  height: var(--sic) !important;
}
/* 海克斯推荐 */
.ags {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: var(--gap);
}
.ag {
  container: ag / inline-size;
  min-width: 0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.02);
  padding: 6px 6px 4px;
}
.agh {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  padding: 0 2px 4px;
  color: var(--meta-hi);
}
.rb {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: #b9c0cc;
}
.is-kPrismatic .rb {
  background: conic-gradient(#8f7bff, #43e0f0, #ffb3f2, #8f7bff);
}
.is-kGold .rb {
  background: #d8b25a;
}
.ar {
  display: flex;
  align-items: center;
  gap: 6px;
  height: calc(var(--aic) + 6px);
  padding: 0 4px;
  border-radius: 6px;
  min-width: 0;
  cursor: default;
}
.ar:hover {
  background: rgba(255, 255, 255, 0.04);
}
.bp:not(.is-wide) .ar.x6 {
  display: none;
}
.tr {
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 4px;
  font: 800 11px/16px sans-serif;
  text-align: center;
  background: rgba(255, 255, 255, 0.08);
  color: var(--meta);
}
.tr.tS {
  background: rgba(200, 170, 110, 0.22);
  color: var(--gold-1);
}
.tr.tA {
  background: rgba(10, 200, 185, 0.18);
  color: var(--teal);
}
.tr.tB {
  background: rgba(130, 150, 220, 0.18);
  color: #a9b8ff;
}
.ai {
  flex: none;
  width: var(--aic);
  height: var(--aic);
  border-radius: 6px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #22252b, #16181c);
  box-shadow: inset 0 0 0 1.5px #8d95a3;
}
.is-kPrismatic .ai {
  background: linear-gradient(135deg, #231d3a, #14283a);
  box-shadow: inset 0 0 0 1.5px #9b8cff;
}
.is-kGold .ai {
  background: linear-gradient(135deg, #2a2213, #17140c);
  box-shadow: inset 0 0 0 1.5px #c9a24a;
}
.ai :deep(img),
.ai > * {
  width: 82%;
  height: 82%;
}
.an {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
}
.an .nm {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.ar.is-hot .nm {
  color: var(--gold-1);
}
.hot {
  flex: none;
  font-size: 11px;
  padding: 0 4px;
  border-radius: 3px;
  border: 1px solid rgba(200, 170, 110, 0.6);
  color: var(--gold-1);
  line-height: 15px;
}
.syn {
  display: flex;
  gap: 2px;
  flex: none;
}
.syn :deep(.item) {
  width: var(--sic) !important;
  height: var(--sic) !important;
  border-radius: 3px;
}
.sd {
  display: none;
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--gold-2);
}
.pk {
  flex: none;
  width: clamp(40px, 3.2cqi, 64px);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.pk b {
  font-size: 11px;
  font-weight: 600;
  color: var(--meta-hi);
  line-height: 1;
}
.pk i {
  display: block;
  height: 2px;
  border-radius: 1px;
  background: var(--gold-3);
  opacity: 0.7;
  align-self: flex-start;
}
@container ag (max-width: 250px) {
  .syn {
    display: none;
  }
  .sd {
    display: block;
  }
}
@container ag (max-width: 290px) {
  .hot {
    display: none;
  }
}
/* 15 级加点表（宽窗） */
.skg {
  display: grid;
  grid-template-columns: 14px repeat(15, 1fr);
  gap: 2px;
  width: 100%;
}
.skg .kl {
  font-size: 11px;
  font-weight: 800;
  color: var(--gold-3);
  text-align: center;
  line-height: 14px;
}
.skg i {
  height: 14px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.04);
  font: 700 9px/14px sans-serif;
  text-align: center;
  color: #1b1710;
  font-style: normal;
}
.skg i.on {
  background: var(--gold-2);
}
.skg i.r {
  background: var(--teal);
}
.bp.is-wide .loadout {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}
.bp.is-wide .loadout .vsep {
  display: none;
}
.bp.is-wide .loadout__st {
  margin-left: 0;
}
.bp__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--gap);
}
.bp.is-wide .bp__grid {
  grid-template-columns: minmax(0, 1fr) clamp(280px, 25cqi, 380px);
  align-items: start;
}
.bp.is-wide .bp__head,
.bp.is-wide .card--aug {
  grid-column: 1 / -1;
}
.col {
  display: contents;
}
.card {
  position: relative;
  border-radius: 10px;
  border: 1px solid rgba(200, 170, 110, 0.16);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.01)),
    rgba(14, 14, 16, 0.86);
  box-shadow:
    0 10px 30px rgba(0, 0, 0, 0.4),
    inset 0 1px 0 rgba(255, 255, 255, 0.04);
  padding: var(--pad);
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
    0 0 18px rgba(200, 170, 110, 0.25);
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
  border: 1px solid rgba(200, 170, 110, 0.35);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
}
.path :deep(.it.core .item) {
  border-color: var(--gold-2);
  box-shadow:
    0 0 0 1px rgba(200, 170, 110, 0.35),
    0 0 12px rgba(200, 170, 110, 0.22);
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
  border: 1px solid rgba(200, 170, 110, 0.35);
  color: var(--gold-1);
  font-size: 12px;
  background: rgba(200, 170, 110, 0.06);
  white-space: nowrap;
  cursor: pointer;
}
.btn:hover:not(:disabled) {
  border-color: rgba(200, 170, 110, 0.6);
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
  background: rgba(10, 200, 185, 0.14);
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
  border: 1px dashed rgba(200, 170, 110, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--gold-3);
  font-size: 16px;
}

/* ---------- 1.6.55 宽屏两列 ---------- */
.bp.is-xwide .bp__grid {
  grid-template-columns: minmax(0, 1fr) clamp(380px, 34cqi, 560px);
  grid-template-rows: auto 1fr;
}
.bp.is-xwide .bp__head {
  grid-column: 1;
  grid-row: 1;
}
.bp.is-xwide .col {
  grid-column: 1;
  grid-row: 2;
  display: flex;
  flex-direction: column;
  gap: var(--gap);
  min-width: 0;
}
.bp.is-xwide .card--aug {
  grid-column: 2;
  grid-row: 1 / span 2;
  position: sticky;
  top: 0;
  max-height: calc(100vh - 118px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.bp.is-xwide .card--aug .ags {
  grid-template-columns: minmax(0, 1fr);
  overflow-y: auto;
  min-height: 0;
  padding-right: 2px;
  scrollbar-width: thin;
}
.bp.is-xwide .card--aug .agh {
  position: sticky;
  top: -6px;
  z-index: 1;
  padding-top: 6px;
  margin-top: -6px;
  background: #151517;
}
.bp.is-xwide .card--aug .hide-narrow {
  display: none;
}
/* 左列符文卡片：宽屏回到横排，不再竖着堆 */
.bp.is-xwide .loadout {
  flex-direction: row;
  align-items: center;
  gap: 14px;
}
.bp.is-xwide .loadout .vsep {
  display: block;
}
.bp.is-xwide .loadout__st {
  margin-left: auto;
}
/* S 级速览 */
.sq {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin: -2px 0 10px;
  padding: 8px;
  border-radius: 8px;
  background: linear-gradient(90deg, rgba(200, 170, 110, 0.1), rgba(200, 170, 110, 0.02));
  border: 1px solid rgba(200, 170, 110, 0.18);
}
.sq__h {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
  color: var(--gold-1);
  margin-right: 4px;
}
.sq__c {
  --aic: 20px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 8px 0 3px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 12px;
  white-space: nowrap;
}
.sq__c.is-kPrismatic {
  border-color: rgba(143, 123, 255, 0.4);
}
.sq__c.is-kGold {
  border-color: rgba(216, 178, 90, 0.4);
}
.sq__c .ai {
  border-radius: 50%;
  overflow: hidden;
}
</style>
