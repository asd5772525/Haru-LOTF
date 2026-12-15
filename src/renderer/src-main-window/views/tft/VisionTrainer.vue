<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6">
        <div class="la-card mb-4 p-4">
          <div class="mb-2 flex items-center gap-2">
            <span class="text-sm font-bold text-[var(--la-gold-1)]">识别训练 · 采集</span>
            <span class="la-meta text-xs" :title="status?.dataDir">第一步：攒截图并标注</span>
            <div class="flex-1" />
            <NSwitch
              size="small"
              :value="status?.collecting ?? false"
              :loading="toggling"
              @update:value="setCollect"
            />
            <span class="text-xs">{{ status?.collecting ? '采集中' : '已关闭' }}</span>
          </div>
          <div class="la-meta text-xs leading-5">
            开启后，云顶客户端开着时每 3 秒截一次云顶窗口，把棋子（按血条找）和自己商店的卡裁下来存到本机，不点击、不读内存、不上传。
            读屏与侦察对手不在 Riot 批准的范围内，有账号风险，你已确认自担。游戏请用窗口或无边框窗口模式。
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span>云顶客户端：{{ status?.tftRunning ? '运行中' : '未运行' }}</span>
            <span :title="seenTitle">云顶窗口：{{ status?.windowName ?? '未找到' }}</span>
            <span>上次截图：{{ lastCapture }}（{{ status?.lastBars ?? 0 }} 个血条）</span>
            <span>待标注：棋子 {{ status?.inboxUnits ?? 0 }} · 商店 {{ status?.inboxShop ?? 0 }}</span>
            <span>已标注：棋子 {{ status?.labeledUnits ?? 0 }} · 商店 {{ status?.labeledShop ?? 0 }}</span>
          </div>
          <div v-if="status?.error" class="mt-1 text-xs text-[var(--la-red-1,#e06c6c)]">
            {{ status.error }}
          </div>
          <div v-if="status?.pinnedWindowName" class="mt-2 flex items-center gap-2 text-xs">
            <span>已指定云顶窗口：{{ status.pinnedWindowName }}</span>
            <NButton size="tiny" quaternary @click="pinWindow(null)">改回自动识别</NButton>
          </div>
          <div v-if="!status?.windowName && status?.seenWindows.length" class="mt-2 text-xs">
            <div class="la-meta mb-1">
              没认出云顶窗口。先把云顶客户端开着，点「保存一张完整截图」刷新列表，再从下面点云顶的窗口：
            </div>
            <div class="flex flex-wrap gap-1">
              <NButton
                v-for="w in status.seenWindows"
                :key="w"
                size="tiny"
                secondary
                @click="pinWindow(w)"
                >{{ w }}</NButton
              >
            </div>
          </div>
          <div class="mt-3 flex gap-2">
            <NButton size="tiny" :loading="capturing" @click="captureNow">保存一张完整截图</NButton>
            <NButton size="tiny" @click="openFolder">打开数据文件夹</NButton>
            <NButton size="tiny" quaternary @click="refresh">刷新</NButton>
          </div>
          <div class="la-meta mt-2 text-xs">
            标注够了以后，把数据文件夹里的 dataset 文件夹压缩成 zip 发给我训练模型。每个英雄最好有 20 张以上。
          </div>
        </div>

        <div class="la-card p-4">
          <div class="mb-3 flex items-center gap-2">
            <div class="la-segmented">
              <button
                class="la-segmented__item"
                :class="{ 'is-active': kind === 'unit' }"
                @click="kind = 'unit'"
              >
                棋子 {{ status?.inboxUnits ?? 0 }}
              </button>
              <button
                class="la-segmented__item"
                :class="{ 'is-active': kind === 'shop' }"
                @click="kind = 'shop'"
              >
                商店 {{ status?.inboxShop ?? 0 }}
              </button>
            </div>
            <span class="la-meta text-xs">已选 {{ selected.length }}（按住 Shift 连选）</span>
            <div class="flex-1" />
            <NButton size="tiny" quaternary :disabled="!items.length" @click="selectAll">全选</NButton>
            <NButton size="tiny" quaternary :disabled="!selected.length" @click="selected = []"
              >取消选择</NButton
            >
            <NButton
              v-if="kind === 'shop' && suggestedCount"
              size="tiny"
              type="primary"
              secondary
              @click="acceptSuggestions"
              >采用自动识别 {{ suggestedCount }}</NButton
            >
          </div>

          <NEmpty v-if="!items.length" description="收件箱是空的，开启采集后去打几局" class="py-8" />
          <div v-else class="grid-items" :class="kind">
            <button
              v-for="(it, idx) in items"
              :key="it.file"
              class="item"
              :class="{ 'is-on': selected.includes(it.file) }"
              @click="onPick(idx, $event)"
            >
              <img :src="it.dataUrl" draggable="false" />
              <span v-if="it.suggestion" class="sugg">{{ nameOf(it.suggestion) }}</span>
            </button>
          </div>

          <div v-if="selected.length" class="picker mt-4">
            <div class="mb-2 flex items-center gap-2">
              <span class="text-sm font-bold text-[var(--la-gold-1)]">这 {{ selected.length }} 张是</span>
              <NInput v-model:value="keyword" size="tiny" placeholder="搜英雄名" clearable class="max-w-[180px]" />
              <div class="flex-1" />
              <NButton size="tiny" @click="assign(VISION_NONE, '不是棋子')">不是棋子 / 看不清</NButton>
              <NButton size="tiny" type="error" quaternary @click="removeSelected">删除</NButton>
            </div>
            <div v-for="cost in costs" :key="cost" class="mb-1.5 flex flex-wrap items-center gap-1.5">
              <span class="la-meta w-10 text-xs">{{ cost }} 费</span>
              <button
                v-for="c in byCost(cost)"
                :key="c.chessId"
                class="pick"
                :title="c.name"
                @click="assign(c.chessId, c.name)"
              >
                <TftChampionAvatar :champion="c" :size="36" />
                <span class="pick-name">{{ c.name }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import {
  TFT_VISION_NAMESPACE,
  VISION_NONE,
  type VisionItem,
  type VisionStatus
} from '@shared/haru/vision'
import { NButton, NEmpty, NInput, NScrollbar, NSwitch, useMessage } from 'naive-ui'
import { computed, onActivated, onDeactivated, onMounted, onUnmounted, ref, watch } from 'vue'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTftData } from './use-tft-data'

