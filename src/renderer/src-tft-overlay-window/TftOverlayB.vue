<template>
  <!--
    1.6.42 云顶小窗 · 设计 B（单列 HUD，340 宽）：
    节点大卡「现在 X → 下一步」+ 5 段节奏轨 / 阵容勾选（两套钉住 + 追星计数）/ 散件 → 装备 / 提示 / 阵容图。
    收起是一行 40px。全部手动点选，不读游戏画面；不显示任何强化信息。动效只用 CSS，系统减少动态时关闭。
  -->
  <div
    class="ovb"
    :class="{ 'is-through': through, 'is-collapsed': !expanded }"
    @pointermove="onPointerMove"
    @pointerleave="setHover(false)"
  >
    <!-- ───────── 收起：一行 ───────── -->
    <div v-if="!expanded" class="ovb-row">
      <div class="ovb-ring" :style="{ '--p': `${progressPct}%` }" :title="`阵容 ${prog.have}/${prog.total}`">
        <b>{{ prog.have }}/{{ prog.total || 0 }}</b>
      </div>
      <button
        class="ovb-q ia"
        title="当前回合：左键 +1，右键 −1"
        @click="bump(1)"
        @contextmenu.prevent="bump(-1)"
      >
        {{ st.round }}
      </button>
      <span class="ovb-row__tx" :title="nextStep ? `${nextStep.at} ${nextStep.title}：${nextStep.text}` : ''">
        <template v-if="nextStep">下一步 <b>{{ nextStep.at }} {{ nextStep.title }}</b></template>
        <template v-else>{{ active?.name ?? '还没有小窗阵容' }}</template>
        <template v-if="craft.made.length"> · 可合 {{ craft.made.length }}</template>
      </span>
      <button class="ovb-ib ia" title="展开" @click="setExpanded(true)">▾</button>
      <button class="ovb-ib ia" title="隐藏（Alt+Shift+T 可再打开）" @click="hide">✕</button>
    </div>

    <!-- ───────── 展开 ───────── -->
    <template v-else>
      <!-- 1.6.81 B10：≥400 宽时左侧班德尔徽记栏（容器查询），更窄时徽记缩进顶栏 -->
      <aside class="ovb-aside" aria-hidden="true">
        <span class="ovb-aside__medal"><img :src="bandleEmblem" alt="" draggable="false" /></span>
        <b class="ovb-aside__n" :title="active?.name">{{ active ? shortName(active.name) : '云顶小窗' }}</b>
        <small class="ovb-aside__e">BANDLE · TFT</small>
        <span v-if="active?.quality" class="ovb-aside__q">{{ active.quality }}</span>
      </aside>
      <div class="ovb-top">
        <img class="ovb-emb-s" :src="bandleEmblem" alt="" draggable="false" />
        <span v-if="active?.quality" class="ovb-q">{{ active.quality }}</span>
        <div class="ovb-dots">
          <button
            v-for="(l, i) in pinned"
            :key="l.name + i"
            class="ovb-dot ia"
            :class="{ on: focus === i }"
            :title="l.name"
            @click="setFocus(i)"
          >
            <span class="ovb-dot__n">{{ shortName(l.name) }}</span>
            <b>{{ tickProgress(l, ticksOf(l)).have }}/{{ l.heroes.length }}</b>
          </button>
        </div>
        <span class="ovb-sp" />
        <button
          class="ovb-ib ia"
          :class="{ on: through }"
          :title="through ? '点一下关闭鼠标穿透' : '开启鼠标穿透（点击会落到游戏里，按钮仍可点）'"
          @click="toggleThrough"
        >
          {{ through ? '穿透中' : '穿透' }}
        </button>
        <button class="ovb-ib ia" title="收起成一行" @click="setExpanded(false)">▴</button>
        <button class="ovb-ib ia" title="隐藏（Alt+Shift+T 可再打开）" @click="hide">✕</button>
      </div>

      <div v-if="!active" class="ovb-empty">
        还没有选定阵容。<br />在 Haru-LOTF「云顶之弈 › 阵容」里点「设为小窗」，高分段推荐和专家攻略都可以；再设一套会自动钉成第二个。
      </div>

      <div v-else-if="lightbox !== null" class="ovb-lb">
        <div class="ovb-lb__bar">
          <b>{{ imgLabel(lightbox) }} · 图 {{ lightbox + 1 }}/{{ images.length }}</b>
          <span class="ovb-sp" />
          <button class="ovb-ib ia" :disabled="images.length < 2" @click="lbStep(-1)">‹</button>
          <button class="ovb-ib ia" :disabled="images.length < 2" @click="lbStep(1)">›</button>
          <button
            class="ovb-ib ia"
            :class="{ on: playing }"
            :disabled="images.length < 2"
            title="手动开启轮播（4 秒一张）"
            @click="togglePlay"
          >
            {{ playing ? '❚❚' : '▶' }}
          </button>
          <button class="ovb-ib ia" @click="closeLightbox">返回</button>
        </div>
        <div class="ovb-lb__img ia" @wheel.prevent="onWheel">
          <img :src="images[lightbox]" :style="{ transform: `scale(${lbZoom})` }" draggable="false" />
        </div>
      </div>

      <div v-else class="ovb-body">
        <!-- 节点大卡 -->
        <section class="ovb-node" :class="{ 'is-done': node.finished }">
          <div class="ovb-node__r1">
            <div>
              <div class="ovb-lbl">现在</div>
              <div class="ovb-big">{{ st.round }}</div>
            </div>
            <button class="ovb-ib ovb-ib--s ia" title="回合 −1" @click="bump(-1)">−</button>
            <button class="ovb-ib ovb-ib--s ia" title="回合 +1" @click="bump(1)">+</button>
            <div v-if="nextStep" class="ovb-lbl ovb-node__next">
              {{ node.finished ? '最后一步' : '下一步' }} · {{ nextStep.at }}<template v-if="nextStep.level">
                · {{ nextStep.level }}级</template
              >
              <b>{{ nextStep.title }}</b>
            </div>
            <button class="ovb-ib ovb-ib--s ia ovb-reset" title="新一局：回合、勾选、散件、计数清零" @click="resetGame">↺</button>
          </div>
          <p v-if="nextStep">{{ nextStep.text }}</p>
          <div class="ovb-rail">
            <button
              v-for="(x, i) in steps"
              :key="i"
              class="ia"
              :class="{ d: i <= node.done, c: i === node.next && !node.finished }"
              :title="`${x.at} ${x.title}：${x.text}`"
              @click="st.round = x.at"
            >
              {{ x.at }}
            </button>
          </div>
        </section>

        <!-- 阵容勾选 -->
        <section class="ovb-sec">
          <button class="ovb-sh ia" @click="fold('lineup')">
            阵容勾选 <span class="ovb-chip">{{ prog.have }}/{{ prog.total }}</span>
            <span class="ovb-ar">点头像勾 · 右键计张数 {{ st.folded.lineup ? '▸' : '▾' }}</span>
          </button>
          <template v-if="!st.folded.lineup">
            <div class="ovb-strip">
              <div v-for="h in active.heroes" :key="h.heroId" class="ovb-cell">
                <button
                  class="ovb-av ia"
                  :class="{ miss: !isTicked(h.heroId), carry: h.carry }"
                  :style="{ '--cc': costColor(h.cost) }"
                  :title="`${h.name}（${h.cost} 费${h.star && h.star > 1 ? `，推荐 ${h.star} 星` : ''}）`"
                  @click="toggleTick(h.heroId)"
                  @contextmenu.prevent="addCopy(h.heroId, $event.shiftKey ? -1 : 1)"
                >
                  <img v-if="h.image" :src="h.image" draggable="false" />
                  <span v-if="isTicked(h.heroId)" class="ovb-tick">✓</span>
                  <span class="ovb-cost">{{ h.cost || '?' }}</span>
                </button>
                <span class="ovb-n" :title="h.name">{{ h.name }}</span>
                <span v-if="h.items.length" class="ovb-its">
                  <img v-for="(it, j) in h.items" :key="j" :src="it.image" :title="it.name" draggable="false" />
                </span>
                <span v-if="chaseOf(h.heroId)" class="ovb-pips" :title="`${chaseOf(h.heroId)!.label}：${copies(h.heroId)}/${chaseOf(h.heroId)!.need}`">
                  <i
                    v-for="k in 3"
                    :key="k"
                    :class="{ on: pipOn(h.heroId, k) }"
                  />
                </span>
              </div>
            </div>
            <div class="ovb-bar"><i :style="{ width: `${progressPct}%` }" /></div>
            <div class="ovb-small">
              <template v-if="prog.missing.length">还缺 <b>{{ prog.missing.map((h) => h.name).join('、') }}</b></template>
              <template v-else-if="prog.total">阵容已齐</template>
              <template v-if="chase.length">
                · 追星：<span v-for="(c, i) in chase" :key="c.hero.heroId"
                  >{{ i ? '、' : '' }}{{ c.hero.name }} {{ copies(c.hero.heroId) }}/{{ c.need }}</span
                >
              </template>
            </div>
          </template>
        </section>

        <!-- 散件 → 装备 -->
        <section class="ovb-sec">
          <button class="ovb-sh ia" @click="fold('craft')">
            散件 → 装备 <span class="ovb-chip">可合 {{ craft.made.length }}</span>
            <span class="ovb-ar">点散件 +1 · 右键 −1 {{ st.folded.craft ? '▸' : '▾' }}</span>
          </button>
          <template v-if="!st.folded.craft">
            <div class="ovb-tray">
              <button
                v-for="c in components"
                :key="c.key"
                class="ovb-comp ia"
                :class="{ has: (st.held[c.key] ?? 0) > 0 }"
                :title="c.name"
                @click="addHeld(c.key, 1)"
                @contextmenu.prevent="addHeld(c.key, -1)"
              >
                <img :src="c.image" draggable="false" />
                <span v-if="(st.held[c.key] ?? 0) > 0" class="ovb-comp__n">{{ st.held[c.key] }}</span>
              </button>
            </div>
            <div class="ovb-recs">
              <div v-for="(m, i) in craft.made.slice(0, 4)" :key="'m' + i" class="ovb-rec">
                <span class="ovb-q ovb-q--n">{{ i + 1 }}</span>
                <img class="ovb-rec__i" :src="m.item.image" draggable="false" />
                <span class="ovb-rec__name">{{ m.item.name }}</span>
                <span class="ovb-rec__eq">{{ formulaText(m.item.formula) }}</span>
                <span class="ovb-rec__to">→ {{ m.hero.name }}<small v-if="m.lineup"> ²</small></span>
              </div>
              <div v-for="(m, i) in nearShown" :key="'n' + i" class="ovb-rec nr">
                <span class="ovb-q ovb-q--blank" />
                <img class="ovb-rec__i" :src="m.item.image" draggable="false" />
                <span class="ovb-rec__name">{{ m.item.name }}</span>
                <span class="ovb-rec__ms"
                  >差 <img v-for="k in m.miss" :key="k" :src="compByKey.get(k)?.image" :title="compByKey.get(k)?.name"
                /></span>
                <span class="ovb-rec__to">→ {{ m.hero.name }}</span>
              </div>
              <div v-if="!craft.made.length && !nearShown.length" class="ovb-small">
                点上面手里有的散件，按钉住阵容主C 的毕业装优先推荐。
              </div>
            </div>
          </template>
        </section>

        <!-- 提示 -->
        <section v-if="tips.length" class="ovb-sec">
          <div class="ovb-sh">
            提示
            <span class="ovb-seg">
              <button
                v-for="(t, i) in tips"
                :key="t.label"
                class="ia"
                :class="{ on: tipIdx === i }"
                @click="st.tipTab = i"
              >
                {{ t.label }}
              </button>
            </span>
            <button class="ovb-ar ia" @click="tipOpen = !tipOpen">{{ tipOpen ? '收起' : '展开全文' }}</button>
          </div>
          <div class="ovb-tipbox" :class="{ open: tipOpen }">{{ tips[tipIdx]?.text }}</div>
        </section>

        <!-- 1.6.46：升级提示（原「工具资料」里的等级 / 经验、各等级卡池概率）；等级手动选 -->
        <section class="ovb-sec">
          <div class="ovb-sh">
            升级提示
            <span class="ovb-lv">
              <button class="ovb-ib ovb-ib--s ia" title="等级 −1" @click="setHintLevel(hintLevel - 1)">−</button>
              <b>{{ hint.level }}级</b>
              <button class="ovb-ib ovb-ib--s ia" title="等级 +1" @click="setHintLevel(hintLevel + 1)">+</button>
            </span>
            <button class="ovb-ar ia" @click="oddsOpen = !oddsOpen">{{ oddsOpen ? '收起' : '全部等级' }}</button>
          </div>
          <div class="ovb-odds">
            <span v-for="(o, i) in hint.odds" :key="i" :class="`c${i + 1}`">{{ i + 1 }}费 {{ o }}%</span>
          </div>
          <div class="ovb-small">
            {{ hint.xpToNext === null ? '已满级' : `升 ${hint.level + 1} 级要 ${hint.xpToNext} 经验（买 ${hint.buysToNext} 次）` }}
          </div>
          <table v-if="oddsOpen" class="ovb-oddtab">
            <tr v-for="r in oddsRows" :key="r.level" :class="{ on: r.level === hint.level }">
              <td>{{ r.level }}级</td>
              <td v-for="(o, i) in r.odds" :key="i" :class="`c${i + 1}`">{{ o || '·' }}</td>
              <td class="xp">{{ r.xpToNext ?? '—' }}</td>
            </tr>
          </table>
        </section>

        <!-- 阵容图：跟随节点，点开放大，轮播只手动 -->
        <section v-if="images.length" class="ovb-sec">
          <button class="ovb-sh ia" @click="fold('imgs')">
            阵容图 <span class="ovb-ar">跟随节点 · 点开放大 {{ st.folded.imgs ? '▸' : '▾' }}</span>
          </button>
          <div v-if="!st.folded.imgs" class="ovb-thumbs">
            <button
              v-for="(img, i) in images"
              :key="i"
              class="ovb-thumb ia"
              :class="{ c: i === currentImage }"
              @click="openLightbox(i)"
            >
              <img :src="img" draggable="false" />
              <span>{{ imgLabel(i) }}</span>
            </button>
          </div>
        </section>
      </div>

      <div class="ovb-ft">
        <span class="ovb-ft__src" :title="active?.source">{{ active?.source || 'Alt+Shift+T 开关' }}</span>
        <span class="ovb-sp" />
        <button v-if="cycleCount > 1" class="ovb-ib ovb-ib--s ia" title="上一个阵容（Alt+Shift+←）" @click="cycle(-1)">‹</button>
        <button v-if="cycleCount > 1" class="ovb-ib ovb-ib--s ia" title="下一个阵容（Alt+Shift+→）" @click="cycle(1)">›</button>
        <button v-if="active?.code" class="ovb-ib ovb-ib--s ia" title="复制阵容码，去阵容规划器粘贴" @click="copyCode">
          {{ codeCopied ? '已复制' : '复制码' }}
        </button>
      </div>
    </template>

    <!-- 回合推进到节点：3 秒提示条（CSS 淡入淡出） -->
    <Transition name="ovb-toast">
      <div v-if="toast" :key="toast.at" class="ovb-toast">
        <small>到点了 · {{ toast.at }}</small>
        <b>{{ toast.level ? `${toast.level} 级 · ` : '' }}{{ toast.title }}</b>
        <span>{{ toast.text }}</span>
      </div>
    </Transition>

    <div v-if="showImportHint && expanded" class="ovb-hint">
      阵容码已复制：打开云顶「阵容规划器」→ 导入 / Ctrl+V 粘贴，开启拿牌提醒
    </div>

    <!-- 框内四角：上两角 CSS 金色折角，下两角班德尔角饰（不压内容：底栏左右留了位置） -->
    <i class="ovb-cn ovb-cn--tl" aria-hidden="true" />
    <i class="ovb-cn ovb-cn--tr" aria-hidden="true" />
    <img v-if="expanded" class="ovb-cnimg ovb-cnimg--bl" :src="bandleCorner" alt="" draggable="false" aria-hidden="true" />
    <img v-if="expanded" class="ovb-cnimg ovb-cnimg--br" :src="bandleCorner" alt="" draggable="false" aria-hidden="true" />

    <div v-if="expanded" class="ovb-grip ia" title="拖动调整小窗大小" @pointerdown="startResize" />
  </div>
