<template>
  <CopyButton
    :label="isOverlay(name) ? (short ? '小窗 ✓' : '小窗阵容 ✓') : short ? '设为小窗' : '设为小窗阵容'"
    :done-label="short ? '小窗 ✓' : '已设为小窗 ✓'"
    :size="size"
    hint="在置顶小窗里显示这个阵容（Alt+Shift+T 开关），同时复制阵容码，可到「阵容规划器」粘贴"
    :action="run"
  />
</template>

<script setup lang="ts">
import { buildTeamCodeFromIds } from '@shared/tft/team-code'
import type { TftLineup } from '@shared/tft/tencent-data'
import { useNotification } from 'naive-ui'
import { computed } from 'vue'

import CopyButton from './CopyButton.vue'
import { useOverlay } from './use-overlay'
import { useTeamCode } from './use-team-code'

/**
 * 「设为小窗阵容」：写入小窗并打开（Alt+Shift+T 开关），同时自动复制阵容码，
 * 提示去云顶客户端的阵容规划器里粘贴导入（开启拿牌提醒）。只显示，不读游戏。
 */
const props = defineProps<{
  lineup?: TftLineup
  heroIds?: string[]
  title?: string
  images?: string[]
  /** 已有的阵容码（我的阵容）；没有就按英雄现场生成 */
  code?: string
  /** 短文字（阵容行里用） */
  short?: boolean
  size?: 'tiny' | 'small'
}>()

const { setOverlay, setOverlayFromHeroes, isOverlay, wm } = useOverlay()
const { ensureTeamPlanner } = useTeamCode()
const notification = useNotification()
const name = computed(() => props.lineup?.name ?? props.title ?? '')

/** 拿到阵容码：优先用已有的，否则用客户端阵容规划器英雄表生成 */
const resolveCode = async (): Promise<string | null> => {
  if (props.code) return props.code
  const ids = props.lineup ? props.lineup.heroes.map((h) => h.heroId) : (props.heroIds ?? [])
  if (!ids.length) return null
  const data = await ensureTeamPlanner()
  if (!data) return null
  try {
    const r = buildTeamCodeFromIds(ids, data)
    return r.matched.length ? r.code : null
  } catch {
    return null
  }
}

const run = async () => {
  const code = await resolveCode()
  let copied = false
  if (code) {
    try {
      await navigator.clipboard.writeText(code)
      copied = true
    } catch {
      copied = false
    }
  }
  const extra = code ? { code, ...(copied ? { copiedAt: Date.now() } : {}) } : {}
  if (props.lineup) await setOverlay(props.lineup, extra)
  else await setOverlayFromHeroes(props.title ?? '我的阵容', props.heroIds ?? [], props.images ?? [], extra)
  void wm.tftOverlayWindow.open()

  if (copied) {
    notification.success({
      title: '阵容码已复制',
      content: '打开云顶客户端的「阵容规划器」，点导入（或 Ctrl+V）粘贴，就能开启拿牌提醒。',
      duration: 8000
    })
  } else {
    notification.info({
      title: '已设为小窗阵容',
      content: '没能生成阵容码（需要先连上游戏客户端）。小窗已打开，连上后再点一次即可复制。',
      duration: 6000
    })
  }
  return true
}
</script>