const ipc = useInstance(AkariIpcRenderer)
const message = useMessage()
const { chess, load } = useTftData()

const status = ref<VisionStatus | null>(null)
const items = ref<VisionItem[]>([])
const kind = ref<'unit' | 'shop'>('unit')
const selected = ref<string[]>([])
const keyword = ref('')
const toggling = ref(false)
const capturing = ref(false)
let lastIdx = -1

const call = <T,>(fn: string, ...args: any[]) => ipc.call<T>(TFT_VISION_NAMESPACE, fn, ...args)

const roster = computed(() => chess.value.filter((c) => c.cost >= 1 && c.cost <= 7))
const costs = computed(() => [...new Set(roster.value.map((c) => c.cost))].sort((a, b) => a - b))
const byCost = (cost: number) =>
  roster.value.filter(
    (c) => c.cost === cost && (!keyword.value || c.name.includes(keyword.value.trim()))
  )
const nameOf = (id: string) => chess.value.find((c) => c.chessId === id)?.name ?? id

const lastCapture = computed(() => {
  const t = status.value?.lastCaptureAt
  return t ? new Date(t).toLocaleTimeString() : '无'
})
const seenTitle = computed(() =>
  status.value?.seenWindows.length ? `看到的窗口：\n${status.value.seenWindows.join('\n')}` : ''
)
const suggestedCount = computed(() => items.value.filter((i) => i.suggestion).length)

