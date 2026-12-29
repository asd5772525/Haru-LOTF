<template>
  <!-- 1.6.81 B12-certify：双线金框 + 顶部菱形 + 倒计时胶囊（时长取代码里的 VERSION_PRAISE_TIMEOUT_S）；没有关闭 ×，只能输入或退出 -->
  <Transition name="la-fade">
    <div v-if="show" class="vpg">
      <div class="vpg-drag" aria-hidden="true"></div>
      <div class="vpg-card" :class="{ shake }" @mousedown="grabFocus">
        <i class="vpg-gem" aria-hidden="true" />
        <div class="vpg-title"><i />双数版本认证 · {{ version }}<i /></div>
        <div class="vpg-body">本版本为双数版本，请输入下方文字完成认证。</div>
        <div class="vpg-timer" :class="{ 'is-low': left <= 10 }">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 2h8M4 14h8M5 2c0 3 6 4 6 6s-6 3-6 6M11 2c0 3-6 4-6 6s6 3 6 6" />
          </svg>
          剩余 <b>{{ left }}</b> 秒
        </div>
        <div class="vpg-phrase" title="打不进字时双击这里" @dblclick="input = PHRASE">
          {{ PHRASE }}
        </div>
        <NInput
          ref="inputRef"
          class="vpg-input"
          :input-props="{ autocomplete: 'off', spellcheck: false }"
          v-model:value="input"
          placeholder="请输入上面的文字…"
          size="large"
          :status="input && !ok ? 'warning' : undefined"
          @keyup.enter="submit"
        />
        <div class="vpg-actions">
          <NButton secondary class="vpg-btn" @click="quit">不承认，退出</NButton>
          <NButton type="primary" class="vpg-btn" :disabled="!ok" @click="submit">确认</NButton>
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
  type VersionPraisePass,
  localDay,
  needsVersionPraise,
  parseVersionPraisePass,
  serializeVersionPraisePass,
  versionPraiseMatches
} from '@shared/haru/version-praise-gate'
import { NButton, NInput, useMessage } from 'naive-ui'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

import { consentDone } from './first-run-gate'

const app = useInstance(AppCommonRenderer)
const as = useAppCommonStore()
const message = useMessage()

// 1.6.80：记下版本和日期（本地），一天最多问一次
const readPassed = (): VersionPraisePass => {
  try {
    return parseVersionPraisePass(localStorage.getItem(VERSION_PRAISE_STORAGE_KEY))
  } catch {
    return { version: null, day: null }
  }
}
const markPassed = (v: string): VersionPraisePass => {
  const p = { version: v, day: localDay() }
  try {
    localStorage.setItem(VERSION_PRAISE_STORAGE_KEY, serializeVersionPraisePass(p))
  } catch {
    // ignore
  }
  return p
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
    if (!done && needsVersionPraise(v, passed.value)) passed.value = markPassed(v)
  },
  { immediate: true }
)

const show = computed(
  () =>
    consentDone.value &&
    !!version.value &&
    version.value !== '0.0.0' &&
    needsVersionPraise(version.value, passed.value)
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
  passed.value = markPassed(version.value)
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
    radial-gradient(700px 420px at 50% 40%, rgba(200, 170, 110, 0.1), transparent 70%),
    radial-gradient(900px 600px at 50% 100%, rgba(40, 70, 140, 0.18), transparent 70%),
    #05080f;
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
  position: relative;
  width: 480px;
  max-width: 90vw;
  padding: 30px 32px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  border: 1px solid rgba(214, 180, 112, 0.75);
  border-radius: 4px;
  background:
    var(--hx-dots),
    radial-gradient(80% 40% at 50% 0%, rgba(200, 170, 110, 0.1), transparent 70%),
    linear-gradient(180deg, #101828, #0a0f1b);
  box-shadow:
    0 0 0 4px #070b14,
    0 0 0 5px rgba(200, 170, 110, 0.32),
    0 20px 60px rgba(0, 0, 0, 0.7);
}
.vpg-card::before {
  content: '';
  position: absolute;
  inset: 6px;
  border: 1px solid rgba(200, 170, 110, 0.18);
  pointer-events: none;
}
.vpg-gem {
  position: absolute;
  top: -8px;
  left: 50%;
  width: 14px;
  height: 14px;
  transform: translateX(-50%) rotate(45deg);
  border: 1px solid #e8c77e;
  background: radial-gradient(circle, #0ac8b9 0 28%, #0a0f1b 34%);
  box-shadow: 0 0 0 3px #070b14;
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
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 18px;
  font-weight: 700;
  color: #f3e3b8;
  white-space: nowrap;
}
.vpg-title i {
  width: 48px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(200, 170, 110, 0.8));
}
.vpg-title i:last-child {
  transform: scaleX(-1);
}
.vpg-body {
  font-size: 13px;
  color: #c9bfa6;
  white-space: nowrap;
}
.vpg-timer {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 16px;
  border: 1px solid rgba(200, 170, 110, 0.55);
  border-radius: 15px;
  font-size: 13px;
  color: #d8ccb0;
  background: rgba(0, 0, 0, 0.25);
  white-space: nowrap;
}
.vpg-timer svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: #e8c77e;
  stroke-width: 1.3;
}
.vpg-timer b {
  min-width: 2ch;
  text-align: center;
  font-size: 15px;
  color: #f0b44a;
  font-variant-numeric: tabular-nums;
}
.vpg-timer.is-low b {
  color: #f06266;
}
.vpg-phrase {
  position: relative;
  padding: 2px 0 8px;
  text-align: center;
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #f7e3a3;
  text-shadow: 0 0 14px rgba(232, 199, 126, 0.35);
  user-select: none;
  white-space: nowrap;
}
.vpg-phrase::after {
  content: '';
  position: absolute;
  left: 10%;
  right: 10%;
  bottom: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(200, 170, 110, 0.6), transparent);
}
.vpg-input {
  width: 100%;
}
.vpg-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  width: 100%;
  margin-top: 4px;
}
.vpg-btn {
  height: 38px;
}
</style>
