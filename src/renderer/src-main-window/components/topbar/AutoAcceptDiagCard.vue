<template>
  <div class="diag" role="dialog" @click.stop>
    <div class="diag__arrow" :style="{ left: `${arrowLeft}px` }" />
    <div class="diag__ttl">
      <i class="dot" :class="on ? (blocked ? 'warn' : 'ok') : 'off'" />
      <span class="diag__ttl-text">自动接受 · {{ on ? '已开启' : '已关闭' }}</span>
      <button class="diag__btn" @click="$emit('toggle')">{{ on ? '关闭' : '开启' }}</button>
    </div>
    <div class="diag__sub">
      {{
        on
          ? `匹配到对局后${delay > 0 ? ` ${delay} 秒` : '立即'}替你点「接受」，大乱斗和云顶都生效`
          : '开启后匹配到对局会自动点「接受」，大乱斗和云顶都生效'
      }}
    </div>

    <div class="diag__steps">
      <template v-for="(s, i) in steps" :key="s.name">
        <span v-if="i" class="diag__line" :class="{ 'is-done': steps[i - 1].done }" />
        <span class="diag__step" :class="{ 'is-done': s.done, 'is-now': s.now }">
          <i>{{ s.done ? '✓' : i + 1 }}</i>{{ s.name }}
        </span>
      </template>
    </div>

    <div class="row">
      <span class="k">英雄联盟</span>
      <span class="v"><i class="dot" :class="lcu.light" />{{ lcu.light === 'ok' ? '已连接' : lcu.text }}</span>
      <span class="r">{{ lcu.light === 'ok' ? `当前：${lcu.text}` : '接受云顶对局要借它的会话' }}</span>
    </div>
    <div class="row">
      <span class="k">云顶客户端</span>
      <span class="v"><i class="dot" :class="tft.light" />{{ tft.text }}</span>
      <span class="r">{{ tftDetail }}</span>
    </div>
    <div v-if="status?.clientActive" class="row">
      <span class="k">接受会话</span>
      <span class="v"><i class="dot" :class="sessionLight" />{{ sessionText }}</span>
      <span class="r">{{ status?.sessionAt ? `${agoText(status.sessionAt, now)}刷新` : '' }}</span>
    </div>
    <div class="row">
      <span class="k">上次确认</span>
      <span class="v">{{
        status?.lastAcceptAt ? `${hms(status.lastAcceptAt)} · ${lastOk ? '已接受' : '没接上'}` : '还没有'
      }}</span>
      <span class="r">{{ costText }}</span>
    </div>
    <div class="row">
      <span class="k">延迟</span>
      <span class="v">{{ delay }} 秒</span>
      <button class="diag__btn" @click="$emit('settings')">设置</button>
    </div>

    <div v-if="failure" class="diag__fail">
      <div class="diag__ttl"><i class="dot bad" /><span class="diag__ttl-text">上次没接上</span></div>
      <div class="row row--plain">
        <span class="k">原因</span><span class="v v--wrap">{{ failure.reason }}</span>
      </div>
      <div class="row">
        <span class="k">怎么办</span><span class="v v--wrap">{{ failure.fix }}</span>
      </div>
    </div>
    <div v-else-if="blockedHint" class="diag__fail">
      <div class="diag__ttl"><i class="dot warn" /><span class="diag__ttl-text">现在接不了云顶对局</span></div>
      <div class="row row--plain">
        <span class="k">原因</span><span class="v v--wrap">英雄联盟客户端没开</span>
      </div>
      <div class="row">
        <span class="k">怎么办</span
        ><span class="v v--wrap">云顶要同时开着英雄联盟客户端，开着后会自动备好会话</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TftClientStatus } from '@shared/haru/tft-client'
import { useNow } from '@vueuse/core'
import { computed } from 'vue'

import { type Light, agoText, explainAcceptFailure, hms, lcuLight, tftLight } from './hint-status'

const props = defineProps<{
  status: TftClientStatus | null
  on: boolean
  delay: number
  lcuConnected: boolean
  lcuConnecting: boolean
  lcuPhase: string | null | undefined
  arrowLeft: number
}>()
defineEmits<{ toggle: []; settings: [] }>()

const nowRef = useNow({ interval: 1000 })
const now = computed(() => nowRef.value.getTime())

const lcu = computed(() => lcuLight(props.lcuConnected, props.lcuConnecting, props.lcuPhase))
const tft = computed(() => tftLight(props.status))
const tftMode = computed(() => !!props.status?.clientActive)

const tftDetail = computed(() => {
  const st = props.status
  if (!st) return ''
  const parts: string[] = []
  if (st.processRunning) parts.push('TFT.exe')
  if (st.logWriteAt) parts.push(`日志 ${agoText(st.logWriteAt, now.value)}`)
  if (!parts.length) return st.logFile ? '打开云顶后自动识别' : '还没找到云顶日志'
  return parts.join(' · ')
})

