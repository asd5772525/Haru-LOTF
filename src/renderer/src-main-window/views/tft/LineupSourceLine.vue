<template>
  <!-- 阵容来源 + 日期 + 版本前（早于当前云顶版本上线）+ 原文 / 视频链接：一行，不换行，放不下就省略来源名 -->
  <div class="src-line">
    <span
      class="src-line__author"
      :class="{ 'is-click': clickableAuthor }"
      v-tip="author ? `来源：${author}${clickableAuthor ? '（点击只看这个来源）' : ''}` : null"
      @click="clickableAuthor && author && $emit('author', author)"
      >{{ shortAuthor }}</span
    >
    <span v-if="f.date" class="src-line__date">{{ atLabel }}{{ f.date }}</span>
    <span
      v-if="checkStale && f.stale"
      v-tip="{ title: '早于当前版本', body: f.reason }"
      class="src-line__stale"
      >{{ patchVersion ? `${patchVersion} 前` : '版本前' }}</span
    >
    <button v-if="url" v-tip="'打开原文（浏览器）'" class="src-line__link" @click.stop="open(url)">
      原文
    </button>
    <button v-if="videoUrl" v-tip="'打开作者视频（腾讯视频）'" class="src-line__link" @click.stop="open(videoUrl)">
      视频
    </button>
  </div>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { HARU_NEWS_NAMESPACE } from '@shared/haru/news'
import { computed } from 'vue'

import { useLineupFreshness } from './use-lineup-freshness'

const props = withDefaults(
  defineProps<{
    author?: string
    at?: string | number | null
    atLabel?: string
    url?: string | null
    videoUrl?: string | null
    checkStale?: boolean
    clickableAuthor?: boolean
  }>(),
  { author: '', at: null, atLabel: '', url: null, videoUrl: null, checkStale: true }
)

defineEmits<{ author: [author: string] }>()

const ipc = useInstance(AkariIpcRenderer)
const { freshness, patchVersion } = useLineupFreshness()
const f = computed(() => freshness(props.at))
const shortAuthor = computed(() => props.author || '腾讯阵容库')
const open = (u: string) => void ipc.call(HARU_NEWS_NAMESPACE, 'openExternal', u)
</script>

<style scoped>
.src-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  color: #8c8778;
  white-space: nowrap;
}
.src-line__author {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #b9ab86;
}
.src-line__author.is-click {
  cursor: pointer;
}
.src-line__author.is-click:hover {
  color: #f4dc8c;
}
.src-line__date {
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}
.src-line__stale {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 4px;
  line-height: 16px;
  color: #e8b64a;
  border: 1px solid rgba(232, 182, 74, 0.45);
  background: rgba(232, 182, 74, 0.08);
}
.src-line__link {
  flex-shrink: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--la-gold, #c8aa6e);
  cursor: pointer;
}
.src-line__link:hover {
  text-decoration: underline;
}
</style>