</template>

<script setup lang="ts">
import bandleCorner from '@main-window/assets/hub/corners/bandle.webp'
import bandleEmblem from '@main-window/assets/hub/emblems/bandle.webp'
import { levelHint } from '@shared/tft/odds'
import { useInstance } from '@renderer-shared/shards'
import { useAkariApiStore } from '@renderer-shared/shards/akari-api/store'
import { PiniaMobxUtilsRenderer } from '@renderer-shared/shards/pinia-mobx-utils'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import type { OverlayLineup } from '@shared/tft/lineup-insights'
import { currentNode, guideTempoSteps, roundValue, stepRound } from '@shared/tft/meta-normalize'
import { chaseTargets, componentByKey, craftPlan, tickProgress } from '@shared/tft/overlay-plan'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'

const s = useTftOverlayWindowStore()
const wm = useInstance(WindowManagerRenderer)

// 云顶数值表：从主进程同步远程 config/tft-tables.json，同步失败就用内置数值
const akariApi = useAkariApiStore()
useInstance(PiniaMobxUtilsRenderer)
  .sync('akari-api-main', 'state', akariApi)
  .catch((error) => console.warn('tft tables sync failed, using builtin values', error))

// ---------------------------------------------------------------- 本局状态（只在小窗本地）

interface OvState {
  round: string
  ticks: Record<string, string[]>
  copies: Record<string, number>
  held: Record<string, number>
  focus: number
  tipTab: number
  folded: { lineup: boolean; craft: boolean; imgs: boolean }
  touchedAt: number
}
const KEY = 'haru-ovb-state-v1'
const fresh = (): OvState => ({
  round: '1-1',
  ticks: {},
  copies: {},
  held: {},
  focus: 0,
  tipTab: 0,
  folded: { lineup: false, craft: false, imgs: false },
  touchedAt: Date.now()
})
function readState(): OvState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (raw && typeof raw === 'object') return { ...fresh(), ...raw, folded: { ...fresh().folded, ...raw.folded } }
  } catch {
    // ignore
  }
  return fresh()
}
// 1.6.46：升级提示（静态资料，等级手动选，记在本地）
const HINT_LEVEL_KEY = 'haru-ovb-hint-level'
const hintLevel = ref(Number(localStorage.getItem(HINT_LEVEL_KEY)) || 6)
const setHintLevel = (lv: number) => {
  hintLevel.value = Math.min(Math.max(lv, 3), 10)
  localStorage.setItem(HINT_LEVEL_KEY, String(hintLevel.value))
}
const hint = computed(() => levelHint(hintLevel.value, 0, akariApi.tftTables))
const oddsOpen = ref(false)
const oddsRows = computed(() => [3, 4, 5, 6, 7, 8, 9, 10].map((lv) => levelHint(lv, 0, akariApi.tftTables)))

