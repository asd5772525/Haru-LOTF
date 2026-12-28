<template>
  <!-- 1.6.65：对局内提示卡片。整窗鼠标穿透，只有一张卡、不出声
       1.6.78：每个城邦一套版式（外形、纹理、装饰件、装备槽形状都不同），素材用城邦素材包；
       装饰都在窗口内、不压文字；设置里「调整位置」时可以拖动 -->
  <Transition name="hint">
    <div
      v-if="hint"
      class="card"
      :class="[`r-${theme.key}`, { 'is-evil': plan?.offMeta, 'is-arranging': arranging }]"
      @pointerdown="onDown"
    >
      <div v-if="art.main" class="bg" :style="{ backgroundImage: `url(${art.main})` }" />
      <template v-for="(d, i) in decor" :key="i">
        <img v-if="d.src" class="d" :class="d.cls" :src="d.src" />
        <div v-else class="d-css" :class="d.cls" />
      </template>

      <div class="crest">
        <img v-if="art.crest" class="c" :src="art.crest" />
        <span v-if="plan?.offMeta" class="evb">邪</span>
      </div>

      <div class="body">
        <div class="hd">
          <span class="t">{{ preview && !arranging ? '预览 · ' : '' }}{{ titleText }}</span>
          <span class="n">
            <template v-if="plan"
              >{{ plan.ownedCount }}<small>/{{ plan.items.length }}</small></template
            >
            <template v-else>{{ hint.dead ? 'KIA' : 'GO' }}</template>
          </span>
        </div>

        <template v-if="plan">
          <div v-if="plan.options.length > 1" class="tabs">
            <span
              v-for="(o, i) in plan.options"
              :key="o.tag + i"
              class="tab"
              :class="{ on: i === plan.active, evil: o.offMeta }"
            >
              <b>{{ o.tag }}</b
              >{{ shortLabel(o.label) }}<em>{{ o.ownedCount }}/{{ o.items.length }}</em>
            </span>
          </div>
          <div class="nx-line">
            <i>{{ plan.next ? '下一件' : '已齐' }}</i>
            <b>{{ plan.next ? plan.next.name : '出装已齐' }}</b>
            <span>{{ plan.label }}{{ plan.offMeta ? ' · 非主流' : '' }}</span>
          </div>
          <div class="slots">
            <span
              v-for="it in plan.items"
              :key="it.id"
              class="s"
              :class="{ own: it.owned, nx: plan.next?.id === it.id, txt: !it.icon }"
            >
              <img
                v-if="it.icon"
                :src="it.icon"
                @error="(e) => ((e.target as HTMLImageElement).style.display = 'none')"
              />
              <span v-else>{{ it.name.slice(0, 2) }}</span>
            </span>
          </div>
        </template>

        <div v-if="threatText" class="th"><i>威胁</i><span v-html="threatText" /></div>
        <div v-else-if="hint.dead && s.showEvent && hint.event" class="th">
          <i>战况</i><span>{{ hint.event }}</span>
        </div>
        <div v-else-if="!hint.dead && plan" class="th mute"><i>提示</i>离开泉水后自动收起</div>
      </div>

      <div class="ft">
        {{ theme.latin }}<span>{{ theme.name }} · {{ theme.place }}</span>
      </div>

      <div v-if="arranging" class="arrange" @pointerdown.stop>
        <span>按住卡片拖到想要的位置</span>
        <button @click="reset">复位</button>
        <button class="ok" @click="done">完成</button>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useGameHintWindowStore } from '@renderer-shared/shards/window-manager/store'
import { type HintItemPlan, planProgress } from '@shared/haru/game-hint'
import { REGION_KEYS, REGION_THEMES, type RegionKey, roleAsset } from '@shared/haru/hub-regions'
import { computed } from 'vue'

const store = useGameHintWindowStore()
const wm = useInstance(WindowManagerRenderer)
const hint = computed(() => store.hint)
const preview = computed(() => store.preview)
const arranging = computed(() => store.arranging)
const s = store.settings

// 预览时还没有导入过出装，就给一份示例（只有名字，没有图标）
const DEMO_PLAN: HintItemPlan = {
  championId: 0,
  plans: [
    {
      tag: 'A',
      label: '法强流',
      items: ['法师之靴', '卢登的伙伴', '影焰', '灭世者的死亡之帽', '虚空之杖', '中娅沙漏'].map(
        (name, i) => ({ id: -1 - i, name })
      )
    },
    {
      tag: '邪修',
      label: '坦克流',
      offMeta: true,
      items: ['水银之靴', '日炎圣盾', '荆棘之甲', '振奋盔甲'].map((name, i) => ({
        id: -11 - i,
        name
      }))
    }
  ]
}

const plan = computed(() => {
  if (!s.showItems || !hint.value) return null
  const src = s.itemPlan ?? (preview.value ? DEMO_PLAN : null)
  return planProgress(src, hint.value.myItems)
})

/** 标签里只放短名（「法强流」→「法强」，「邪修 · 坦克流」→「坦克」） */
const shortLabel = (l: string) =>
  l
    .replace(/^邪修\s*·\s*/, '')
    .replace(/流.*$/, '')
    .slice(0, 4) || l.slice(0, 4)

const threatText = computed(() => {
  const h = hint.value
  if (!h?.dead) return ''
  const esc = (v: string) => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
  const parts: string[] = []
  if (s.showThreat && h.threat) {
    const t = h.threat
    parts.push(`对面 <b>${esc(t.champion)}</b> ${t.kills}/${t.deaths}/${t.assists}`)
  }
  if (s.showAntiHeal && h.enemyAntiHeal > 0) parts.push(`已出 ${h.enemyAntiHeal} 件重伤`)
  return parts.join(' · ')
})

