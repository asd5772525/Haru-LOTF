<template>
  <!-- 1.6.63：播报流。Haru 做过的事、说过的话（语音字幕）都在这里 -->
  <NPopover
    trigger="click"
    placement="bottom-end"
    :show-arrow="false"
    raw
    :duration="150"
    @update:show="(v: boolean) => v && markSeen()"
  >
    <template #trigger>
      <button
        class="hlog-btn"
        :class="{ 'has-unread': unread > 0 }"
        v-tip="{ title: '播报', body: 'Haru 做过的事和说过的话' }"
        aria-label="播报"
      >
        <span class="hlog-wave" aria-hidden="true"><i /><i /><i /><i /></span>
        <b v-if="unread > 0" class="hlog-badge">{{ unread > 99 ? '99+' : unread }}</b>
      </button>
    </template>
    <div class="hlog">
      <div class="hlog__head">
        <span>// HARU 播报</span>
        <button v-if="entries.length" class="hlog__clear" @click="clear">清空</button>
      </div>
      <div v-if="!entries.length" class="hlog__empty">
        还没有播报。连上客户端、排队、更新时会记在这里。
      </div>
      <div v-else class="hlog__list">
        <p v-for="(e, i) in reversed" :key="e.t + ':' + i" class="hlog__row">
          <time>{{ formatLogTime(e.t) }}</time>
          <span class="hlog__tag" :class="`is-${e.tone}`">{{ TAG_LABEL[e.tag] }}</span>
          <span class="hlog__text">{{ e.text }}</span>
        </p>
      </div>
    </div>
  </NPopover>
</template>

<script setup lang="ts">
import { type HaruLogTag, formatLogTime } from '@shared/haru/haru-log'
import { NPopover } from 'naive-ui'
import { computed } from 'vue'

import { useHaruLog } from '@main-window/composables/haru-log'

const { entries, unread, markSeen, clear } = useHaruLog()
const reversed = computed(() => [...entries.value].reverse())

const TAG_LABEL: Record<HaruLogTag, string> = {
  CONNECT: '连接',
  QUEUE: '排队',
  MATCH: '对局',
  GAME: '游戏',
  AUTO: '自动',
  UPDATE: '更新',
  VOICE: '语音',
  INFO: '信息',
  STATUS: '状态',
  LOBBY: '房间'
}
</script>

<style scoped>
.hlog-btn {
  position: relative;
  display: grid;
  place-items: center;
  width: 30px;
  height: 28px;
  border: 1px solid var(--la-line);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--la-dim);
  cursor: pointer;
}
.hlog-btn:hover,
.hlog-btn.has-unread {
  color: var(--la-teal);
  border-color: rgba(63, 208, 194, 0.45);
}
.hlog-wave {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 12px;
}
.hlog-wave i {
  width: 2px;
  border-radius: 1px;
  background: currentColor;
}
.hlog-wave i:nth-child(1) {
  height: 5px;
}
.hlog-wave i:nth-child(2) {
  height: 11px;
}
.hlog-wave i:nth-child(3) {
  height: 7px;
}
.hlog-wave i:nth-child(4) {
  height: 9px;
}
.has-unread .hlog-wave i {
  animation: hlog-pulse 1.2s ease-in-out infinite;
}
.has-unread .hlog-wave i:nth-child(2) {
  animation-delay: 0.15s;
}
.has-unread .hlog-wave i:nth-child(3) {
  animation-delay: 0.3s;
}
.has-unread .hlog-wave i:nth-child(4) {
  animation-delay: 0.45s;
}
@keyframes hlog-pulse {
  50% {
    transform: scaleY(0.4);
  }
}
.hlog-badge {
  position: absolute;
  top: -5px;
  right: -6px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--la-teal);
  color: #031012;
  font-size: 10px;
  line-height: 16px;
}
.hlog {
  width: 380px;
  padding: 12px 12px 8px;
  border: 1px solid rgba(92, 200, 255, 0.3);
  background: linear-gradient(180deg, rgba(10, 30, 48, 0.97), rgba(4, 12, 20, 0.97));
  clip-path: polygon(
    12px 0,
    100% 0,
    100% calc(100% - 12px),
    calc(100% - 12px) 100%,
    0 100%,
    0 12px
  );
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5);
  font-family: Consolas, 'Cascadia Mono', 'Microsoft YaHei', monospace;
}
.hlog__head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 11px;
  letter-spacing: 2px;
  color: #5cc8ff;
}
.hlog__clear {
  border: 0;
  background: none;
  color: var(--la-dim);
  font-size: 11px;
  letter-spacing: 0;
  cursor: pointer;
}
.hlog__clear:hover {
  color: #e8edf5;
}
.hlog__empty {
  padding: 16px 0;
  font-size: 12px;
  color: var(--la-dim);
}
.hlog__list {
  max-height: 360px;
  overflow-y: auto;
}
.hlog__row {
  display: flex;
  gap: 8px;
  padding: 3px 0;
  font-size: 12px;
  line-height: 1.6;
}
.hlog__row time {
  flex-shrink: 0;
  color: rgba(92, 200, 255, 0.5);
}
.hlog__tag {
  flex-shrink: 0;
  color: #8a94a6;
}
.hlog__tag.is-ok {
  color: var(--la-teal);
}
.hlog__tag.is-warn {
  color: #d4af37;
}
.hlog__tag.is-bad {
  color: #ff7a7a;
}
.hlog__text {
  color: #dfe6ee;
  word-break: break-all;
}
</style>
