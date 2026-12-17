<template>
  <NButton
    :size="size"
    type="primary"
    :secondary="!primary"
    class="copy-btn"
    :class="{ 'is-done': done }"
    :disabled="disabled"
    :loading="busy"
    v-tip="{ title: label, body: tip || hint }"
    @click.stop="run"
  >
    <Transition name="la-fade" mode="out-in">
      <span :key="done ? 'd' : 'n'">{{ done ? doneLabel : label }}</span>
    </Transition>
  </NButton>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { NButton } from 'naive-ui'
import { onBeforeUnmount, ref } from 'vue'

/**
 * 复制按钮：成功后按钮本身显示「已复制 ✓」1 秒，不弹全局通知（失败仍然弹提示）。
 * action 返回 false / null 视为失败；返回字符串时作为补充说明显示在按钮提示里。
 */
const props = withDefaults(
  defineProps<{
    action: () => Promise<unknown> | unknown
    label?: string
    doneLabel?: string
    disabled?: boolean
    /** 悬浮说明：这个按钮做什么 */
    hint?: string
    /** 实心金主按钮（1.6.36：每屏最多一个，比如详情栏里的复制）；默认描边次按钮 */
    primary?: boolean
    size?: 'tiny' | 'small'
  }>(),
  {
    label: '复制阵容码',
    doneLabel: '已复制 ✓',
    hint: '复制后到云顶客户端「阵容规划器」→ 导入（Ctrl+V），商店会高亮该拿的牌',
    size: 'tiny'
  }
)

const done = ref(false)
const busy = ref(false)
const tip = ref('')
let timer: ReturnType<typeof setTimeout> | null = null

const run = async () => {
  if (busy.value) return
  busy.value = true
  try {
    const r = await props.action()
    if (r === false || r === null || r === undefined) return
    tip.value = typeof r === 'string' ? r : ''
    done.value = true
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => (done.value = false), 1000)
  } finally {
    busy.value = false
  }
}

onBeforeUnmount(() => timer && clearTimeout(timer))
</script>

<style scoped>
/* 主按钮（primary）：金色渐变 + 深色粗体字；默认描边 */
.copy-btn {
  font-weight: 600;
}
.copy-btn.is-done {
  filter: saturate(0.85) brightness(1.08);
}
</style>
