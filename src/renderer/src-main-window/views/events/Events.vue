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
            来自国服官网与掌盟官方频道 · {{ dayjs(activities.fetchedAt).format('HH:mm') }} 更新
          </template>
        </span>
        <div class="spacer" />
        <label class="filter" title="只显示免费可领奖励（皮肤、图标、宝箱等）的活动">
          <input v-model="onlyFree" type="checkbox" />只看白嫖
          <span v-if="freeCount" class="filter__n">{{ freeCount }}</span>
        </label>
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

      <HaruTip id="events" guide-section="events">
        标「白嫖」的是免费可领奖励的活动（按公告文字识别，以活动页为准）。领完点「标记已领取」，会收进最下面的「已领取」里。
      </HaruTip>

      <template v-for="sec in sections" :key="sec.key">
        <div
          v-if="sec.items.length"
          class="section-title"
          :class="{ 'is-fold': sec.key === 'claimed' }"
          @click="sec.key === 'claimed' && (showClaimed = !showClaimed)"
        >
          {{ sec.title }} <span class="dim small">{{ sec.items.length }}</span>
          <span v-if="sec.key === 'claimed'" class="dim small">{{ showClaimed ? '收起' : '展开' }}</span>
        </div>
        <div v-if="sec.key !== 'claimed' || showClaimed" class="grid">
          <div
            v-for="a in sec.items"
            :key="a.docId"
            class="la-card card"
            :class="{ urgent: isUrgent(a), claimed: claimed.has(a.docId) }"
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
              <span v-if="a.freebie" class="free" :title="`免费可领：${a.freebie.rewards.join('、')}`">
                白嫖 · {{ a.freebie.rewards.join(' / ') }}
              </span>
              <span v-if="claimed.has(a.docId)" class="claimed-badge">已领取</span>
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
                <button class="link" @click.stop="toggleClaimed(a.docId)">
                  {{ claimed.has(a.docId) ? '取消已领取' : '标记已领取' }}
                </button>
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
import HaruTip from '@main-window/components/help/HaruTip.vue'
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { type ActivityItem, HARU_NEWS_NAMESPACE, activitySource } from '@shared/haru/news'
import { useIntervalFn } from '@vueuse/core'
import dayjs from 'dayjs'
import { NScrollbar } from 'naive-ui'
import { computed, onMounted, ref, watch } from 'vue'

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

const live = computed(() =>
  (activities.value?.items ?? []).filter((a) => !a.endAt || Date.parse(a.endAt) > now.value)
)

// 已领取：本机记住，收进折叠区
const CLAIMED_KEY = 'haru-activity-claimed-v1'
const claimed = ref(new Set<string>(JSON.parse(localStorage.getItem(CLAIMED_KEY) || '[]')))
const toggleClaimed = (id: string) => {
  const next = new Set(claimed.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  claimed.value = next
  localStorage.setItem(CLAIMED_KEY, JSON.stringify([...next].slice(-300)))
}
const showClaimed = ref(false)

const ONLY_FREE_KEY = 'haru-activity-only-free-v1'
const onlyFree = ref(localStorage.getItem(ONLY_FREE_KEY) === '1')
watch(onlyFree, (v) => localStorage.setItem(ONLY_FREE_KEY, v ? '1' : '0'))
const freeCount = computed(() => live.value.filter((a) => a.freebie && !claimed.value.has(a.docId)).length)

const items = computed(() => live.value.filter((a) => !onlyFree.value || a.freebie))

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
  const open = items.value.filter((a) => !claimed.value.has(a.docId))
  // 白嫖的排在每个分组前面
  const freeFirst = (list: ActivityItem[]) =>
    [...list].sort((a, b) => Number(!!b.freebie) - Number(!!a.freebie))
  const dated = open.filter((a) => a.endAt)
  return [
    { key: 'soon', title: '即将截止（3 天内）', items: freeFirst(dated.filter(isUrgent)) },
    { key: 'dated', title: '进行中', items: freeFirst(dated.filter((a) => !isUrgent(a))) },
    { key: 'undated', title: '未注明截止时间', items: freeFirst(open.filter((a) => !a.endAt)) },
    { key: 'claimed', title: '已领取', items: items.value.filter((a) => claimed.value.has(a.docId)) }
  ]
})

onMounted(() => loadActivities())
</script>

<style scoped>
.filter {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--la-gold-2);
  cursor: pointer;
}
.filter__n {
  padding: 0 5px;
  border-radius: 8px;
  font-size: 11px;
  color: #1a1408;
  background: #7fe0b8;
}
.tip-line {
  margin: -4px 0 6px;
}
.free {
  position: absolute;
  left: 8px;
  top: 8px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.4;
  max-width: calc(100% - 16px);
  color: #0f2a1f;
  background: #7fe0b8;
}
.claimed-badge {
  position: absolute;
  right: 8px;
  bottom: 30px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 11px;
  color: #ddd;
  background: rgba(0, 0, 0, 0.6);
}
.card.claimed {
  opacity: 0.6;
}
.section-title.is-fold {
  cursor: pointer;
}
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