const st = reactive<OvState>(readState())
// 超过 40 分钟没动过：视为新一局（回合 / 勾选 / 散件清零，折叠和页签保留）
if (Date.now() - st.touchedAt > 40 * 60_000) Object.assign(st, { ...fresh(), folded: st.folded, tipTab: st.tipTab })
watch(
  st,
  () => {
    st.touchedAt = Date.now()
    localStorage.setItem(KEY, JSON.stringify(st))
  },
  { deep: true }
)
const resetGame = () => Object.assign(st, { ...fresh(), folded: st.folded, tipTab: st.tipTab, focus: st.focus })

// ---------------------------------------------------------------- 阵容

const expanded = computed(() => !!s.settings.expanded)
const through = computed(() => !!s.settings.clickThrough)
const pinned = computed(() =>
  [s.settings.lineup, s.settings.lineup2].filter((l): l is OverlayLineup => !!l && !!l.name)
)
const focus = computed(() => (st.focus < pinned.value.length ? st.focus : 0))
const active = computed<OverlayLineup | null>(() => pinned.value[focus.value] ?? null)
const setFocus = (i: number) => (st.focus = i)
const shortName = (n: string) => {
  const t = n.replace(/^【|】.*$/g, '').replace(/^[^】]*】/, '')
  const base = /·(.+)$/.exec(n)?.[1] ?? (t || n)
  return base.length > 6 ? base.slice(0, 6) : base
}

