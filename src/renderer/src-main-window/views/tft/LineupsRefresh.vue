<template>
  <!-- 阵容页顶部：一键获取最新（腾讯阵容 + 英雄/羁绊/装备，绕过缓存；顺带更新我的阵容合集） -->
  <div class="lr">
    <span class="la-meta text-xs lr__meta" :title="metaTitle">
      <template v-if="lineupsLatest">数据更新于 {{ shortTime(lineupsLatest) }}</template>
      <template v-else-if="isLoading">正在获取…</template>
      <template v-else>还没有获取数据</template>
      <template v-if="lineupAgeStats.total">
        · {{ maxAgeLabel(lineupAgeStats.days) }} {{ lineupAgeStats.kept }}/{{ lineupAgeStats.total }} 套</template
      >
      <template v-if="collecting"> · 合集检查中…</template>
    </span>
    <NButton
      size="small"
      secondary
      type="primary"
      :loading="busy"
      :disabled="busy"
      title="绕过缓存重新下载腾讯阵容库和英雄/羁绊/装备数据，并检查我的阵容里的公众号合集"
      @click="refresh"
    >
      获取最新
    </NButton>
  </div>
</template>

<script setup lang="ts">
import { toast } from '@renderer-shared/components/haru-hints/toast'
import { lineupRefreshMessage } from '@shared/tft/lineup-diff'
import { NButton } from 'naive-ui'
import { computed, ref } from 'vue'

import { maxAgeLabel } from './use-lineup-age'
import { useTftData } from './use-tft-data'
import { useWechatCollections } from './use-wechat-collections'

const { lineupsLatest, lastCheckedAt, savedAt, isLoading, forceRefresh, lineupAgeStats } =
  useTftData()
const { runAutoSync } = useWechatCollections()

const refreshing = ref(false)
const collecting = ref(false)
const busy = computed(() => refreshing.value || isLoading.value)

/** 「2026-12-16 11:16:16」→「12-16 11:16」（腾讯时间是北京时间） */
const shortTime = (s: string) => s.slice(5, 16)
const fmt = (ms: number | null) =>
  ms ? new Date(ms).toLocaleString('zh-CN', { hour12: false }) : '—'
const metaTitle = computed(
  () =>
    `腾讯阵容库里最新一套阵容的更新时间（北京时间）：${lineupsLatest.value || '—'}\n` +
    `上次检查：${fmt(lastCheckedAt.value)}\n本地数据获取于：${fmt(savedAt.value)}`
)

const refresh = async () => {
  if (busy.value) return
  refreshing.value = true
  try {
    const r = await forceRefresh()
    if (r.error) {
      toast({ kind: 'error', key: 'tft-refresh', title: '获取失败', sub: r.error, duration: 6000 })
    } else {
      toast({
        kind: 'success',
        key: 'tft-refresh',
        title: lineupRefreshMessage(r.lineupDiff, lineupsLatest.value),
        sub: r.staleCopy ? 'CDN 返回了比本地更旧的副本，已保留本地数据，稍后会自动再查' : undefined,
        duration: 4500
      })
    }
  } finally {
    refreshing.value = false
  }

  // 我的阵容 · 公众号合集：逐篇读取有间隔，放后台跑，结果单独提示
  if (collecting.value) return
  collecting.value = true
  try {
    const c = await runAutoSync(true)
    if (c.busy) return
    if (c.needVerify) {
      toast({
        kind: 'error',
        key: 'tft-refresh-mine',
        title: '我的阵容合集：微信要求验证',
        sub: '到「我的阵容」打开合集点「去验证」',
        duration: 6000
      })
    } else if (!c.added) {
      toast({ kind: 'info', key: 'tft-refresh-mine', title: '我的阵容合集：没有新阵容' })
    }
    // 有新增时 use-wechat-collections 自己会提示「合集获取完成，新增 N 套」
  } catch (e: any) {
    toast({ kind: 'error', key: 'tft-refresh-mine', title: '我的阵容合集更新失败', sub: e?.message ?? String(e) })
  } finally {
    collecting.value = false
  }
}
</script>

<style scoped>
.lr {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.lr__meta {
  white-space: nowrap;
}
</style>