async function refresh() {
  try {
    status.value = await call<VisionStatus>('getStatus')
    items.value = (await call<VisionItem[]>('listInbox', kind.value, 120)) ?? []
    selected.value = selected.value.filter((f) => items.value.some((i) => i.file === f))
  } catch (e: any) {
    message.error(e?.message ?? '读取失败')
  }
}

async function setCollect(on: boolean) {
  toggling.value = true
  try {
    status.value = await call<VisionStatus>('setCollect', on)
  } finally {
    toggling.value = false
  }
}

async function captureNow() {
  capturing.value = true
  try {
    const r = await call<{ ok: boolean; message: string }>('captureNow')
    r.ok ? message.success(r.message) : message.warning(r.message)
    status.value = await call<VisionStatus>('getStatus')
  } catch (e: any) {
    message.error(e?.message ?? '截图失败')
  } finally {
    capturing.value = false
  }
}

const openFolder = () => call('openFolder')

async function pinWindow(name: string | null) {
  status.value = await call<VisionStatus>('setWindowName', name)
  if (name) await captureNow()
}

function onPick(idx: number, ev: MouseEvent) {
  const file = items.value[idx].file
  if (ev.shiftKey && lastIdx >= 0) {
    const [a, b] = idx > lastIdx ? [lastIdx, idx] : [idx, lastIdx]
    const range = items.value.slice(a, b + 1).map((i) => i.file)
    selected.value = [...new Set([...selected.value, ...range])]
  } else {
    selected.value = selected.value.includes(file)
      ? selected.value.filter((f) => f !== file)
      : [...selected.value, file]
  }
  lastIdx = idx
}

const selectAll = () => (selected.value = items.value.map((i) => i.file))

async function assign(chessId: string, name: string) {
  const files = [...selected.value]
  const n = await call<number>('label', kind.value, files, chessId, name)
  message.success(`${n} 张标为「${name}」`, { duration: 1200 })
  selected.value = []
  lastIdx = -1
  await refresh()
}

async function acceptSuggestions() {
  const groups = new Map<string, string[]>()
  for (const it of items.value) {
    if (!it.suggestion) continue
    groups.set(it.suggestion, [...(groups.get(it.suggestion) ?? []), it.file])
  }
  let total = 0
  for (const [id, files] of groups) {
    total += await call<number>('label', 'shop', files, id, nameOf(id))
  }
  message.success(`已采用 ${total} 张`)
  await refresh()
}

async function removeSelected() {
  await call<number>('remove', kind.value, [...selected.value])
  selected.value = []
  await refresh()
}

watch(kind, () => {
  selected.value = []
  lastIdx = -1
  void refresh()
})

let timer: number | null = null
const startTimer = () => {
  if (timer === null) timer = window.setInterval(async () => {
    try {
      status.value = await call<VisionStatus>('getStatus')
    } catch {
      // 忽略
    }
  }, 3000)
}
const stopTimer = () => {
  if (timer !== null) window.clearInterval(timer)
  timer = null
}

onMounted(() => {
  void load()
  void refresh()
  startTimer()
})
onActivated(() => {
  void refresh()
  startTimer()
})
onDeactivated(stopTimer)
onUnmounted(stopTimer)
</script>

<style scoped>
.grid-items {
  display: grid;
  gap: 6px;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
}
.grid-items.shop {
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
}
.item {
  position: relative;
  border: 2px solid transparent;
  border-radius: 6px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.04);
  transition: border-color 0.15s;
}
.item img {
  display: block;
  width: 100%;
  height: auto;
}
.item.is-on {
  border-color: var(--la-gold-1, #c8aa6e);
}
.sugg {
  position: absolute;
  left: 2px;
  top: 2px;
  font-size: 11px;
  padding: 0 4px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.7);
  color: var(--la-gold-1, #c8aa6e);
}
.pick {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  width: 52px;
  border-radius: 6px;
  padding: 2px 0;
}
.pick:hover {
  background: rgba(255, 255, 255, 0.08);
}
.pick-name {
  font-size: 11px;
  line-height: 14px;
  max-width: 50px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
