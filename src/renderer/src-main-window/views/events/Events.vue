<template>
  <!-- 活动：聚合国服官网公告里的热点活动，按截止时间从近到远排 -->
  <NScrollbar class="h-full">
    <div class="events mx-auto max-w-[1100px] px-4">
      <div class="events__head">
        <h2>热点活动</h2>
        <span class="dim small">
          <template v-if="activitiesLoading">正在读取官网公告…</template>
          <template v-else-if="activities?.stale && items.length">
            网络不通，显示的是上次获取的内容
          </template>
          <template v-else-if="activities">
            来自英雄联盟国服官网 · {{ dayjs(activities.fetchedAt).format('HH:mm') }} 更新
          </template>
        </span>
        <div class="spacer" />
        <button class="link" :disabled="activitiesLoading" @click="loadActivities(true)">
          刷新
        </button>
      </div>

      <div v-if="!items.length" class="la-card empty">
        <template v-if="activitiesLoading">正在读取官网活动公告…</template>
        <template v-else>
          暂时没有进行中的活动{{ activities?.error ? `（${activities.error}）` : '' }}。
          <button class="link" @click="loadActivities(true)">重试</button>
        </template>
      </div>

      <template v-for="sec in sections" :key="sec.key">
        <div v-if="sec.items.length" class="section-title">
          {{ sec.title }} <span class="dim small">{{ sec.items.length }}</span>
        </div>
        <div class="grid">
          <div
            v-for="a in sec.items"
            :key="a.docId"
            class="la-card card"
            :class="{ urgent: isUrgent(a) }"
            role="link"
            tabindex="0"
            :title="`打开：${a.url}`"
            @click="open(a.url)"
            @keydown.enter="open(a.url)"
          >
            <div class="card__cover">
              <img v-if="a.cover" :src="a.cover" alt="" draggable="false" referrerpolicy="no-referrer" />
              <span v-if="a.endAt" class="deadline" :class="{ urgent: isUrgent(a) }">
                {{ remainText(a.endAt) }}
              </span>
            </div>
            <div class="card__body">
              <b class="card__title">{{ a.title }}</b>
              <p v-if="a.summary && a.summary !== a.title" class="card__summary">{{ a.summary }}</p>
              <div class="card__meta">
                <template v-if="a.endAt">
                  截止 {{ formatTime(a.endAt) }}
                  <span v-if="a.startAt && Date.parse(a.startAt) > now" class="soon">
                    · {{ formatTime(a.startAt) }} 开始
                  </span>
                </template>
                <template v-else>公告发布于 {{ a.publishedAt.slice(0, 10) }}，未注明截止时间</template>
              </div>
              <div class="card__source">
                <span>来源：{{ activitySource(a) }}</span>
                <button
                  v-if="a.newsUrl && a.newsUrl !== a.url"
                  class="link"
                  @click.stop="open(a.newsUrl)"
                >
                  看原公告
                </button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </NScrollbar>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { type ActivityItem, HARU_NEWS_NAMESPACE, activitySource } from '@shared/haru/news'
import { useIntervalFn } from '@vueuse/core'
import dayjs from 'dayjs'
import { NScrollbar } from 'naive-ui'
import { computed, onMounted, ref } from 'vue'

import { useHaruNews } from '@main-window/composables/useHaruNews'

defineOptions({ name: 'EventsPage' })

const { activities, activitiesLoading, loadActivities } = useHaruNews()

// 直接用系统浏览器打开，不再弹确认框
const ipc = useInstance(AkariIpcRenderer)
const open = (url: string) => void ipc.call(HARU_NEWS_NAMESPACE, 'openExternal', url)

const now = ref(Date.now())
useIntervalFn(() => (now.value = Date.now()), 60 * 1000)

// 官网给的是北京时间；这里按本机时区显示
const formatTime = (iso: string) => dayjs(iso).format('M月D日 HH:mm')

const DAY = 24 * 3600 * 1000

const items = computed(() =>
  (activities.value?.items ?? []).filter((a) => !a.endAt || Date.parse(a.endAt) > now.value)
)

const isUrgent = (a: ActivityItem) => !!a.endAt && Date.parse(a.endAt) - now.value < 3 * DAY

const remainText = (iso: string) => {
  const ms = Date.parse(iso) - now.value
  if (ms <= 0) return '已结束'
  const days = Math.floor(ms / DAY)
  if (days >= 1) return `剩 ${days} 天`
  const hours = Math.floor(ms / 3600000)
  if (hours >= 1) return `剩 ${hours} 小时`
  return `剩 ${Math.max(1, Math.floor(ms / 60000))} 分钟`
}

const sections = computed(() => {
  const dated = items.value.filter((a) => a.endAt)
  return [
    { key: 'soon', title: '即将截止（3 天内）', items: dated.filter(isUrgent) },
    { key: 'dated', title: '进行中', items: dated.filter((a) => !isUrgent(a)) },
    { key: 'undated', title: '未注明截止时间', items: items.value.filter((a) => !a.endAt) }
  ]
})

onMounted(() => loadActivities())
</script>

<style scoped>
.events {
  padding-top: 14px;
  padding-bottom: 28px;
}

.events__head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 8px;
}

.events__head h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  color: #fff;
}

.spacer {
  flex: 1;
}

.small {
  font-size: 12px;
}

.dim {
  color: var(--la-dim);
}

.link {
  border: 0;
  background: transparent;
  color: var(--la-gold-2);
  font-size: 12px;
  cursor: pointer;
}

.link:disabled {
  opacity: 0.5;
}

.empty {
  padding: 28px;
  text-align: center;
  color: var(--la-dim);
}

.section-title {
  margin: 16px 0 8px;
  font-size: 14px;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.9);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 12px;
}

.card {
  display: flex;
  overflow: hidden;
  padding: 0;
  color: inherit;
  text-decoration: none;
  transition:
    transform 0.15s,
    border-color 0.15s;
}

.card:hover {
  transform: translateY(-1px);
  border-color: rgba(214, 178, 94, 0.4);
}

.card.urgent {
  border-color: rgba(230, 90, 90, 0.45);
}

.card__cover {
  position: relative;
  width: 120px;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.04);
}

.card__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.deadline {
  position: absolute;
  left: 6px;
  bottom: 6px;
  padding: 1px 7px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.7);
  font-size: 11px;
  font-weight: 700;
  color: var(--la-gold-2);
}

.deadline.urgent {
  color: #ff8f8f;
}

.card__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 10px 12px;
}

.card__title {
  font-size: 13.5px;
  line-height: 1.4;
  color: #fff;
}

.card__summary {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--la-dim);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card__meta {
  margin-top: auto;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.soon {
  color: var(--la-teal);
}

.card {
  cursor: pointer;
}

.card__source {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  font-size: 11px;
  color: var(--la-dim);
}

.card__source .link {
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--la-gold-2);
  font-size: 11px;
  cursor: pointer;
}
</style>