const sessionLight = computed<Light>(() =>
  props.status?.sessionReady ? 'ok' : props.status?.lcuConnected ? 'warn' : 'bad'
)
const sessionText = computed(() =>
  props.status?.sessionReady ? '已备好' : props.status?.lcuConnected ? '准备中' : '备不好'
)

const blocked = computed(
  () => tftMode.value && !props.status?.sessionReady && !props.status?.lcuConnected
)
const blockedHint = computed(() => props.on && blocked.value)

const steps = computed(() => {
  const s1 = props.lcuConnected || tftMode.value
  const s2 = tftMode.value ? !!props.status?.sessionReady : props.lcuConnected
  const waiting = s1 && s2
  return [
    { name: '认出客户端', done: s1, now: !s1 },
    { name: '会话已备好', done: s2 && s1, now: s1 && !s2 },
    { name: '等确认框', done: false, now: waiting }
  ]
})

const lastOk = computed(() => !!props.status?.lastAcceptResult?.startsWith('ok'))
const failure = computed(() =>
  props.status?.lastAcceptAt && !lastOk.value ? explainAcceptFailure(props.status.lastAcceptResult) : null
)
const costText = computed(() => {
  const st = props.status
  if (!st?.lastAcceptAt || !st.lastReadyCheckAt) return ''
  const d = (st.lastAcceptAt - st.lastReadyCheckAt) / 1000
  return d >= 0 && d < 60 ? `用时 ${d.toFixed(1)} 秒` : ''
})
</script>

<style scoped>
.diag {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 200;
  width: 420px;
  max-width: calc(100vw - 24px);
  padding: 14px 16px 10px;
  border-radius: 10px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.01)),
    rgba(18, 17, 15, 0.98);
  border: 1px solid rgba(200, 170, 110, 0.35);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.6);
  color: #ece6d6;
  cursor: default;
  -webkit-app-region: no-drag;
  text-align: left;
}
.diag__arrow {
  position: absolute;
  top: -7px;
  width: 12px;
  height: 12px;
  transform: rotate(45deg);
  background: #1a1915;
  border-left: 1px solid rgba(200, 170, 110, 0.35);
  border-top: 1px solid rgba(200, 170, 110, 0.35);
}
.diag__ttl {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #f3ead0;
  white-space: nowrap;
}
.diag__ttl-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.diag__sub {
  margin: 4px 0 12px;
  font-size: 12px;
  color: #8c8778;
}
.diag__btn {
  flex-shrink: 0;
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 12px;
  border: 1px solid rgba(200, 170, 110, 0.4);
  color: #f4dc8c;
  background: rgba(200, 170, 110, 0.1);
  cursor: pointer;
}
.diag__btn:hover {
  background: rgba(200, 170, 110, 0.2);
}
.diag__steps {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}
.diag__step {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  white-space: nowrap;
  color: #8c8778;
}
.diag__step i {
  font-style: normal;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 800;
  border: 1px solid rgba(255, 255, 255, 0.25);
}
.diag__step.is-done {
  color: #ece6d6;
}
.diag__step.is-done i {
  border: 0;
  background: #4fd1a5;
  color: #08261c;
}
.diag__step.is-now {
  color: #e8b64a;
}
.diag__step.is-now i {
  border-color: #e8b64a;
}
.diag__line {
  flex: 1;
  min-width: 12px;
  height: 1px;
  background: rgba(255, 255, 255, 0.15);
}
.diag__line.is-done {
  background: linear-gradient(90deg, #4fd1a5, rgba(255, 255, 255, 0.15));
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 0;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 13px;
  min-height: 34px;
}
.row--plain {
  border-top: 0;
}
.k {
  width: 80px;
  flex-shrink: 0;
  color: rgba(236, 230, 214, 0.65);
}
.v {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.v--wrap {
  white-space: normal;
  line-height: 1.5;
}
.r {
  flex-shrink: 0;
  max-width: 170px;
  font-size: 12px;
  color: #8c8778;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 6px;
  flex-shrink: 0;
}
.dot.ok {
  background: #4fd1a5;
  box-shadow: 0 0 6px #4fd1a5;
}
.dot.warn {
  background: #e8b64a;
  box-shadow: 0 0 6px #e8b64a;
}
.dot.off {
  background: #666;
}
.dot.bad {
  background: #e85a5a;
  box-shadow: 0 0 6px #e85a5a;
}
.diag__fail {
  margin-top: 10px;
  padding: 12px 14px 4px;
  border-radius: 10px;
  border: 1px solid rgba(232, 90, 90, 0.35);
  background: rgba(232, 90, 90, 0.06);
}
.diag__fail .row:last-child {
  padding-bottom: 6px;
}
</style>
