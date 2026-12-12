<template>
  <NButton
    size="tiny"
    :type="done ? 'success' : 'primary'"
    secondary
    :disabled="disabled"
    :loading="busy"
    :title="tip"
    @click.stop="run"
  >
    <Transition name="la-fade" mode="out-in">
      <span :key="done ? 'd' : 'n'">{{ done ? doneLabel : label }}</span>
    </Transition>
  </NButton>
</template>

<script setup lang="ts">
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
  }>(),
  { label: '复制阵容码', doneLabel: '已复制 ✓' }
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
