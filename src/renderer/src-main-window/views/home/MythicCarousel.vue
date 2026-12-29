<template>
  <!-- 1.6.82 臻彩轮播：8 秒一张、0.8 秒渐变，悬停暂停；只预载下一张；都读不到时用兜底原画 -->
  <div class="mc" @mouseenter="hover = true" @mouseleave="hover = false">
    <div class="mc__layer is-fallback" :style="{ backgroundImage: `url(${fallbackUrl})` }" />
    <div
      v-for="(l, i) in layers"
      :key="i"
      class="mc__layer"
      :class="{ 'is-on': active === i && l.src }"
      :style="l.src ? { backgroundImage: `url(${l.src})` } : undefined"
    />
    <div class="mc__fade" aria-hidden="true" />
    <div class="mc__bar">
      <span class="mc__name" :title="name">{{ name }}</span>
      <span class="mc__dots" aria-hidden="true">
        <i v-for="n in 4" :key="n" :class="{ 'is-on': (pos % 4) + 1 === n }" />
      </span>
      <button
        type="button"
        class="mc__next"
        :disabled="pool.length < 2 || busy"
        title="下一张"
        aria-label="下一张臻彩原画"
        @click="next(true)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import {
  MYTHIC_FADE_MS,
  MYTHIC_ROTATE_MS,
  MYTHIC_SPLASH_NAMESPACE,
  type MythicSkin,
  filterMythicSkins,
  mythicLabel,
  mythicOrder,
  mythicSplashSrc
} from '@shared/haru/mythic-splash'
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'

import fallbackUrl from '@main-window/assets/home/banner-fallback.webp'

const ipc = useInstance(AkariIpcRenderer)
const lc = useInstance(LeagueClientRenderer)
const lcs = useLeagueClientStore()

const pool = shallowRef<MythicSkin[]>([])
const pos = ref(0)
const shown = shallowRef<MythicSkin | null>(null)
const layers = ref<{ src: string }[]>([{ src: '' }, { src: '' }])
const active = ref(0)
const hover = ref(false)
const busy = ref(false)
const name = computed(() => (shown.value ? mythicLabel(shown.value) : '臻彩原画'))

const preload = (src: string) =>
  new Promise<boolean>((resolve) => {
    const img = new Image()
    img.onload = () => resolve(true)
    img.onerror = () => resolve(false)
    img.src = src
  })

/** 换下一张：预载成功才切换；读不到的跳过（最多试 4 张），全失败保持当前 / 兜底图 */
const next = async (manual = false) => {
  const list = pool.value
  if (!list.length || busy.value) return
  busy.value = true
  try {
    const start = shown.value ? pos.value + 1 : pos.value
    for (let k = 0; k < Math.min(4, list.length); k++) {
      const i = (start + k) % list.length
      const src = mythicSplashSrc(list[i].id)
      if (await preload(src)) {
        const slot = shown.value ? 1 - active.value : active.value
        layers.value[slot] = { src }
        active.value = slot
        shown.value = list[i]
        pos.value = i
        if (manual) {
          rotate.pause()
          rotate.resume()
        }
        // 预载下一张（只一张）
        const n = list[(i + 1) % list.length]
        if (n && n.id !== list[i].id) setTimeout(() => void preload(mythicSplashSrc(n.id)), MYTHIC_FADE_MS)
        return
      }
    }
  } finally {
    busy.value = false
  }
}

const visibility = useDocumentVisibility()
const rotate = useIntervalFn(
  () => {
    if (!hover.value && visibility.value === 'visible') void next()
  },
  MYTHIC_ROTATE_MS,
  { immediate: false }
)

const loadPool = async () => {
  try {
    const list = await ipc.call<MythicSkin[]>(MYTHIC_SPLASH_NAMESPACE, 'getPool')
    if (list?.length) {
      const day = Math.floor(Date.now() / 86400000)
      pool.value = mythicOrder(list, day)
      if (!shown.value) {
        await next()
        rotate.resume()
      }
    }
  } catch {
    // 用兜底原画
  }
}

// 连着客户端：用 LCU 的皮肤表刷新皮肤池（主进程存盘，离线时用）
watch(
  () => lcs.isConnected,
  async (c) => {
    if (!c) return
    try {
      const { data } = await lc.api.gameData.getSkins()
      const list = filterMythicSkins(data)
      if (list.length) await ipc.call(MYTHIC_SPLASH_NAMESPACE, 'setLcuPool', list)
    } catch {
      // 忽略
    }
  },
  { immediate: true }
)

onMounted(() => void loadPool())
</script>

<style scoped>
.mc {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.mc__layer {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: 50% 12%;
  background-repeat: no-repeat;
  opacity: 0;
  transition: opacity 0.8s ease;
  will-change: opacity;
}
.mc__layer.is-fallback {
  opacity: 1;
  background-position: 70% 30%;
  transition: none;
}
.mc__layer.is-on {
  opacity: 1;
}
/* 左侧压暗接操作区，底部压暗放文字 */
.mc__fade {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(90deg, #010a13 0%, rgba(1, 10, 19, 0.85) 8%, rgba(1, 10, 19, 0) 34%),
    linear-gradient(0deg, rgba(1, 10, 19, 0.8), rgba(1, 10, 19, 0) 32%);
}
.mc__bar {
  position: absolute;
  right: 30px;
  bottom: 24px;
  left: 38%;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  z-index: 2;
}
.mc__name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-family: 'Noto Serif CJK SC', 'Source Han Serif SC', 'SimSun', serif;
  font-size: 14px;
  color: #f0e6d2;
  text-shadow: 0 1px 4px #000;
}
.mc__dots {
  display: flex;
  gap: 6px;
  flex: none;
}
.mc__dots i {
  width: 18px;
  height: 3px;
  background: rgba(240, 230, 210, 0.3);
  transition: background 0.3s;
}
.mc__dots i.is-on {
  background: #c8aa6e;
}
.mc__next {
  flex: none;
  width: 30px;
  height: 30px;
  border: 0;
  padding: 0;
  cursor: pointer;
  background: url('@main-window/assets/home/btn-icon-normal.webp') center / 100% 100% no-repeat;
}
.mc__next:hover:not(:disabled) {
  background-image: url('@main-window/assets/home/btn-icon-hover.webp');
}
.mc__next:disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
