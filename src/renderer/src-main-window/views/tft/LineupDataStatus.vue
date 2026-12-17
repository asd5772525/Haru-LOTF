<template>
  <!-- 「数据状态」胶囊（1.6.36）：来源、版本、更新时间、近 N 天、缓存、未连接客户端都收在这里，点开是浮层 -->
  <NPopover trigger="click" placement="bottom-end" :show-arrow="false" raw :style="{ padding: 0 }">
    <template #trigger>
      <button type="button" class="la-chip ds-chip" :class="`is-${health}`" v-tip="compact ? chipText : null">
        <i class="la-dot" :class="dotClass" />
        <span v-if="!compact" class="ds-chip__text">{{ chipText }}</span>
        <span v-else class="ds-chip__text">数据状态</span>
        <svg viewBox="0 0 10 6" width="9" height="6" aria-hidden="true">
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" />
        </svg>
      </button>
    </template>
    <div class="ds">
      <div class="ds__title">数据状态</div>
      <dl class="ds__list">
        <dt>来源</dt>
        <dd>腾讯官方阵容库（各公众号 / 主播投稿）</dd>
        <template v-if="meta">
          <dt>版本</dt>
          <dd>{{ meta.season }} · {{ meta.version }}</dd>
        </template>
        <dt>更新</dt>
        <dd>
          <template v-if="lineupsLatest">最新一套阵容 {{ lineupsLatest.slice(5, 16) }}（北京时间）</template>
          <template v-else-if="isLoading">正在获取…</template>
          <template v-else>还没有获取数据</template>
          <div v-if="lastCheckedAt" class="ds__sub">上次检查 {{ fmt(lastCheckedAt) }}</div>
        </dd>
        <dt>时间范围</dt>
        <dd>
          {{ maxAgeLabel(lineupAgeStats.days) }}：保留 {{ lineupAgeStats.kept }} / {{ lineupAgeStats.total }} 套
          <div v-if="lineupAgeStats.hint" class="ds__warn">{{ lineupAgeStats.hint }}</div>
          <div class="ds__actions">
            <NButton v-if="lineupMaxAge && lineupMaxAge < 14" size="tiny" secondary @click="lineupMaxAge = 14">
              放宽到 14 天
            </NButton>
            <NButton v-if="lineupMaxAge" size="tiny" quaternary @click="lineupMaxAge = 0">不限时间</NButton>
          </div>
        </dd>
        <template v-if="error">
          <dt>连接</dt>
          <dd class="ds__warn">
            <template v-if="lineups.length">
              腾讯阵容库暂时连不上，正在显示{{ fromCache ? '本地缓存' : '上次获取' }}的数据<template v-if="savedAt"
                >（{{ cacheAge }}）</template
              >，可能不是最新。
            </template>
            <template v-else>阵容数据获取失败，也没有本地缓存。</template>
            <div class="ds__sub">原因：{{ error }}</div>
          </dd>
        </template>
        <template v-if="seen?.newNames.length || seen?.droppedNames.length">
          <dt>版本变化</dt>
          <dd>
            {{ seen?.version }}：新上榜 {{ seen?.newNames.length ?? 0 }} 套<template v-if="seen?.droppedNames.length"
              >，下榜 {{ seen?.droppedNames.length }} 套</template
            >
            <div v-if="seen?.droppedNames.length" class="ds__sub">下榜：{{ seen?.droppedNames.join('、') }}</div>
          </dd>
        </template>
        <dt>客户端</dt>
        <dd>
          <span v-if="lcs.isConnected" class="ds__ok">已连接，可一键复制阵容码</span>
          <template v-else>
            没连接。连上后才能生成阵容码，复制后到云顶「阵容规划器」粘贴，商店会高亮提醒拿这些英雄。
          </template>
        </dd>
      </dl>
    </div>
  </NPopover>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { lineupDataHealth, shortLineupTime } from '@shared/tft/lineup-filter'
import { NButton, NPopover } from 'naive-ui'
import { computed } from 'vue'

import { lineupMaxAge, maxAgeLabel } from './use-lineup-age'
import { useLineupSeen } from './use-lineup-seen'
import { useTftData } from './use-tft-data'

defineProps<{ compact?: boolean }>()

const {
  lineups,
  meta,
  savedAt,
  isLoading,
  error,
  fromCache,
  lastCheckedAt,
  lineupsLatest,
  lineupAgeStats
} = useTftData()
const lcs = useLeagueClientStore()
const { seen } = useLineupSeen()

const health = computed(() =>
  lineupDataHealth({
    count: lineups.value.length,
    error: error.value,
    isLoading: isLoading.value,
    ageHint: lineupAgeStats.value.hint
  })
)
const dotClass = computed(() =>
  health.value === 'ok' ? 'is-ok' : health.value === 'loading' ? '' : `is-${health.value}`
)

const chipText = computed(() => {
  const parts: string[] = []
  if (health.value === 'loading') return '正在获取阵容…'
  if (health.value === 'bad') return '没拿到阵容数据'
  if (error.value) parts.push(fromCache.value ? '本地缓存' : '上次数据')
  else parts.push('腾讯阵容库')
  if (meta.value?.version) parts.push(meta.value.version)
  const t = shortLineupTime(lineupsLatest.value)
  if (t) parts.push(t)
  const s = lineupAgeStats.value
  if (s.total) parts.push(`${maxAgeLabel(s.days)} ${s.kept} 套`)
  return parts.join(' · ')
})

const fmt = (ms: number | null) => (ms ? new Date(ms).toLocaleString('zh-CN', { hour12: false }) : '—')
const cacheAge = computed(() => {
  if (!savedAt.value) return ''
  const min = Math.floor((Date.now() - savedAt.value) / 60000)
  if (min < 60) return `${Math.max(min, 1)} 分钟前`
  if (min < 60 * 24) return `${Math.floor(min / 60)} 小时前`
  return `${Math.floor(min / 60 / 24)} 天前`
})
</script>

<style scoped>
.ds-chip {
  max-width: 420px;
}
.ds-chip__text {
  overflow: hidden;
  text-overflow: ellipsis;
}
.ds-chip.is-warn {
  color: var(--la-warn);
  border-color: rgba(232, 182, 74, 0.45);
}
.ds-chip.is-bad {
  color: var(--la-bad);
  border-color: rgba(232, 90, 90, 0.45);
}
.ds {
  width: 380px;
  padding: 12px 14px;
  border-radius: var(--la-radius-m);
  border: 1px solid var(--la-color-popover-border);
  background: #141310;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
  font-size: var(--la-fs-xs);
  color: var(--la-text-1);
}
.ds__title {
  margin-bottom: 8px;
  font-size: var(--la-fs-body);
  font-weight: 600;
  color: var(--la-gold-1);
}
.ds__list {
  display: grid;
  grid-template-columns: 64px 1fr;
  gap: 8px 10px;
  margin: 0;
}
.ds__list dt {
  color: var(--la-text-3);
}
.ds__list dd {
  margin: 0;
  line-height: 1.5;
}
.ds__sub {
  color: var(--la-text-2);
}
.ds__warn {
  color: var(--la-warn);
}
.ds__ok {
  color: var(--la-ok);
}
.ds__actions {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}
</style>