const ticksOf = (l: OverlayLineup) => st.ticks[l.name] ?? []
const isTicked = (id: string) => !!active.value && ticksOf(active.value).includes(id)
const toggleTick = (id: string) => {
  const l = active.value
  if (!l) return
  const cur = new Set(ticksOf(l))
  if (cur.has(id)) cur.delete(id)
  else cur.add(id)
  st.ticks = { ...st.ticks, [l.name]: [...cur] }
}
const prog = computed(() => tickProgress(active.value, active.value ? ticksOf(active.value) : []))
const progressPct = computed(() => (prog.value.total ? Math.round((prog.value.have / prog.value.total) * 100) : 0))

const chase = computed(() => chaseTargets(active.value))
const chaseOf = (id: string) => chase.value.find((c) => c.hero.heroId === id) ?? null
const copies = (id: string) => st.copies[id] ?? 0
const addCopy = (id: string, d: number) => {
  const c = chaseOf(id)
  const max = c?.need ?? 9
  st.copies = { ...st.copies, [id]: Math.max(0, Math.min(max, copies(id) + d)) }
}
/** 三格：两星目标每格 1 张；三星目标每格 3 张 */
const pipOn = (id: string, k: number) => {
  const c = chaseOf(id)
  if (!c) return false
  return copies(id) >= (c.need === 9 ? k * 3 : k)
}

// ---------------------------------------------------------------- 节奏

const steps = computed(() => {
  const l = active.value
  if (!l) return []
  if (l.steps?.length) return l.steps
  // 旧快照（1.6.41 之前设的小窗阵容）没有节点：按成型等级套模板
  const lv = l.stages?.find((x) => x.label === '成型')?.level ?? null
  return guideTempoSteps({ needLevel: lv, dTimeInfo: '', earlyInfo: '', earlyRound: '' } as any)
})
const node = computed(() => currentNode(steps.value, st.round))
const nextStep = computed(() => steps.value[node.value.next] ?? null)

const toast = ref<{ at: string; level: number | null; title: string; text: string } | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | null = null
const bump = (d: 1 | -1) => {
  const before = roundValue(st.round)
  st.round = stepRound(st.round, d)
  if (d > 0) {
    const hit = steps.value.find((x) => roundValue(x.at) > before && roundValue(x.at) <= roundValue(st.round))
    if (hit) {
      toast.value = { at: hit.at, level: hit.level, title: hit.title, text: hit.text }
      if (toastTimer) clearTimeout(toastTimer)
      toastTimer = setTimeout(() => (toast.value = null), 3000)
    }
  }
}

// ---------------------------------------------------------------- 散件 → 装备

const components = computed(() => {
  const list = active.value?.components ?? s.settings.lineup?.components ?? s.settings.lineup2?.components ?? []
  return list.slice(0, 9)
})
const compByKey = computed(() => componentByKey(components.value))
const addHeld = (key: string, d: number) => {
  st.held = { ...st.held, [key]: Math.max(0, Math.min(9, (st.held[key] ?? 0) + d)) }
}
/** 正在看的阵容优先，另一个钉住的阵容其次 */
const craft = computed(() => {
  const order = focus.value === 1 ? [pinned.value[1], pinned.value[0]] : pinned.value
  return craftPlan(order, st.held)
})
const nearShown = computed(() => craft.value.near.slice(0, 2))
const formulaText = (f?: string[]) => (f ?? []).map((k) => compByKey.value.get(k)?.name ?? k).join('+')

// ---------------------------------------------------------------- 提示 / 图