const theme = computed(() => {
  const k = s.region as RegionKey
  return REGION_THEMES[REGION_KEYS.includes(k) ? k : 'noxus']
})

/** 1.6.78：标题按城邦换说法 */
const TITLES: Record<RegionKey, [string, string]> = {
  noxus: ['开局 · 出征', '阵亡 · 重整'],
  ionia: ['开局 · 花开', '阵亡 · 冥想'],
  freljord: ['开局 · 狩猎', '阵亡 · 回暖'],
  shurima: ['开局 · 飞升', '阵亡 · 重生'],
  piltover: ['开局 · 发明', '阵亡 · 校准'],
  zaun: ['开局 · 超频', '阵亡 · 重启'],
  bilgewater: ['开局 · 起航', '阵亡 · 靠岸'],
  demacia: ['开局 · 先锋', '阵亡 · 集结'],
  shadowisles: ['开局 · 游荡', '阵亡 · 复生'],
  targon: ['开局 · 登顶', '阵亡 · 归位'],
  void: ['开局 · 进化', '阵亡 · 孵化'],
  bandle: ['开局 · 冒险', '阵亡 · 打盹'],
  ixtal: ['开局 · 试炼', '阵亡 · 新生'],
  runeterra: ['开局 · 启程', '阵亡 · 驻足']
}
const titleText = computed(() => {
  const t = TITLES[theme.value.key as RegionKey] ?? TITLES.noxus
  return hint.value?.dead ? t[1] : t[0]
})

// 和指挥台共用城邦素材（同一次构建里只打包一份）
const ASSETS = import.meta.glob('../src-main-window/assets/hub/regions/*/*.webp', {
  eager: true,
  import: 'default'
}) as Record<string, string>
const asset = (key: string, name: string) =>
  ASSETS[`../src-main-window/assets/hub/regions/${key}/${name}.webp`] ?? null
const art = computed(() => {
  const t = theme.value
  return { main: asset(t.key, 'main'), crest: asset(t.key, roleAsset(t, 'crest')) }
})

/** 1.6.78：每个城邦的装饰件。a = 素材编号（图片），没有 a 的是纯 CSS 装饰 */
type Decor = { a?: string; cls: string }
const DECOR: Record<RegionKey, Decor[]> = {
  noxus: [
    { a: '03', cls: 'banner' },
    { a: '05', cls: 'axes' }
  ],
  ionia: [
    { a: '03', cls: 'blossom' },
    { a: '05', cls: 'lotus' }
  ],
  freljord: [{ a: '05', cls: 'crystal' }, { cls: 'frost' }],
  shurima: [{ a: '05', cls: 'sun' }, { a: '07', cls: 'obelisk' }, { cls: 'glyph' }],
  piltover: [{ a: '09', cls: 'brass tl' }, { a: '09', cls: 'brass br' }, { cls: 'gear' }],
  zaun: [{ a: '05', cls: 'flask' }, { cls: 'pipe' }, { cls: 'hazard' }],
  bilgewater: [
    { a: '05', cls: 'chest' },
    { cls: 'nail n1' },
    { cls: 'nail n2' },
    { cls: 'nail n3' },
    { cls: 'nail n4' }
  ],
  demacia: [{ a: '13', cls: 'trim tl' }, { a: '13', cls: 'trim br' }, { cls: 'sash' }],
  shadowisles: [{ a: '04', cls: 'lantern' }, { cls: 'mist' }],
  targon: [{ cls: 'stars' }, { a: '05', cls: 'orb' }],
  void: [{ a: '09', cls: 'tendril' }, { a: '05', cls: 'shard' }, { cls: 'veins' }],
  bandle: [
    { a: '05', cls: 'mush' },
    { a: '09', cls: 'leaf' }
  ],
  ixtal: [
    { a: '05', cls: 'gems' },
    { a: '09', cls: 'vine' }
  ],
  // 1.6.79：无归属 — 金框角饰 + 面具灵旗 + 星点，一半金一半青（双面具）
  runeterra: [
    { a: '09', cls: 'corner' },
    { a: '10', cls: 'flag' },
    { cls: 'dust' },
    { cls: 'split' }
  ]
}
const decor = computed(() => {
  const k = theme.value.key as RegionKey
  return (DECOR[k] ?? []).map((d) => ({ cls: d.cls, src: d.a ? asset(k, d.a) : null }))
})

// 拖动：按屏幕坐标的位移移动窗口（窗口不抢焦点，用 pointer capture 跟手）
let last: { x: number; y: number } | null = null
let pending = { dx: 0, dy: 0 }
let raf = 0
const flush = () => {
  raf = 0
  if (pending.dx || pending.dy) void wm.gameHintWindow.moveBy(pending.dx, pending.dy)
  pending = { dx: 0, dy: 0 }
}
const onMove = (e: PointerEvent) => {
  if (!last) return
  pending.dx += e.screenX - last.x
  pending.dy += e.screenY - last.y
  last = { x: e.screenX, y: e.screenY }
  if (!raf) raf = requestAnimationFrame(flush)
}
const onUp = (e: PointerEvent) => {
  last = null
  ;(e.target as HTMLElement).releasePointerCapture?.(e.pointerId)
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
}
const onDown = (e: PointerEvent) => {
  if (!arranging.value) return
  last = { x: e.screenX, y: e.screenY }
  ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}
