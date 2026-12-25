<template>
  <Transition name="la-fade">
    <div v-if="show" class="vpg">
      <div class="vpg-drag" aria-hidden="true"></div>
      <div class="vpg-card la-card" :class="{ shake }" @mousedown="grabFocus">
        <div class="vpg-title">双数版本认证 · {{ version }}</div>
        <div class="vpg-body">请输入下面这句话，<b>{{ left }}</b> 秒后不输入就自动关闭。</div>
        <div class="vpg-phrase" title="打不进字时双击这里" @dblclick="input = PHRASE">{{ PHRASE }}</div>
        <NInput
          ref="inputRef"
          :input-props="{ autocomplete: 'off', spellcheck: false }"
          v-model:value="input"
          :placeholder="PHRASE"
          size="large"
          :status="input && !ok ? 'warning' : undefined"
          @keyup.enter="submit"
        />
        <div class="vpg-actions">
          <NButton quaternary @click="quit">不承认，退出</NButton>
          <NButton type="primary" :disabled="!ok" @click="submit">确认</NButton>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import {
  VERSION_PRAISE_PHRASE as PHRASE,
  VERSION_PRAISE_STORAGE_KEY,
  VERSION_PRAISE_TIMEOUT_S,
  needsVersionPraise,
  versionPraiseMatches
} from '@shared/haru/version-praise-gate'
import { NButton, NInput, useMessage } from 'naive-ui'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

import { consentDone } from './first-run-gate'

const app = useInstance(AppCommonRenderer)
const as = useAppCommonStore()
const message = useMessage()

const readPassed = () => {
  try {
    return localStorage.getItem(VERSION_PRAISE_STORAGE_KEY)
  } catch {
    return null
  }
}
const markPassed = (v: string) => {
  try {
    localStorage.setItem(VERSION_PRAISE_STORAGE_KEY, v)
  } catch {
    // ignore
  }
}

const version = computed(() => as.version)
const passed = ref(readPassed())
const input = ref('')
const ok = computed(() => versionPraiseMatches(input.value))
const left = ref(VERSION_PRAISE_TIMEOUT_S)
const shake = ref(false)

// 首次门还没过：首次门里已经夸过了，这个版本直接算通过
watch(
  [version, consentDone],
  ([v, done]) => {
    if (!v || v === '0.0.0') return
    if (!done && needsVersionPraise(v, passed.value)) {
      markPassed(v)
      passed.value = v
    }
  },
  { immediate: true }
)

const show = computed(
  () => consentDone.value && !!version.value && version.value !== '0.0.0' && needsVersionPraise(version.value, passed.value)
)

const quit = () => app.exit()

// 1.6.59：启动时系统键盘焦点可能在别的置顶小窗上——点到卡片 / 弹出时先把焦点拉回主窗口再聚焦输入框
const wm = useInstance(WindowManagerRenderer)
const grabFocus = () => {
  void wm.mainWindow
    .focusKeyboard()
    .catch(() => {})
    .finally(() => setTimeout(() => inputRef.value?.focus(), 30))
}

let timer: ReturnType<typeof setInterval> | null = null
const inputRef = ref<InstanceType<typeof NInput> | null>(null)
watch(
  show,
  async (s) => {
    if (timer) clearInterval(timer)
    timer = null
    if (!s) return
    left.value = VERSION_PRAISE_TIMEOUT_S
    timer = setInterval(() => {
      left.value -= 1
      if (left.value <= 0) {
        if (timer) clearInterval(timer)
        quit()
      }
    }, 1000)
    await nextTick()
    setTimeout(grabFocus, 260)
  },
  { immediate: true }
)
onBeforeUnmount(() => timer && clearInterval(timer))

const submit = () => {
  if (!ok.value) {
    shake.value = true
    setTimeout(() => (shake.value = false), 400)
    return
  }
  markPassed(version.value)
  passed.value = version.value
  input.value = ''
  message.success('Haru 收到了')
}
</script>

<style scoped>
.vpg {
  position: fixed;
  inset: 0;
  z-index: 3001;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(800px 500px at 50% 0%, rgba(212, 175, 55, 0.12), transparent 70%),
    rgba(6, 6, 8, 0.96);
}
.vpg-drag {
  position: absolute;
  top: 0;
  left: 0;
  right: 140px;
  height: 32px;
  -webkit-app-region: drag;
}
.vpg-card {
  width: 440px;
  max-width: 90vw;
  padding: 24px 24px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.vpg-card.shake {
  animation: vpg-shake 0.35s;
}
@keyframes vpg-shake {
  20%,
  60% {
    transform: translateX(-6px);
  }
  40%,
  80% {
    transform: translateX(6px);
  }
}
.vpg-title {
  font-size: 18px;
  font-weight: 700;
  color: #e9cf7f;
}
.vpg-body {
  font-size: 13px;
  opacity: 0.85;
}
.vpg-body b {
  color: #ffb93b;
  font-variant-numeric: tabular-nums;
}
.vpg-phrase {
  text-align: center;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #f7e3a3;
  user-select: none;
}
.vpg-actions {
  display: flex;
  justify-content: space-between;
}
</style>