const tips = computed(() => active.value?.tips ?? [])
const tipIdx = computed(() => Math.min(st.tipTab, Math.max(0, tips.value.length - 1)))
const tipOpen = ref(false)
watch(tipIdx, () => (tipOpen.value = false))

const images = computed(() => active.value?.images ?? [])
/** 图和节点对应：3 张 = 前期 / 中期 / 成型；其它按顺序平均分到节点上 */
const imageStage = (i: number) => {
  const n = images.value.length
  if (n <= 1) return 'final'
  if (n === 2) return i === 0 ? 'mid' : 'final'
  return i === 0 ? 'early' : i === n - 1 ? 'final' : 'mid'
}
const imgLabel = (i: number) => ({ early: '前期', mid: '中期', final: '成型' })[imageStage(i)]
const currentImage = computed(() => {
  const stage = nextStep.value?.stage ?? 'final'
  const idx = images.value.findIndex((_, i) => imageStage(i) === stage)
  return idx >= 0 ? idx : images.value.length - 1
})
const lightbox = ref<number | null>(null)
const lbZoom = ref(1)
const playing = ref(false)
let playTimer: ReturnType<typeof setInterval> | null = null
const openLightbox = (i: number) => {
  lightbox.value = i
  lbZoom.value = 1
}
const closeLightbox = () => {
  lightbox.value = null
  stopPlay()
}
const lbStep = (d: number) => {
  const n = images.value.length
  if (!n || lightbox.value === null) return
  lightbox.value = (lightbox.value + d + n) % n
  lbZoom.value = 1
}
const stopPlay = () => {
  playing.value = false
  if (playTimer) clearInterval(playTimer)
  playTimer = null
}
const togglePlay = () => {
  if (playing.value) return stopPlay()
  playing.value = true
  playTimer = setInterval(() => lbStep(1), 4000)
}
const onWheel = (e: WheelEvent) => {
  lbZoom.value = Math.max(1, Math.min(3, lbZoom.value + (e.deltaY < 0 ? 0.25 : -0.25)))
}
watch(active, () => closeLightbox())

// ---------------------------------------------------------------- 窗口

const COST_COLORS: Record<number, string> = { 1: '#9aa3b2', 2: '#3cc17a', 3: '#3e8ef7', 4: '#b65cf0', 5: '#f3b84a', 7: '#ff8a3d' }
const costColor = (c: number) => COST_COLORS[c] ?? '#666'
const setExpanded = (v: boolean) => wm.tftOverlayWindow.setExpanded(v)
const toggleThrough = () => wm.tftOverlayWindow.setClickThrough(!through.value)
const hide = () => wm.tftOverlayWindow.hide()
const fold = (k: keyof OvState['folded']) => (st.folded = { ...st.folded, [k]: !st.folded[k] })
const cycleCount = computed(() => s.settings.cycle?.length ?? 0)
const cycle = (d: 1 | -1) => wm.tftOverlayWindow.cycleLineup(d)

// 穿透模式下，鼠标在可点元素上时临时接收点击
let hovering = false
let resizing = false
const setHover = (v: boolean) => {
  if (resizing && !v) return
  if (hovering === v) return
  hovering = v
  void wm.tftOverlayWindow.setHoverControls(v)
}
const onPointerMove = (e: PointerEvent) => {
  const t = e.target as Element | null
  setHover(!!t?.closest?.('.ia'))
}

const now = ref(Date.now())
const tick = setInterval(() => (now.value = Date.now()), 1000)
onBeforeUnmount(() => {
  clearInterval(tick)
  stopPlay()
  if (toastTimer) clearTimeout(toastTimer)
})
const showImportHint = computed(() => !!active.value?.copiedAt && now.value - active.value.copiedAt < 15_000)