const done = () => void wm.gameHintWindow.arrange(false)
const reset = () => void wm.gameHintWindow.resetPosition()
</script>

<style>
html,
body,
#app {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: transparent;
  user-select: none;
  font-family: 'Microsoft YaHei', system-ui, sans-serif;
}
</style>
<style scoped>
.card {
  font-family: inherit;
  --a: #fff;
  --a2: #aaa;
  --ink: #eee;
  --bg0: #111;
  --bg1: #000;
  --shape: none;
  position: absolute;
  inset: 0;
  color: var(--ink);
  font-size: 12px;
}
.card::before {
  content: '';
  position: absolute;
  inset: 0;
  clip-path: var(--shape);
  background: var(--frame, var(--a));
}
.card > .bg {
  position: absolute;
  inset: 1.5px;
  clip-path: var(--shape);
  background-size: cover;
  background-position: 70% 40%;
  opacity: 0.22;
  mix-blend-mode: screen;
  z-index: 1;
}
.card::after {
  content: '';
  position: absolute;
  inset: 1.5px;
  clip-path: var(--shape);
  background: var(--fill, linear-gradient(160deg, var(--bg0), var(--bg1)));
  z-index: 0;
}
.d,
.d-css {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  object-fit: contain;
}
.crest {
  position: absolute;
  z-index: 4;
  left: 12px;
  top: 30px;
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.crest .c {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 0 8px color-mix(in srgb, var(--a) 60%, transparent));
}
.evb {
  position: absolute;
  right: -4px;
  top: -4px;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #8a2be2, #d04bff);
  color: #fff;
  font-size: 11px;
  font-weight: 900;
  border-radius: 50%;
  box-shadow: 0 0 8px #b04bff;
}
.body {
  position: absolute;
  z-index: 5;
  left: 96px;
  right: 14px;
  top: 10px;
  bottom: 22px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.hd {
  display: flex;
  align-items: baseline;
  gap: 8px;
  height: 22px;
}
.hd .t {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: #fff;
  white-space: nowrap;
  text-shadow: 0 1px 2px #000;
}
.hd .n {
  margin-left: auto;
  font-family: Consolas, 'Cascadia Mono', 'DejaVu Sans Mono', monospace;
  font-size: 16px;
  font-weight: 700;
  color: var(--a);
}
.hd .n small {
  font-size: 10px;
  opacity: 0.6;
}
.tabs {
  display: flex;
  gap: 4px;
  margin: 6px 0 7px;
}
.tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 18px;
  font-size: 10.5px;
  white-space: nowrap;
  color: color-mix(in srgb, var(--ink) 60%, transparent);
  background: rgba(255, 255, 255, 0.06);
}
.tab b {
  font-size: 10px;
}
.tab em {
  font-style: normal;
  font-family: Consolas, 'Cascadia Mono', 'DejaVu Sans Mono', monospace;
  font-size: 9px;
  opacity: 0.7;
}
.tab.on {
  color: #111;
  background: var(--a);
}
.tab.evil {
  color: #d9a6ff;
  background: rgba(150, 60, 220, 0.18);
}
.tab.evil.on {
  color: #fff;
  background: linear-gradient(90deg, #8a2be2, #c04bff);
}
.nx-line {
  display: flex;
  align-items: baseline;
  gap: 6px;
  white-space: nowrap;
  margin-bottom: 6px;
  min-width: 0;
}
.nx-line i {
  font-style: normal;
  font-size: 10px;
  font-weight: 700;
  color: var(--a);
  flex-shrink: 0;
}
.nx-line b {
  font-size: 12.5px;
  color: #fff;
  flex-shrink: 0;
}
.nx-line span {
  font-size: 10.5px;
  opacity: 0.55;
  overflow: hidden;
  text-overflow: ellipsis;
}
.slots {
  display: flex;
  gap: 6px;
  height: 28px;
  align-items: center;
}
.s {
  position: relative;
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  padding: 1.5px;
  background: color-mix(in srgb, var(--a2) 60%, transparent);
  clip-path: var(--slot, none);
  border-radius: var(--slotr, 0);
}
.s img {
  display: block;
  width: 100%;
  height: 100%;
  clip-path: var(--slot, none);
  border-radius: var(--slotr, 0);
}
.s.own img {
  filter: grayscale(1) brightness(0.42);
}
.s.own::after {
  content: '✓';
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8ff0a0;
  font-weight: 700;
}
.s.nx {
  background: var(--a);
  box-shadow: 0 0 10px var(--a);
}
.th {
  margin-top: 7px;
  font-size: 11.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.th i {
  font-style: normal;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  margin-right: 6px;
  color: var(--a);
  border: 1px solid color-mix(in srgb, var(--a) 55%, transparent);
}
.th b {
  color: var(--a);
}
.th.mute {
  opacity: 0.55;
}
.ft {
  position: absolute;
  z-index: 5;
  left: 14px;
  right: 16px;
  bottom: 6px;
  display: flex;
  justify-content: space-between;
  font-size: 9px;
  letter-spacing: 0.3em;
  color: var(--a2);
  font-weight: 700;
  white-space: nowrap;
}
.ft span {
  letter-spacing: 0.06em;
  font-weight: 400;
  opacity: 0.6;
  color: var(--ink);
}
.is-evil .crest .c {
  filter: drop-shadow(0 0 10px #b04bff) hue-rotate(0deg);
}

/* ===== 诺克萨斯：战旗 — 斜切铁框、左侧悬垂战旗、交叉战斧、刮痕 ===== */
.r-noxus {
  --a: #e0303f;
  --a2: #c9a27a;
  --ink: #efe4d6;
  --bg0: #2a0b0d;
  --bg1: #0b0708;
  --shape: polygon(18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%, 0 18px);
  --slot: polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px);
  --frame: linear-gradient(135deg, #e0303f, #5a1418 40%, #c9a27a);
}
.r-noxus .banner {
  left: 2px;
  top: -6px;
  width: 40px;
  height: 150px;
  opacity: 0.9;
}
.r-noxus .axes {
  left: 20px;
  top: 22px;
  width: 88px;
  opacity: 0.5;
  z-index: 3;
}
.r-noxus .crest {
  left: 22px;
}
.r-noxus .hd .t {
  font-weight: 900;
  letter-spacing: 0.2em;
}
.r-noxus .tab {
  clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
}
.r-noxus::after {
  background:
    repeating-linear-gradient(115deg, transparent 0 22px, rgba(224, 48, 63, 0.06) 22px 23px),
    linear-gradient(160deg, #2a0b0d, #0b0708);
}

/* ===== 艾欧尼亚：卷轴 — 圆角绢面、墨晕、樱枝探出、莲台托徽 ===== */
.r-ionia {
  --a: #3fd4b4;
  --a2: #f3b6c8;
  --ink: #f4efe6;
  --slotr: 50%;
  --frame: linear-gradient(90deg, #3fd4b4, #f3b6c8);
}
.r-ionia::before,
.r-ionia::after,
.r-ionia > .bg {
  border-radius: 18px 4px 18px 4px;
}
.r-ionia::after {
  background:
    radial-gradient(120% 90% at 0% 100%, rgba(63, 212, 180, 0.25), transparent 60%),
    radial-gradient(80% 80% at 100% 0%, rgba(243, 182, 200, 0.22), transparent 60%),
    linear-gradient(160deg, #1d2346, #0c1a24);
}
.r-ionia .blossom {
  right: -18px;
  top: -22px;
  width: 110px;
  opacity: 0.75;
}
.r-ionia .lotus {
  left: 8px;
  top: 84px;
  width: 80px;
  opacity: 0.85;
  z-index: 3;
}
.r-ionia .crest {
  top: 18px;
}
.r-ionia .hd .t {
  font-weight: 600;
  letter-spacing: 0.3em;
}
.r-ionia .tab {
  border-radius: 9px;
}
.r-ionia .slots {
  position: relative;
}
.r-ionia .slots::before {
  content: '';
  position: absolute;
  left: 0;
  right: 30px;
  top: 50%;
  height: 1px;
  background: linear-gradient(90deg, #f3b6c8, transparent);
}

/* ===== 弗雷尔卓德：冰晶 — 碎冰切角、霜边、冰晶破框、六角冰格 ===== */
.r-freljord {
  --a: #5ee0ff;
  --a2: #e7d3a8;
  --ink: #eef6fb;
  --shape: polygon(
    26px 0,
    100% 0,
    100% 12px,
    100% calc(100% - 26px),
    calc(100% - 12px) 100%,
    0 100%,
    0 calc(100% - 12px),
    0 26px
  );
  --slot: polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%);
  --frame: linear-gradient(135deg, #bff4ff, #5ee0ff 40%, #2a6a8a);
}
.r-freljord::after {
  background: linear-gradient(160deg, rgba(40, 90, 130, 0.95), #06121c);
}
.r-freljord .frost {
  position: absolute;
  inset: 1.5px;
  z-index: 2;
  clip-path: var(--shape);
  background:
    radial-gradient(60% 40% at 50% 0, rgba(255, 255, 255, 0.18), transparent),
    repeating-linear-gradient(60deg, transparent 0 14px, rgba(255, 255, 255, 0.04) 14px 15px),
    repeating-linear-gradient(-60deg, transparent 0 14px, rgba(255, 255, 255, 0.04) 14px 15px);
  box-shadow: inset 0 0 18px rgba(190, 240, 255, 0.35);
}
.r-freljord .crystal {
  left: -14px;
  top: -20px;
  width: 84px;
  opacity: 0.85;
  z-index: 3;
}
.r-freljord .crest {
  top: 40px;
}
.r-freljord .s {
  width: 28px;
  flex-basis: 28px;
}
.r-freljord .tab {
  clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0 50%);
}

/* ===== 恕瑞玛：日轮 — 阶梯缺角砂岩、身后太阳圆盘、方尖碑立柱、象形纹带 ===== */
.r-shurima {
  --a: #f3c34a;
  --a2: #3fa3d9;
  --ink: #fbf1dc;
  --shape: polygon(
    14px 0,
    calc(100% - 14px) 0,
    calc(100% - 14px) 7px,
    100% 7px,
    100% calc(100% - 7px),
    calc(100% - 14px) calc(100% - 7px),
    calc(100% - 14px) 100%,
    14px 100%,
    14px calc(100% - 7px),
    0 calc(100% - 7px),
    0 7px,
    14px 7px
  );
  --slot: polygon(0 4px, 4px 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 0 100%);
  --frame: linear-gradient(180deg, #ffe08a, #b0781e);
}
.r-shurima::after {
  background:
    radial-gradient(70% 90% at 12% 40%, rgba(243, 195, 74, 0.35), transparent 60%),
    linear-gradient(160deg, #4a2a0c, #1a0d05);
}
.r-shurima .sun {
  left: -10px;
  top: -8px;
  width: 118px;
  opacity: 0.55;
  z-index: 2;
  animation: none;
}
.r-shurima .obelisk {
  right: 4px;
  top: 8px;
  height: 148px;
  width: 34px;
  opacity: 0.45;
}
.r-shurima .body {
  right: 36px;
}
.r-shurima .glyph {
  position: absolute;
  z-index: 3;
  left: 14px;
  right: 14px;
  bottom: 18px;
  height: 3px;
  background: repeating-linear-gradient(
    90deg,
    #f3c34a 0 6px,
    transparent 6px 9px,
    #3fa3d9 9px 11px,
    transparent 11px 14px
  );
  opacity: 0.5;
}
.r-shurima .hd .t {
  color: #ffe7a8;
}
.r-shurima .tab.on {
  background: linear-gradient(180deg, #ffe08a, #d29a2e);
}

/* ===== 皮尔特沃夫：仪表 — 黄铜角件、蓝图网格、齿轮环、表盘计数 ===== */
.r-piltover {
  --a: #4fc3ff;
  --a2: #d9a441;
  --ink: #f3efe6;
  --slotr: 4px;
  --frame: linear-gradient(135deg, #d9a441, #7a5a20 50%, #d9a441);
}
.r-piltover::before,
.r-piltover::after,
.r-piltover > .bg {
  border-radius: 6px;
}
.r-piltover::after {
  background:
    linear-gradient(rgba(79, 195, 255, 0.07) 1px, transparent 1px) 0 0/12px 12px,
    linear-gradient(90deg, rgba(79, 195, 255, 0.07) 1px, transparent 1px) 0 0/12px 12px,
    linear-gradient(160deg, #1e2e4c, #0b111c);
}
.r-piltover .brass {
  width: 46px;
  opacity: 0.95;
  z-index: 6;
}
.r-piltover .tl {
  left: -2px;
  top: -2px;
}
.r-piltover .br {
  right: -2px;
  bottom: -2px;
  transform: rotate(180deg);
}
.r-piltover .gear {
  position: absolute;
  z-index: 3;
  left: 8px;
  top: 22px;
  width: 84px;
  height: 84px;
  border-radius: 50%;
  background: repeating-conic-gradient(#d9a441 0 6deg, transparent 6deg 15deg);
  -webkit-mask: radial-gradient(circle, transparent 36px, #000 37px, #000 41px, transparent 42px);
  opacity: 0.7;
}
.r-piltover .crest {
  left: 14px;
  top: 28px;
}
.r-piltover .hd .n {
  padding: 0 6px;
  border: 1px solid #d9a441;
  border-radius: 3px;
  font-size: 13px;
  color: #4fc3ff;
}
.r-piltover .s {
  box-shadow: inset 0 0 0 1px #d9a441;
}

/* ===== 祖安：管线 — 锈管贯穿、发光毒液进度、警示条脚、烧瓶 ===== */
.r-zaun {
  --a: #7dff4a;
  --a2: #ff4fb4;
  --ink: #e9f3e2;
  --shape: polygon(0 0, calc(100% - 22px) 0, 100% 22px, 100% 100%, 10px 100%, 0 calc(100% - 10px));
  --slot: polygon(0 0, 100% 0, 100% 100%, 0 100%);
  --frame: linear-gradient(135deg, #7dff4a, #2c4a1e 50%, #6a4a2a);
}
.r-zaun::after {
  background:
    radial-gradient(60% 70% at 15% 70%, rgba(125, 255, 74, 0.2), transparent),
    linear-gradient(160deg, #16281a, #060906);
}
.r-zaun .flask {
  left: 4px;
  top: 70px;
  width: 62px;
  opacity: 0.75;
  z-index: 3;
}
.r-zaun .crest {
  top: 12px;
  left: 16px;
  width: 66px;
  height: 66px;
}
.r-zaun .pipe {
  position: absolute;
  z-index: 3;
  left: 96px;
  right: 14px;
  top: 112px;
  height: 6px;
  border-radius: 3px;
  background: linear-gradient(90deg, #7dff4a 0 34%, #2a3a22 34%);
  box-shadow:
    0 0 8px rgba(125, 255, 74, 0.6),
    inset 0 0 0 1px #6a4a2a;
}
.r-zaun .hazard {
  position: absolute;
  z-index: 3;
  left: 1.5px;
  right: 1.5px;
  bottom: 1.5px;
  height: 6px;
  background: repeating-linear-gradient(135deg, #d8ff3a 0 6px, #111 6px 12px);
  opacity: 0.55;
}
.r-zaun .slots {
  margin-bottom: 6px;
}
.r-zaun .ft {
  bottom: 10px;
}
.r-zaun .tab.on {
  color: #061;
}

/* ===== 比尔吉沃特：悬赏令 — 木板 + 钉、羊皮纸芯、宝箱、海怪绳角 ===== */
.r-bilgewater {
  --a: #ffb347;
  --a2: #3fc1b0;
  --ink: #f6ecd9;
  --slotr: 50%;
  --frame: linear-gradient(180deg, #6b4526, #3a2412);
}
.r-bilgewater::before,
.r-bilgewater::after,
.r-bilgewater > .bg {
  border-radius: 3px;
}
.r-bilgewater::after {
  background:
    repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.18) 0 1px, transparent 1px 29px),
    repeating-linear-gradient(90deg, rgba(255, 200, 140, 0.03) 0 2px, transparent 2px 7px),
    linear-gradient(160deg, #3a2614, #1a1009);
}
.r-bilgewater .chest {
  left: 6px;
  top: 96px;
  width: 70px;
  opacity: 0.85;
  z-index: 3;
}
.r-bilgewater .rope {
  right: -6px;
  top: -8px;
  width: 60px;
  opacity: 0.7;
  transform: scaleX(-1);
}
.r-bilgewater .crest {
  top: 12px;
}
.r-bilgewater .nail {
  position: absolute;
  z-index: 6;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #e9d2a0, #5a4020);
}
.r-bilgewater .n1 {
  left: 5px;
  top: 5px;
}
.r-bilgewater .n2 {
  right: 5px;
  top: 5px;
}
.r-bilgewater .n3 {
  left: 5px;
  bottom: 5px;
}
.r-bilgewater .n4 {
  right: 5px;
  bottom: 5px;
}
.r-bilgewater .hd .t {
  color: #ffd79a;
  letter-spacing: 0.1em;
}
.r-bilgewater .tab {
  border-radius: 2px;
  border: 1px dashed rgba(255, 179, 71, 0.35);
  background: transparent;
}
.r-bilgewater .tab.on {
  background: #ffb347;
  border-style: solid;
}
.r-bilgewater .s {
  box-shadow: 0 0 0 1px #3a2412;
}

/* ===== 德玛西亚：白金盾 — 白大理石亮面、金色嵌边角件、蓝色绶带、深字 ===== */
.r-demacia {
  --a: #c99a2e;
  --a2: #2c4f8f;
  --ink: #1d2a44;
  --shape: polygon(
    10px 0,
    calc(100% - 10px) 0,
    100% 10px,
    100% calc(100% - 10px),
    calc(100% - 10px) 100%,
    10px 100%,
    0 calc(100% - 10px),
    0 10px
  );
  --slot: polygon(
    4px 0,
    calc(100% - 4px) 0,
    100% 4px,
    100% calc(100% - 4px),
    calc(100% - 4px) 100%,
    4px 100%,
    0 calc(100% - 4px),
    0 4px
  );
  --frame: linear-gradient(135deg, #f6dd8e, #b98a28 50%, #f6dd8e);
}
.r-demacia::after {
  background:
    radial-gradient(80% 80% at 80% 0, #ffffff, transparent 70%),
    linear-gradient(160deg, #f2efe6, #d4dbe8);
}
.r-demacia > .bg {
  opacity: 0.16;
  mix-blend-mode: multiply;
}
.r-demacia .trim {
  width: 58px;
  opacity: 0.95;
  z-index: 6;
}
.r-demacia .tl {
  left: -4px;
  top: -4px;
}
.r-demacia .br {
  right: -4px;
  bottom: -4px;
  transform: rotate(180deg);
}
.r-demacia .sash {
  position: absolute;
  z-index: 3;
  left: 30px;
  top: 0;
  width: 26px;
  height: 120px;
  background: linear-gradient(180deg, #2c4f8f, #1b3366);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 86%, 0 100%);
  opacity: 0.9;
}
.r-demacia .crest {
  top: 26px;
}
.r-demacia .hd .t {
  color: #1d2a44;
  text-shadow: none;
}
.r-demacia .nx-line b {
  color: #1d2a44;
}
.r-demacia .tab {
  background: rgba(29, 42, 68, 0.08);
  color: rgba(29, 42, 68, 0.7);
}
.r-demacia .tab.on {
  background: #2c4f8f;
  color: #fff;
}
.r-demacia .th b {
  color: #b0281e;
}
.r-demacia .ft span {
  color: #1d2a44;
}
.r-demacia .s.own::after {
  color: #1e8a3a;
  text-shadow: 0 0 2px #fff;
}

/* ===== 暗影岛：墓灯 — 拱顶墓碑形、雾气、悬挂魂灯、幽绿余光 ===== */
.r-shadowisles {
  --a: #5fffd0;
  --a2: #bfc7c4;
  --ink: #e4efea;
  --shape: polygon(0 30px, 20px 8px, 60px 0, 100% 0, 100% 100%, 0 100%);
  --slot: polygon(50% 0, 100% 30%, 100% 100%, 0 100%, 0 30%);
  --frame: linear-gradient(180deg, #5fffd0, #244a42 50%, #0f2a2a);
}
.r-shadowisles::after {
  background:
    radial-gradient(50% 60% at 18% 40%, rgba(95, 255, 208, 0.18), transparent),
    linear-gradient(170deg, #0f2626, #030606);
}
.r-shadowisles .mist {
  position: absolute;
  z-index: 3;
  left: 0;
  right: 0;
  bottom: 0;
  height: 70px;
  background: linear-gradient(0deg, rgba(160, 220, 210, 0.16), transparent);
  filter: blur(4px);
}
.r-shadowisles .lantern {
  right: 6px;
  top: -10px;
  width: 40px;
  height: 80px;
  opacity: 0.8;
}
.r-shadowisles .body {
  right: 44px;
}
.r-shadowisles .hd .t {
  color: #c8fff0;
  text-shadow: 0 0 8px rgba(95, 255, 208, 0.6);
}
.r-shadowisles .tab {
  border-bottom: 1px solid rgba(95, 255, 208, 0.35);
}

/* ===== 巨神峰：星图 — 星空底、星座线把装备连起来、星盘球托徽 ===== */
.r-targon {
  --a: #ffd27a;
  --a2: #c9b6ff;
  --ink: #f1eeff;
  --shape: polygon(50% 0, 100% 0, 100% 100%, 0 100%, 0 0);
  --slotr: 50%;
  --frame: linear-gradient(135deg, #ffd27a, #5a4aa0 50%, #c9b6ff);
}
.r-targon::before,
.r-targon::after,
.r-targon > .bg {
  border-radius: 40px 8px 8px 8px;
}
.r-targon::after {
  background:
    radial-gradient(1px 1px at 20% 30%, #fff, transparent),
    radial-gradient(1px 1px at 70% 20%, #fff, transparent),
    radial-gradient(1.5px 1.5px at 85% 70%, #fff, transparent),
    radial-gradient(1px 1px at 40% 80%, #fff, transparent),
    radial-gradient(1px 1px at 55% 45%, #fff, transparent),
    radial-gradient(70% 80% at 15% 30%, rgba(201, 182, 255, 0.25), transparent),
    linear-gradient(160deg, #1a1446, #05040f);
}
.r-targon .orb {
  left: 2px;
  top: 4px;
  width: 94px;
  opacity: 0.5;
  z-index: 3;
}
.r-targon .crest {
  top: 24px;
}
.r-targon .stars {
  position: absolute;
  z-index: 2;
  inset: 0;
  background:
    radial-gradient(1px 1px at 30% 60%, #fff8, transparent),
    radial-gradient(1px 1px at 92% 35%, #fff8, transparent);
}
.r-targon .slots {
  gap: 9px;
  position: relative;
}
.r-targon .slots::before {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  top: 50%;
  border-top: 1px dashed rgba(255, 210, 122, 0.6);
}
.r-targon .s {
  border-radius: 50%;
}
.r-targon .tab {
  border-radius: 9px;
  background: rgba(201, 182, 255, 0.08);
}

/* ===== 虚空：甲壳 — 不规则有机外形、触须角、紫色裂纹、眼睛徽记 ===== */
.r-void {
  --a: #c45cff;
  --a2: #4ff0ff;
  --ink: #f1e6ff;
  --shape: polygon(
    0 12px,
    12px 0,
    40% 4px,
    70% 0,
    100% 8px,
    100% 60%,
    97% 100%,
    60% 96%,
    20% 100%,
    0 92%
  );
  --slot: polygon(30% 0, 100% 15%, 85% 100%, 0 85%);
  --frame: linear-gradient(135deg, #c45cff, #3a1060 50%, #4ff0ff);
}
.r-void::after {
  background:
    radial-gradient(40% 60% at 20% 45%, rgba(196, 92, 255, 0.3), transparent),
    linear-gradient(160deg, #2a0b44, #05020a);
}
.r-void .tendril {
  right: -10px;
  bottom: -12px;
  width: 90px;
  opacity: 0.6;
  transform: scaleX(-1) rotate(180deg);
}
.r-void .shard {
  left: 44px;
  top: 96px;
  width: 52px;
  opacity: 0.6;
  z-index: 3;
}
.r-void .veins {
  position: absolute;
  z-index: 2;
  inset: 0;
  background:
    radial-gradient(
      circle at 30% 40%,
      transparent 30px,
      rgba(196, 92, 255, 0.12) 31px,
      transparent 33px
    ),
    radial-gradient(
      circle at 30% 40%,
      transparent 50px,
      rgba(79, 240, 255, 0.08) 51px,
      transparent 53px
    );
}
.r-void .crest {
  top: 22px;
}
.r-void .hd .t {
  color: #ecd2ff;
  text-shadow: 0 0 10px #c45cff;
}
.r-void .tab {
  clip-path: polygon(4px 0, 100% 3px, calc(100% - 4px) 100%, 0 calc(100% - 2px));
}

/* ===== 班德尔城：蘑菇屋 — 大圆角木框、暖色、蘑菇探头、叶片角、橡果槽 ===== */
.r-bandle {
  --a: #ffcf4a;
  --a2: #ff7a59;
  --ink: #fff8e6;
  --slotr: 9px;
  --frame: linear-gradient(180deg, #c98a3e, #7a4a1e);
}
.r-bandle::before,
.r-bandle::after,
.r-bandle > .bg {
  border-radius: 22px;
}
.r-bandle::after {
  background:
    radial-gradient(80% 60% at 50% 0, rgba(124, 194, 232, 0.35), transparent),
    linear-gradient(170deg, #2f4a2a, #16220f);
}
.r-bandle .mush {
  right: -8px;
  bottom: -6px;
  width: 74px;
  opacity: 0.85;
  z-index: 4;
}
.r-bandle .leaf {
  left: -6px;
  top: -6px;
  width: 60px;
  opacity: 0.8;
  z-index: 3;
}
.r-bandle .body {
  right: 50px;
}
.r-bandle .crest {
  top: 30px;
}
.r-bandle .hd .t {
  color: #ffe7a0;
  letter-spacing: 0.08em;
  font-size: 16px;
}
.r-bandle .tab {
  border-radius: 9px;
  background: rgba(255, 207, 74, 0.1);
}
.r-bandle .s {
  border-radius: 9px;
}

/* ===== 以绪塔尔：神庙 — 阶梯神庙轮廓、藤蔓角、宝石、石刻格 ===== */
.r-ixtal {
  --a: #41e0a0;
  --a2: #ffb347;
  --ink: #effbf3;
  --shape: polygon(
    0 18px,
    18px 18px,
    18px 9px,
    36px 9px,
    36px 0,
    calc(100% - 36px) 0,
    calc(100% - 36px) 9px,
    calc(100% - 18px) 9px,
    calc(100% - 18px) 18px,
    100% 18px,
    100% 100%,
    0 100%
  );
  --slot: polygon(0 0, 100% 0, 100% 100%, 0 100%);
  --frame: linear-gradient(180deg, #9ab08a, #4a5a3a);
}
.r-ixtal::after {
  background:
    repeating-linear-gradient(90deg, transparent 0 30px, rgba(0, 0, 0, 0.12) 30px 31px),
    linear-gradient(170deg, #285c40, #0a1a12);
}
.r-ixtal .vine {
  left: -6px;
  bottom: -8px;
  width: 70px;
  opacity: 0.7;
  transform: scaleY(-1);
}
.r-ixtal .gems {
  right: 4px;
  top: 22px;
  width: 46px;
  opacity: 0.85;
}
.r-ixtal .steps {
  position: absolute;
  z-index: 3;
  left: 14px;
  right: 14px;
  bottom: 18px;
  height: 4px;
  background: repeating-linear-gradient(
    90deg,
    #41e0a0 0 10px,
    transparent 10px 14px,
    #ffb347 14px 18px,
    transparent 18px 22px
  );
  opacity: 0.45;
}
.r-ixtal .body {
  top: 22px;
  right: 52px;
}
.r-ixtal .crest {
  top: 36px;
}
.r-ixtal .s {
  box-shadow: inset 0 0 0 1px #9ab08a;
  outline: 1px solid rgba(65, 224, 160, 0.25);
  outline-offset: 1px;
}
.r-ixtal .tab {
  border: 1px solid rgba(154, 176, 138, 0.4);
  background: transparent;
}
.r-ixtal .tab.on {
  background: #41e0a0;
}
/* fixes */
.r-ionia .blossom {
  width: 84px;
  right: -24px;
  top: -26px;
  opacity: 0.6;
}
.r-ionia .hd {
  padding-right: 40px;
}
.r-shurima .glyph {
  top: 3px;
  bottom: auto;
  left: 24px;
  right: 24px;
}
.r-ixtal .steps {
  display: none;
}
.r-piltover .body {
  right: 30px;
}
.r-bilgewater .rope {
  display: none;
}
.r-demacia .ft {
  right: 56px;
}
.r-bandle .ft {
  right: 70px;
}

.s.txt {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  background: rgba(0, 0, 0, 0.65);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--a2) 55%, transparent);
}
.th span {
  min-width: 0;
}
.th :deep(b) {
  color: var(--a);
}
.r-demacia .th :deep(b) {
  color: #b0281e;
}
/* 调整位置 */
.card.is-arranging {
  cursor: move;
}
.card.is-arranging::after {
  outline: 1px dashed var(--a2);
  outline-offset: -5px;
}
.arrange {
  position: absolute;
  left: 96px;
  right: 16px;
  bottom: 5px;
  z-index: 8;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  font-size: 11px;
  color: #eee;
  background: rgba(0, 0, 0, 0.85);
  cursor: default;
}
.arrange span {
  flex: 1;
  opacity: 0.8;
}
.arrange button {
  padding: 1px 10px;
  color: #eee;
  font-size: 11px;
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 2px;
  cursor: pointer;
}
.arrange button.ok {
  color: #111;
  background: var(--a);
  border-color: var(--a);
}
.hint-enter-active,
.hint-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}
.hint-enter-from,
.hint-leave-to {
  opacity: 0;
  transform: translateX(10px);
}

/* ===== 1.6.79 符文之地（无归属）：流浪者 — 金框角饰压左上、右侧面具灵旗、金青两半的双面具配色 ===== */
.r-runeterra {
  --a: #e6c27a;
  --a2: #5fe3d0;
  --ink: #eef0ff;
  --shape: polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px);
  --slot: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  --frame: linear-gradient(90deg, #e6c27a, #8a6a34 48%, #2a8f84 52%, #5fe3d0);
}
.r-runeterra::after {
  background:
    radial-gradient(60% 70% at 16% 38%, rgba(230, 194, 122, 0.2), transparent),
    radial-gradient(50% 60% at 92% 70%, rgba(95, 227, 208, 0.14), transparent),
    linear-gradient(165deg, #18184a, #05050f);
}
.r-runeterra .corner {
  left: -4px;
  top: -4px;
  width: 58px;
  opacity: 0.9;
  z-index: 4;
}
.r-runeterra .flag {
  right: 4px;
  top: 6px;
  height: 104px;
  opacity: 0.55;
}
.r-runeterra .dust {
  position: absolute;
  z-index: 2;
  inset: 0;
  background:
    radial-gradient(1px 1px at 34% 22%, #ffe9b8, transparent),
    radial-gradient(1px 1px at 62% 76%, #b8fff3, transparent),
    radial-gradient(1.5px 1.5px at 80% 30%, #ffe9b8, transparent),
    radial-gradient(1px 1px at 48% 52%, #fff6, transparent);
}
.r-runeterra .split {
  position: absolute;
  z-index: 2;
  left: 50%;
  top: 10px;
  bottom: 10px;
  border-left: 1px solid rgba(230, 194, 122, 0.12);
}
.r-runeterra .body {
  right: 40px;
}
.r-runeterra .hd .t {
  color: #f3dca8;
  text-shadow: 0 0 6px rgba(230, 194, 122, 0.45);
}
.r-runeterra .s.nx {
  box-shadow:
    0 0 0 1px #5fe3d0,
    0 0 8px rgba(95, 227, 208, 0.6);
}
.r-runeterra .tab {
  border-bottom: 1px solid rgba(95, 227, 208, 0.35);
}
</style>