const codeCopied = ref(false)
const copyCode = async () => {
  const code = active.value?.code
  if (!code) return
  try {
    await navigator.clipboard.writeText(code)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = code
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
  codeCopied.value = true
  setTimeout(() => (codeCopied.value = false), 1500)
}

let start = { x: 0, y: 0, w: 0, h: 0 }
let raf = 0
const startResize = (e: PointerEvent) => {
  resizing = true
  start = { x: e.screenX, y: e.screenY, w: window.innerWidth, h: window.innerHeight }
  const el = e.currentTarget as HTMLElement
  el.setPointerCapture(e.pointerId)
  const move = (ev: PointerEvent) => {
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(
      () => void wm.tftOverlayWindow.resizeTo(start.w + ev.screenX - start.x, start.h + ev.screenY - start.y)
    )
  }
  const up = (ev: PointerEvent) => {
    resizing = false
    el.releasePointerCapture(ev.pointerId)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
}
</script>

<style>
.ovb {
  --line: rgba(200, 170, 110, 0.18);
  --line-strong: rgba(200, 170, 110, 0.42);
  --line-2: rgba(255, 255, 255, 0.08);
  --gold-1: #f1dc9a;
  --gold-2: var(--la-gold, #c8aa6e);
  --gold-bg: rgba(200, 170, 110, 0.13);
  --t1: #ece6d6;
  --t2: #b3ad98;
  --t3: #958f7f;
  --teal: #b48cff;
  --teal-bg: rgba(178, 140, 255, 0.12);
  --bad: #f07a7a;
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 8px;
  /* 1.6.81 B10 班德尔配色：暖木金框 + 深梅紫底 + 紫色强调；不透明度仍由小窗设置控制 */
  border: 1px solid rgba(214, 172, 108, 0.6);
  background:
    radial-gradient(120% 60% at 0% 0%, rgba(150, 100, 220, 0.14), transparent 60%),
    linear-gradient(180deg, rgba(214, 172, 108, 0.06), rgba(0, 0, 0, 0) 120px),
    linear-gradient(165deg, rgba(34, 22, 36, 0.94), rgba(16, 11, 20, 0.92));
  box-shadow:
    inset 0 0 0 3px rgba(0, 0, 0, 0.35),
    inset 0 0 0 4px rgba(214, 172, 108, 0.16);
  container: ovb / inline-size;
  color: var(--t1);
  overflow: hidden;
  font-size: 12px;
}
/* ── 1.6.81 B10 框饰 ── */
.ovb-cn {
  position: absolute;
  width: 10px;
  height: 10px;
  pointer-events: none;
  border: 0 solid rgba(236, 200, 130, 0.85);
}
.ovb-cn--tl {
  left: 3px;
  top: 3px;
  border-left-width: 2px;
  border-top-width: 2px;
  border-top-left-radius: 5px;
}
.ovb-cn--tr {
  right: 3px;
  top: 3px;
  border-right-width: 2px;
  border-top-width: 2px;
  border-top-right-radius: 5px;
}
.ovb-cnimg {
  position: absolute;
  bottom: 2px;
  width: 22px;
  height: 22px;
  pointer-events: none;
  opacity: 0.85;
}
.ovb-cnimg--bl {
  left: 2px;
  transform: scaleY(-1);
}
.ovb-cnimg--br {
  right: 2px;
  transform: scale(-1, -1);
}
.ovb-emb-s {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  object-fit: contain;
}
.ovb-aside {
  display: none;
}
/* 宽版（≥400）：左侧徽记栏 96px，右侧内容和窄版同一套（宽 ≈ 320） */
@container ovb (min-width: 400px) {
  .ovb-aside {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 96px;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 18px 6px 0;
    border-right: 1px solid rgba(214, 172, 108, 0.22);
    background:
      radial-gradient(80% 40% at 50% 18%, rgba(160, 110, 230, 0.22), transparent 70%),
      linear-gradient(180deg, rgba(60, 38, 30, 0.35), rgba(20, 14, 22, 0.2));
    -webkit-app-region: drag;
  }
  .ovb-emb-s,
  .ovb-top > .ovb-q {
    display: none;
  }
  .ovb-top,
  .ovb-empty,
  .ovb-lb,
  .ovb-body,
  .ovb-ft {
    margin-left: 96px;
  }
}
.ovb-aside__medal {
  display: grid;
  place-items: center;
  width: 66px;
  height: 66px;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 35%, #2a1d3c, #120c18 70%);
  box-shadow:
    0 0 0 2px #b08a52,
    0 0 0 4px rgba(16, 11, 20, 0.9),
    0 0 0 5px rgba(214, 172, 108, 0.45),
    0 0 14px rgba(160, 110, 230, 0.35);
}
.ovb-aside__medal img {
  width: 52px;
  height: 52px;
  object-fit: contain;
}
.ovb-aside__n {
  max-width: 100%;
  margin-top: 12px;
  font-size: 14px;
  color: #f1dc9a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ovb-aside__e {
  margin-top: 2px;
  font-size: 9px;
  letter-spacing: 0.12em;
  color: #a8957a;
  white-space: nowrap;
}
.ovb-aside__q {
  margin-top: 8px;
  padding: 0 7px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 800;
  color: #1a1206;
  background: linear-gradient(180deg, #f3d27a, #b8901f);
}
.ovb *,
.ovb *::before,
.ovb *::after {
  box-sizing: border-box;
}
.ovb button {
  font-family: inherit;
  color: inherit;
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
}
.ovb.is-through {
  border-style: dashed;
}
.ovb-sp {
  flex: 1;
}
.ovb-ib {
  -webkit-app-region: no-drag;
  white-space: nowrap;
  height: 22px;
  min-width: 22px;
  padding: 0 6px !important;
  display: inline-grid;
  place-items: center;
  border-radius: 6px;
  border: 1px solid var(--line) !important;
  color: #e9d39a !important;
  font-size: 11px;
  flex-shrink: 0;
}
.ovb-ib:hover {
  background: var(--gold-bg) !important;
}
.ovb-ib:disabled {
  opacity: 0.4;
  cursor: default;
}
.ovb-ib.on {
  border-color: rgba(178, 140, 255, 0.7) !important;
  color: var(--teal) !important;
}
.ovb-ib--s {
  height: 20px;
  min-width: 20px;
}
.ovb-q {
  flex-shrink: 0;
  padding: 0 5px !important;
  border-radius: 4px;
  font-size: 10.5px;
  font-weight: 800;
  color: #1a1405 !important;
  background: linear-gradient(180deg, #f3d27a, #b8901f) !important;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}
.ovb-q--n {
  width: 16px;
  text-align: center;
  padding: 0 !important;
}
.ovb-q--blank {
  width: 16px;
  background: none !important;
}
/* 收起 */
.ovb-row {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 100%;
  padding: 0 6px 0 6px;
  -webkit-app-region: drag;
}
.ovb-row button {
  -webkit-app-region: no-drag;
}
.ovb-ring {
  --p: 0%;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  background: conic-gradient(var(--teal) 0 var(--p), rgba(255, 255, 255, 0.12) var(--p) 100%);
  transition: background 0.3s;
}
.ovb-ring b {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #0b0d0f;
  display: grid;
  place-items: center;
  font-size: 9.5px;
  font-weight: 800;
  color: var(--teal);
  font-variant-numeric: tabular-nums;
}
.ovb-row__tx {
  flex: 1;
  min-width: 0;
  font-size: 11.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ovb-row__tx b {
  color: var(--teal);
}
/* 顶栏 */
.ovb-top {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 6px 6px 8px;
  -webkit-app-region: drag;
}
.ovb-top button {
  -webkit-app-region: no-drag;
}
.ovb-dots {
  display: flex;
  gap: 4px;
  min-width: 0;
}
.ovb-dot {
  height: 20px;
  padding: 0 7px !important;
  border-radius: 10px;
  font-size: 11px;
  display: flex;
  align-items: center;
  gap: 4px;
  border: 1px solid var(--line-2) !important;
  color: var(--t2) !important;
  white-space: nowrap;
  min-width: 0;
}
.ovb-dot__n {
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 76px;
}
.ovb-dot.on {
  border-color: rgba(178, 140, 255, 0.6) !important;
  color: var(--t1) !important;
  background: var(--teal-bg) !important;
}
.ovb-dot b {
  color: var(--teal);
  font-variant-numeric: tabular-nums;
}
.ovb-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-bottom: 8px;
}
.ovb-body::-webkit-scrollbar {
  width: 5px;
}
.ovb-body::-webkit-scrollbar-thumb {
  border-radius: 3px;
  background: rgba(233, 207, 127, 0.3);
}
.ovb-empty {
  flex: 1;
  padding: 14px 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--t2);
}
/* 节点大卡 */
.ovb-node {
  margin: 2px 8px 0;
  padding: 9px 10px 8px;
  border-radius: 10px;
  border: 1px solid rgba(178, 140, 255, 0.45);
  background: linear-gradient(135deg, rgba(178, 140, 255, 0.16), rgba(178, 140, 255, 0.04));
  animation: ovb-glow 2.6s ease-in-out infinite;
}
.ovb-node.is-done {
  animation: none;
}
.ovb-node__r1 {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ovb-node__next {
  margin-left: 6px;
  min-width: 0;
  flex: 1;
}
.ovb-reset {
  align-self: flex-start;
}
.ovb-big {
  font-size: 22px;
  font-weight: 800;
  color: var(--teal);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.ovb-lbl {
  font-size: 10.5px;
  color: var(--t2);
  line-height: 1.25;
}
.ovb-lbl b {
  display: block;
  font-size: 13px;
  color: var(--t1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ovb-node p {
  margin: 6px 0 0;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--t1);
}
.ovb-rail {
  display: flex;
  margin-top: 8px;
}
.ovb-rail button {
  flex: 1;
  position: relative;
  font-size: 10px;
  color: var(--t3) !important;
  text-align: center;
  padding-top: 9px !important;
  white-space: nowrap;
}
.ovb-rail button::before {
  content: '';
  position: absolute;
  top: 2px;
  left: 0;
  right: 0;
  height: 3px;
  background: rgba(255, 255, 255, 0.12);
  transition: background 0.3s;
}
.ovb-rail button::after {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  margin-left: -3.5px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #3a3a40;
  transition:
    background 0.3s,
    box-shadow 0.3s;
}
.ovb-rail button.d {
  color: var(--t2) !important;
}
.ovb-rail button.d::before,
.ovb-rail button.d::after {
  background: var(--gold-2);
}
.ovb-rail button.c {
  color: var(--teal) !important;
  font-weight: 700;
}
.ovb-rail button.c::after {
  background: var(--teal);
  box-shadow: 0 0 0 3px rgba(178, 140, 255, 0.25);
}
/* 分节 */
.ovb-sec {
  margin: 8px 8px 0;
  border-left: 2px solid var(--gold-2);
  padding-left: 8px;
}
.ovb-sh {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--gold-1) !important;
  margin-bottom: 6px;
  text-align: left;
}
.ovb-chip {
  font-weight: 600;
  font-size: 10.5px;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--gold-bg);
  color: var(--gold-1);
}
.ovb-ar {
  margin-left: auto;
  color: var(--t3) !important;
  font-weight: 400;
  font-size: 10.5px;
  white-space: nowrap;
}
.ovb-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}
.ovb-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  width: 33px;
}
.ovb-av {
  position: relative;
  width: 30px;
  height: 30px;
  border-radius: 6px;
  background: #000 !important;
  box-shadow: 0 0 0 2px var(--cc, #666);
  flex-shrink: 0;
}
.ovb-av img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 6px;
  display: block;
  transition: filter 0.2s;
}
.ovb-av.miss img {
  filter: grayscale(1) brightness(0.42);
}
.ovb-av.miss {
  box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.22);
}
.ovb-av.carry {
  box-shadow:
    0 0 0 2px var(--cc),
    0 0 9px 1px rgba(240, 200, 80, 0.6);
}
.ovb-av.carry.miss {
  box-shadow:
    0 0 0 1.5px rgba(255, 255, 255, 0.22),
    0 0 7px 1px rgba(240, 200, 80, 0.35);
}
.ovb-tick {
  position: absolute;
  left: -5px;
  top: -5px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--teal);
  color: #06201d;
  font-size: 9px;
  font-weight: 900;
  display: grid;
  place-items: center;
  box-shadow: 0 0 0 2px #0c0c0f;
  animation: ovb-pop 0.18s ease-out;
}
.ovb-cost {
  position: absolute;
  right: -4px;
  bottom: -4px;
  width: 11px;
  height: 11px;
  border-radius: 3px;
  font-size: 8.5px;
  line-height: 11px;
  font-weight: 800;
  text-align: center;
  color: #fff;
  background: rgba(12, 12, 14, 0.85);
  box-shadow: 0 0 0 1px var(--cc);
}
.ovb-n {
  font-size: 10px;
  max-width: 33px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: clip;
  text-overflow: ellipsis;
  color: var(--t2);
}
.ovb-its {
  display: flex;
}
.ovb-its img {
  width: 11px;
  height: 11px;
  border-radius: 2px;
}
.ovb-pips {
  display: flex;
  gap: 2px;
}
.ovb-pips i {
  width: 7px;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.12);
  transition: background 0.2s;
}
.ovb-pips i.on {
  background: var(--gold-1);
}
.ovb-bar {
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.1);
  margin: 7px 0 4px;
  overflow: hidden;
}
.ovb-bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--gold-2), var(--teal));
  transition: width 0.3s ease;
}
.ovb-small {
  font-size: 11px;
  line-height: 1.55;
  color: var(--t2);
}
.ovb-small b {
  color: var(--bad);
  font-weight: 600;
}
.ovb-tray {
  display: flex;
  gap: 3px;
}
.ovb-comp {
  position: relative;
  width: 29px;
  height: 29px;
  border-radius: 6px;
  box-shadow: 0 0 0 1px var(--line-2);
}
.ovb-comp img {
  width: 100%;
  height: 100%;
  border-radius: 6px;
  display: block;
  filter: grayscale(0.85) brightness(0.5);
  transition: filter 0.15s;
}
.ovb-comp.has {
  box-shadow: 0 0 0 2px var(--gold-2);
}
.ovb-comp.has img {
  filter: none;
}
.ovb-comp__n {
  position: absolute;
  right: -4px;
  top: -5px;
  min-width: 14px;
  height: 14px;
  border-radius: 7px;
  padding: 0 3px;
  font-size: 9.5px;
  line-height: 14px;
  font-weight: 800;
  color: #1a1405;
  background: var(--gold-1);
  text-align: center;
}
.ovb-recs {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 6px;
}
.ovb-rec {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  min-width: 0;
}
.ovb-rec__i {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  flex-shrink: 0;
}
.ovb-rec__name {
  white-space: nowrap;
}
.ovb-rec__eq {
  color: var(--t3);
  font-size: 10.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.ovb-rec__to {
  margin-left: auto;
  color: var(--gold-1);
  font-weight: 600;
  white-space: nowrap;
}
.ovb-rec.nr {
  color: var(--t2);
}
.ovb-rec.nr .ovb-rec__i {
  filter: grayscale(0.6) brightness(0.7);
}
.ovb-rec.nr .ovb-rec__to {
  color: var(--t2);
  font-weight: 400;
}
.ovb-rec__ms {
  white-space: nowrap;
}
.ovb-rec__ms img {
  width: 14px;
  height: 14px;
  border-radius: 3px;
  outline: 1px dashed var(--bad);
  outline-offset: 1px;
  vertical-align: -3px;
  margin-left: 3px;
}
.ovb-seg {
  display: flex;
  gap: 2px;
  margin-left: 4px;
}
.ovb-seg button {
  font-size: 10.5px;
  padding: 0 6px !important;
  border-radius: 4px;
  color: var(--t2) !important;
  border: 1px solid var(--line-2) !important;
  font-weight: 400;
}
.ovb-seg button.on {
  color: #1a1405 !important;
  background: var(--gold-1) !important;
  border-color: var(--gold-1) !important;
  font-weight: 700;
}
.ovb-tipbox {
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--t1);
  max-height: 74px;
  overflow: hidden;
  position: relative;
  user-select: text;
}
.ovb-tipbox::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 18px;
  background: linear-gradient(transparent, rgba(9, 11, 13, 0.95));
}
.ovb-tipbox.open {
  max-height: none;
}
.ovb-tipbox.open::after {
  display: none;
}
.ovb-thumbs {
  display: flex;
  gap: 5px;
}
.ovb-thumb {
  flex: 1;
  position: relative;
  height: 48px;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid var(--line) !important;
}
.ovb-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  opacity: 0.7;
}
.ovb-thumb span {
  position: absolute;
  left: 4px;
  bottom: 2px;
  font-size: 10px;
  color: var(--t1);
  text-shadow: 0 1px 2px #000;
}
.ovb-thumb.c {
  border: 1.5px solid var(--teal) !important;
}
.ovb-thumb.c img {
  opacity: 1;
}
.ovb-ft {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 26px 5px;
  font-size: 10.5px;
  color: var(--t3);
  border-top: 1px solid var(--line-2);
  flex-shrink: 0;
  min-height: 28px;
}
.ovb-ft__src {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* 灯箱 */
.ovb-lb {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 10px;
  background: rgba(5, 6, 7, 0.94);
}
.ovb-lb__bar {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
}
.ovb-lb__bar b {
  color: var(--teal);
  white-space: nowrap;
}
.ovb-lb__img {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border-radius: 6px;
  border: 1px solid var(--line-2);
}
.ovb-lb__img img {
  width: 100%;
  display: block;
  transform-origin: top left;
  transition: transform 0.15s;
}
/* 到点提示条 */
.ovb-toast {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 34px;
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid rgba(178, 140, 255, 0.6);
  background: rgba(9, 11, 13, 0.96);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6);
  pointer-events: none;
}
.ovb.is-collapsed .ovb-toast {
  display: none;
}
.ovb-toast small {
  font-size: 10.5px;
  color: var(--t2);
}
.ovb-toast b {
  font-size: 14px;
  font-weight: 800;
  color: var(--teal);
}
.ovb-toast span {
  font-size: 11.5px;
  line-height: 1.5;
}
.ovb-toast-enter-active,
.ovb-toast-leave-active {
  transition:
    opacity 0.25s ease,
    transform 0.25s ease;
}
.ovb-toast-enter-from,
.ovb-toast-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
.ovb-hint {
  padding: 5px 8px;
  font-size: 11px;
  line-height: 1.5;
  color: #1a1408;
  background: #e9cf7f;
  flex-shrink: 0;
}
.ovb-grip {
  /* 1.6.81：右下角班德尔角饰本身就是拖拽把手（不再另画斜线，避免和角饰叠在一起） */
  position: absolute;
  right: 0;
  bottom: 0;
  width: 24px;
  height: 24px;
  cursor: nwse-resize;
  z-index: 5;
}
@keyframes ovb-glow {
  0%,
  100% {
    box-shadow:
      0 0 0 1px rgba(178, 140, 255, 0.55),
      0 0 0 rgba(178, 140, 255, 0);
  }
  50% {
    box-shadow:
      0 0 0 1px rgba(178, 140, 255, 0.9),
      0 0 12px rgba(178, 140, 255, 0.35);
  }
}
@keyframes ovb-pop {
  from {
    transform: scale(0.6);
    opacity: 0;
  }
  to {
    transform: none;
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ovb *,
  .ovb *::before,
  .ovb *::after,
  .ovb {
    animation: none !important;
    transition: none !important;
  }
}
.ovb-lv {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 6px;
}
.ovb-odds {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
}
.ovb-odds .c1,
.ovb-oddtab .c1 {
  color: #c9d3dc;
}
.ovb-odds .c2,
.ovb-oddtab .c2 {
  color: #6fdc8c;
}
.ovb-odds .c3,
.ovb-oddtab .c3 {
  color: #6fb6ff;
}
.ovb-odds .c4,
.ovb-oddtab .c4 {
  color: #d58cff;
}
.ovb-odds .c5,
.ovb-oddtab .c5 {
  color: #f0c75e;
}
.ovb-oddtab {
  width: 100%;
  margin-top: 4px;
  border-collapse: collapse;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.ovb-oddtab td {
  padding: 1px 3px;
  text-align: right;
}
.ovb-oddtab td:first-child {
  text-align: left;
  opacity: 0.7;
}
.ovb-oddtab td.xp {
  opacity: 0.6;
}
.ovb-oddtab tr.on {
  background: rgba(200, 170, 110, 0.14);
}
</style>
