<template>
  <div class="h-full w-full" @paste="onPaste">
    <NScrollbar class="relative h-full max-w-full">
      <div class="max-w-[1248px] p-6">
        <div class="la-card mb-4 p-4">
          <div class="mb-2 text-sm font-bold text-[var(--la-gold-1)]">
            {{ editingId ? '编辑阵容' : '添加阵容' }}
          </div>
          <div v-if="!editingId" class="mb-3 flex flex-wrap items-center gap-2">
            <NInput
              v-model:value="wechatUrl"
              size="small"
              clearable
              placeholder="粘贴任意内容：公众号单篇 / 汇总文章 / 合集（专辑）链接，或阵容码，自动识别"
              class="min-w-[280px] flex-1"
              @keyup.enter="importWechat()"
            />
            <NButton
              size="small"
              secondary
              :loading="importing"
              :disabled="!wechatUrl.trim()"
              @click="importWechat()"
            >
              导入
            </NButton>
          </div>
          <div v-if="!editingId" class="sources mb-3">
            <div class="sources__head">
              <span
                class="text-xs font-bold"
                title="可以加汇总文章或公众号合集（专辑）链接；汇总文章属于某个合集时会自动升级成合集，每次读最新文章。公众号主页不登录微信读不到，暂不支持。"
                >合集</span
              >
              <span class="la-meta text-xs">{{
                autoSync
                  ? '自动更新：打开这里和每 3 小时读一次合集，新出的 S 级阵容码自动加入'
                  : '打开合集按档位列出阵容，点「获取」才加入我的阵容；默认只看 S 级'
              }}</span>
              <div class="flex-1" />
              <span v-if="autoSyncing" class="la-meta text-xs">正在检查合集…</span>
              <span v-else-if="lastAutoAt" class="la-meta text-xs" :title="new Date(lastAutoAt).toLocaleString('zh-CN', { hour12: false })">
                {{ ago(lastAutoAt) }}检查
              </span>
              <NButton size="tiny" quaternary :disabled="autoSyncing || !!job" @click="runAutoSyncNow">
                立即更新
              </NButton>
              <NSwitch :value="autoSync" size="small" @update:value="setAutoSync" />
              <span class="text-xs">自动</span>
            </div>

            <!-- 获取进度：可中断；要验证时点「去验证」 -->
            <div v-if="job" class="job">
              <span class="job__text">
                <template v-if="job.needVerify">微信要求验证，已暂停在 {{ job.done + 1 }} / {{ job.total }}</template>
                <template v-else>正在获取 {{ job.done + 1 }} / {{ job.total }}：{{ job.current }}</template>
              </span>
              <div class="job__bar"><i :style="{ width: `${(job.done / job.total) * 100}%` }" /></div>
              <NButton v-if="job.needVerify" size="tiny" type="primary" :loading="verifying" @click="verifyAndResume">
                {{ verifyOpened ? '重试' : '去验证' }}
              </NButton>
              <NButton size="tiny" secondary @click="stopJob">中断</NButton>
            </div>

            <div v-for="src in sources" :key="src.url" class="src">
              <div class="sources__row">
                <button class="src__toggle" @click="toggleSource(src)">
                  {{ openedKey === srcKey(src) ? '▾' : '▸' }}
                </button>
                <template v-if="editingSource === srcKey(src)">
                  <NInput
                    v-model:value="editUrl"
                    size="tiny"
                    class="flex-1"
                    placeholder="新的合集链接"
                    @keyup.enter="saveSourceUrl(src)"
                  />
                  <NButton size="tiny" secondary @click="saveSourceUrl(src)">保存</NButton>
                  <NButton size="tiny" quaternary @click="editingSource = null">取消</NButton>
                </template>
                <template v-else>
                  <span
                    v-if="isAlbumSource(src)"
                    class="tier-mark"
                    title="公众号合集（专辑）：每次读合集里最新的文章"
                    >合集</span
                  >
                  <span class="sources__name" :title="src.url" @click="toggleSource(src)">
                    {{ src.name || src.url }}
                  </span>
                  <span class="la-meta text-xs">已加入 {{ countFrom(src) }} 套</span>
                  <span class="flex-1" />
                  <NButton size="tiny" quaternary @click="openExternal(src.url)">原文</NButton>
                  <NButton size="tiny" quaternary @click="startEditSource(src)">换地址</NButton>
                  <NPopconfirm :positive-button-props="DANGER" @positive-click="removeSource(src)">
                    <template #trigger><NButton size="tiny" quaternary type="error">移除</NButton></template>
                    移除这个合集，并删除从它加入的 {{ countFrom(src) }} 套阵容？
                  </NPopconfirm>
                </template>
              </div>

              <div v-if="openedKey === srcKey(src)" class="src__body">
                <div v-if="loadingSource" class="la-meta text-xs">正在读取合集…</div>
                <div v-else-if="sourceError" class="text-xs text-red-400">
                  {{ sourceError }}
                  <NButton v-if="sourceNeedVerify" size="tiny" type="primary" :loading="verifying" @click="verifySource(src)">
                    {{ verifyOpened ? '重试' : '去验证' }}
                  </NButton>
                </div>
                <template v-else-if="src.groups">
                  <template v-for="g in src.groups" :key="g.label">
                    <div v-if="g.top || showAllTiers" class="tier">
                      <div class="tier__head">
                        <span class="tier__label" :class="{ 'is-top': g.top }">{{ g.label }}</span>
                        <span class="la-meta text-xs">{{ g.items.length }} 篇</span>
                        <span class="flex-1" />
                        <NButton
                          size="tiny"
                          :type="g.top ? 'primary' : 'default'"
                          secondary
                          :disabled="!!job || g.items.every((it) => !canFetch(it.url))"
                          @click="fetchGroup(src, g)"
                        >
                          获取本档（{{ g.items.filter((it) => canFetch(it.url)).length }}）
                        </NButton>
                      </div>
                      <div v-for="(it, k) in g.items" :key="it.url" class="tier__item">
                        <span class="tier__name" :title="it.url">{{ it.label || `第 ${k + 1} 篇` }}</span>
                        <span v-if="hasArticle(it.url)" class="state state--ok">已加入</span>
                        <span
                          v-else-if="isKnownTooOld(articleKey(it.url))"
                          class="state"
                          :title="`只收近 ${lineupMaxAge} 天的阵容，可在设置→云顶放宽`"
                          >超过 {{ lineupMaxAge }} 天</span
                        >
                        <span v-else-if="noCode.has(articleKey(it.url))" class="state">没有阵容码</span>
                        <span v-else-if="failed.has(articleKey(it.url))" class="state state--bad">失败</span>
                        <span class="flex-1" />
                        <NButton size="tiny" quaternary @click="openExternal(it.url)">打开</NButton>
                        <NButton
                          size="tiny"
                          secondary
                          :disabled="!!job || !canFetch(it.url)"
                          @click="fetchItems(src, g.label, [it])"
                        >
                          获取
                        </NButton>
                      </div>
                    </div>
                  </template>
                  <div class="flex items-center gap-2">
                    <NButton
                      v-if="src.groups.some((g) => !g.top)"
                      size="tiny"
                      quaternary
                      @click="showAllTiers = !showAllTiers"
                    >
                      {{ showAllTiers ? '只看 S 级' : '显示其它档位' }}
                    </NButton>
                    <NButton size="tiny" quaternary :loading="loadingSource" @click="loadSource(src, true)">
                      刷新合集
                    </NButton>
                  </div>
                </template>
              </div>
            </div>

          </div>
          <div v-if="importedNote" class="mb-2 text-xs text-[var(--la-dim)]">{{ importedNote }}</div>
          <div class="flex flex-wrap gap-2">
            <NInput
              v-model:value="form.name"
              size="small"
              placeholder="阵容名（可选）"
              class="!w-[200px]"
            />
            <NInput
              v-model:value="form.code"
              size="small"
              placeholder="粘贴阵容码，如 02xxxx…TFTSet16"
              class="min-w-[280px] flex-1"
              :status="codeError ? 'error' : undefined"
            />
          </div>
          <div v-if="codeError" class="mt-1 text-xs text-red-400">{{ codeError }}</div>

          <div class="mt-3 flex flex-wrap items-center gap-2">
            <div v-for="(img, i) in form.images" :key="i" class="thumb">
              <img :src="img" />
              <button class="thumb__del" title="移除" @click="form.images.splice(i, 1)">×</button>
            </div>
            <label class="thumb thumb--add" title="选择图片">
              <input type="file" accept="image/*" multiple class="hidden" @change="onPickFiles" />
              <span>＋ 图片</span>
            </label>
            <span class="la-meta text-xs">可选；也可以直接 Ctrl+V 粘贴截图</span>
          </div>

          <div class="mt-3 flex gap-2">
            <NButton
              size="small"
              type="primary"
              :loading="saving"
              :disabled="!form.code.trim()"
              @click="submit"
            >
              {{ editingId ? '保存修改' : '保存' }}
            </NButton>
            <NButton v-if="editingId" size="small" quaternary @click="resetForm">取消</NButton>
          </div>
        </div>

        <EmptyState v-if="!list.length" kind="nodata" title="还没有保存的阵容" desc="在阵容页点「加入我的阵容」，或粘贴阵容码导入" />

        <!-- 排序 + 批量：勾选删除 / 清空；手动排序时拖动卡片调整顺序 -->
        <div v-if="list.length" class="batch-bar">
          <NSelect
            size="small"
            class="!w-[170px]"
            :value="sort"
            :options="sortOptions"
            @update:value="(v) => (sort = v)"
          />
          <span v-if="sort === 'manual' && !batch" class="la-meta text-xs">拖动卡片调整顺序</span>
          <span class="flex-1" />
          <template v-if="batch">
            <NButton size="small" quaternary @click="selectAll">
              {{ allSelected ? '取消全选' : '全选' }}
            </NButton>
            <span class="text-xs">已选 {{ selected.size }}</span>
            <NButton
              size="small"
              secondary
              type="error"
              :disabled="!selected.size"
              @click="askDelete('selected')"
            >
              删除所选
            </NButton>
            <NButton size="small" quaternary @click="askDelete('all')">清空全部</NButton>
            <NButton size="small" @click="exitBatch">完成</NButton>
          </template>
          <NButton v-else size="small" secondary @click="batch = true">批量</NButton>
        </div>

        <template v-for="sec in sections" :key="sec.key">
        <button v-if="sec.key === 'older'" class="older-head" @click="showOlder = !showOlder">
          {{ showOlder ? '▾' : '▸' }} 较早（{{ sec.items.length }}）
          <span class="la-meta text-xs">超过近 {{ lineupMaxAge }} 天的旧阵容，不自动删除</span>
        </button>
        <TransitionGroup
          v-if="sec.key !== 'older' || showOlder"
          name="la-list"
          tag="div"
          class="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3"
        >
          <div
            v-for="{ best: item, others } in sec.groups"
            :key="item.id"
            class="la-card la-card--hover relative overflow-hidden"
            :class="{
              'is-picked': batch && selected.has(item.id),
              'is-batch': batch,
              'is-drag-over': dragOverId === item.id,
              'is-dragging': dragId === item.id
            }"
            :draggable="canDrag"
            @dragstart="onDragStart($event, item)"
            @dragover="onDragOver($event, item)"
            @dragleave="dragOverId === item.id && (dragOverId = null)"
            @drop="onDrop($event, item)"
            @dragend="onDragEnd"
            @click.capture="onCardClickCapture($event, item)"
          >
            <span v-if="batch" class="pick" :class="{ 'is-on': selected.has(item.id) }">
              {{ selected.has(item.id) ? '✓' : '' }}
            </span>
            <div
              class="cover"
              :class="{ 'cover--empty': !item.images.length }"
              @click="item.images.length && play(item)"
            >
              <img v-if="item.images.length" :src="item.images[0]" loading="lazy" />
              <div v-else class="flex flex-wrap justify-center gap-1 p-3">
                <TftChampionAvatar
                  v-for="id in item.heroIds"
                  :key="id"
                  :champion="findChess(id)"
                  :fallback="id"
                  :size="30"
                />
                <span v-if="!item.heroIds.length" class="la-meta text-xs">无图片</span>
              </div>
              <span v-if="item.images.length > 1" class="cover__count"
                >{{ item.images.length }} 张</span
              >
              <span v-if="item.images.length" class="cover__play">▶ 播放</span>
            </div>
            <div class="p-3">
              <div class="mb-2 flex items-center gap-2">
                <span v-if="item.pinned" class="pin-mark" title="已置顶">置顶</span>
                <span v-if="item.tier" class="tier-mark">{{ item.tier }}</span>
                <span
                  v-if="isRetired(item)"
                  class="tier-mark retired"
                  title="合集作者已经把这套撤下或换掉了，可能已过时"
                  >已撤下</span
                >
                <span class="flex-1 truncate font-bold" :title="item.name">{{ item.name }}</span>
                <SameCodeChip
                  v-if="others.length"
                  part="chip"
                  :items="sameCodeItems(others)"
                  :open="openSame.has(item.id)"
                  @update:open="(v) => (v ? openSame.add(item.id) : openSame.delete(item.id))"
                />
                <CopyButton label="使用" :action="() => use(item)" />
                <OverlayButton
                  :title="item.name"
                  :hero-ids="item.heroIds.length ? item.heroIds : decodeHeroes(item.code)"
                  :images="item.images"
                  :code="item.code"
                />
              </div>
              <LineupSourceLine
                class="mb-2"
                :author="item.author || (item.articleKey ? '公众号文章' : '手动添加')"
                :at="item.publishedAt ?? item.createdAt"
                :at-label="item.publishedAt ? '' : '添加于'"
                :check-stale="!!item.publishedAt"
                :url="item.articleUrl"
              />
              <SameCodeChip
                v-if="others.length"
                class="mb-2"
                part="list"
                :items="sameCodeItems(others)"
                :open="openSame.has(item.id)"
              />
              <div
                v-if="item.images.length && item.heroIds.length"
                class="mb-2 flex flex-wrap gap-1"
              >
                <TftChampionAvatar
                  v-for="id in item.heroIds"
                  :key="id"
                  :champion="findChess(id)"
                  :fallback="id"
                  :size="24"
                />
              </div>
              <div class="la-meta flex items-center gap-1 text-xs">
                <span class="flex-1 truncate font-mono" :title="item.code">{{ item.code }}</span>
                <NButton size="tiny" quaternary :title="item.pinned ? '取消置顶' : '置顶'" @click="togglePin(item)">
                  {{ item.pinned ? '取消置顶' : '置顶' }}
                </NButton>
                <template v-if="sort === 'manual'">
                  <NButton size="tiny" quaternary title="上移" @click="move(item, -1)">↑</NButton>
                  <NButton size="tiny" quaternary title="下移" @click="move(item, 1)">↓</NButton>
                </template>
                <NButton size="tiny" quaternary @click="edit(item)">编辑</NButton>
                <NPopconfirm :positive-button-props="DANGER" @positive-click="remove(item.id)">
                  <template #trigger><NButton size="tiny" quaternary type="error">删除</NButton></template>
                  删除这个阵容？
                </NPopconfirm>
              </div>
            </div>
          </div>
        </TransitionGroup>
        </template>
      </div>
    </NScrollbar>

    <!-- 1.6.81 B12 警告弹窗：琥珀色警示图标，红色只在「删除 / 清空」按钮上 -->
    <NModal
      v-model:show="confirmShow"
      preset="card"
      style="width: 380px"
      transform-origin="center"
      class="hx-modal"
    >
      <template #header>
        <span class="cf-head">提示</span>
      </template>
      <div class="cf-body">
        <svg class="cf-warn" viewBox="0 0 40 36" aria-hidden="true">
          <path d="M20 2 38 34H2Z" fill="rgba(232,168,74,.12)" stroke="#e8a84a" stroke-width="2" stroke-linejoin="round" />
          <path d="M20 13v10" stroke="#f3c77a" stroke-width="3" stroke-linecap="round" />
          <circle cx="20" cy="28" r="1.9" fill="#f3c77a" />
        </svg>
        <div class="cf-text">
          <div class="cf-title">
            {{ confirmMode === 'all' ? `确认清空全部 ${confirmCount} 套阵容？` : `确认删除选中的 ${confirmCount} 套阵容？` }}
          </div>
          <div class="cf-sub">删除后无法恢复，是否继续？</div>
        </div>
      </div>
      <div class="cf-note">
        删掉的阵容码会记下来，合集自动更新不会再加回来；手动粘贴阵容码或在合集里点「获取」可以重新加入。
      </div>
      <NCheckbox v-if="confirmMode === 'all'" v-model:checked="stopAuto" class="mt-2" size="small">
        同时停止合集自动导入（合集来源保留）
      </NCheckbox>
      <div class="cf-actions">
        <NButton
          type="error"
          data-enter-confirm
          :loading="deleting"
          @click="doDelete"
        >
          {{ confirmMode === 'all' ? '清空' : '删除' }}（{{ confirmCount }}）
        </NButton>
        <NButton secondary @click="confirmShow = false">取消</NButton>
      </div>
    </NModal>

    <ImageSlideshow
      v-model:show="viewerShow"
      :images="viewer?.item.images ?? []"
      :title="viewer?.item.name"
    >
      <template #actions>
        <CopyButton v-if="viewer" label="使用阵容码" :action="() => use(viewer!.item)" />
      </template>
    </ImageSlideshow>
  </div>
</template>

<script setup lang="ts">
/** 删除类确认的主按钮：红色（B12：红色只用于危险确认） */
const DANGER = { type: 'error' } as const
import EmptyState from '@renderer-shared/components/EmptyState.vue'
import { decodeTeamCode, normalizeCharacterId } from '@shared/tft/team-code'
import {
  NButton,
  NCheckbox,
  NInput,
  NModal,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSwitch,
  useMessage
} from 'naive-ui'
import { MY_LINEUP_SORTS, moveInOrder, toggleAll } from '@shared/tft/my-lineups-batch'
import { computed, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import ImageSlideshow from './ImageSlideshow.vue'
import LineupSourceLine from './LineupSourceLine.vue'
import OverlayButton from './OverlayButton.vue'
import { findWechatUrl, wechatTierGroups } from '@shared/haru/wechat'
import { findWechatAlbumUrl } from '@shared/haru/wechat-album'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { type MyLineup, compressImage, undismissLineup, useMyLineups } from './use-my-lineups'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'
import {
  type WechatSource,
  articleKey,
  articleMeta,
  articleTooOld,
  isNeedVerify,
  srcKey,
  toImages,
  tooOldNote,
  useWechatCollections
} from './use-wechat-collections'
import { lineupMaxAge } from './use-lineup-age'
import { collapseSameCode } from './use-lineup-collapse'
import SameCodeChip, { type SameCodeItem } from './SameCodeChip.vue'
import { groupLineupsByCode } from '@shared/tft/lineup-group'
import { isWithinMaxAge } from '@shared/tft/lineup-freshness'

const message = useMessage()
const { chess, load, teamPlanner } = useTftData()
const { ensureTeamPlanner } = useTeamCode()
const {
  list,
  ensureLoaded,
  save,
  remove: removeItem,
  markUsed,
  backfillHeroes,
  togglePin,
  move,
  decodeHeroes,
  removeMany,
  clearAll,
  reorder,
  sort
} = useMyLineups()

// ---- 批量 / 排序 / 拖动 ----
const sortOptions = MY_LINEUP_SORTS.map((x) => ({ label: x.label, value: x.key }))
const batch = ref(false)
const selected = ref(new Set<string>())
const visibleIds = computed(() =>
  sections.value.flatMap((sec) => (sec.key !== 'older' || showOlder.value ? sec.items : [])).map((x) => x.id)
)
const allSelected = computed(
  () => visibleIds.value.length > 0 && visibleIds.value.every((id) => selected.value.has(id))
)
const selectAll = () => (selected.value = toggleAll(selected.value, visibleIds.value))
const toggleSel = (id: string) => {
  const next = new Set(selected.value)
  next.has(id) ? next.delete(id) : next.add(id)
  selected.value = next
}
const exitBatch = () => {
  batch.value = false
  selected.value = new Set()
}
// 批量模式下点卡片任意位置 = 勾选（不触发卡片上的按钮）
const onCardClickCapture = (e: MouseEvent, item: MyLineup) => {
  if (!batch.value) return
  e.stopPropagation()
  e.preventDefault()
  toggleSel(item.id)
}
// 删掉的阵容从选择里去掉
watch(list, (l) => {
  const ids = new Set(l.map((x) => x.id))
  if ([...selected.value].some((id) => !ids.has(id)))
    selected.value = new Set([...selected.value].filter((id) => ids.has(id)))
})

const confirmShow = ref(false)
const confirmMode = ref<'selected' | 'all'>('selected')
const stopAuto = ref(false)
const deleting = ref(false)
const confirmCount = computed(() =>
  confirmMode.value === 'all' ? list.value.length : selected.value.size
)
const askDelete = (mode: 'selected' | 'all') => {
  confirmMode.value = mode
  stopAuto.value = false
  confirmShow.value = true
}
const doDelete = async () => {
  if (deleting.value) return
  deleting.value = true
  try {
    const n =
      confirmMode.value === 'all' ? await clearAll() : await removeMany([...selected.value])
    if (confirmMode.value === 'all' && stopAuto.value) setAutoSync(false)
    if (editingId.value && !list.value.some((x) => x.id === editingId.value)) resetForm()
    message.success(
      `已删除 ${n} 套` + (confirmMode.value === 'all' && stopAuto.value ? '，合集自动导入已停止' : '')
    )
    confirmShow.value = false
    exitBatch()
  } finally {
    deleting.value = false
  }
}

// HTML5 拖动排序（只在「手动排序」且不在批量模式时）
const canDrag = computed(() => sort.value === 'manual' && !batch.value)
const dragId = ref<string | null>(null)
const dragOverId = ref<string | null>(null)
const onDragStart = (e: DragEvent, item: MyLineup) => {
  if (!canDrag.value) return
  dragId.value = item.id
  e.dataTransfer?.setData('text/x-haru-lineup', item.id)
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}
const onDragOver = (e: DragEvent, item: MyLineup) => {
  if (!dragId.value || dragId.value === item.id) return
  e.preventDefault()
  dragOverId.value = item.id
}
const onDrop = (e: DragEvent, item: MyLineup) => {
  const from = dragId.value
  if (!from || from === item.id) return
  e.preventDefault()
  // 放在目标前面还是后面：看鼠标在目标卡片的左半还是右半
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const before = e.clientX < rect.left + rect.width / 2
  const ids = list.value.map((x) => x.id)
  if (moveInOrder(ids, from, item.id, before).join() !== ids.join()) reorder(from, item.id, before)
  onDragEnd()
}
const onDragEnd = () => {
  dragId.value = null
  dragOverId.value = null
}

const looseChess = computed(
  () => new Map(chess.value.map((c) => [normalizeCharacterId(c.heroId), c]))
)
const findChess = (id: string) => looseChess.value.get(normalizeCharacterId(id))

const form = reactive({ name: '', code: '', images: [] as string[] })
const editingId = ref<string | null>(null)
const saving = ref(false)
const codeError = computed(() => {
  if (!form.code.trim()) return ''
  try {
    decodeTeamCode(form.code)
    return ''
  } catch (e: any) {
    return e?.message ?? '阵容码格式不正确'
  }
})

const resetForm = () => {
  form.name = ''
  form.code = ''
  form.images = []
  editingId.value = null
  pendingMeta.value = null
}

const addFiles = async (files: Iterable<File>) => {
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue
    try {
      form.images.push(await compressImage(f))
    } catch {
      message.warning(`图片读取失败：${f.name}`)
    }
  }
}

const onPickFiles = async (e: Event) => {
  const input = e.target as HTMLInputElement
  if (input.files) await addFiles(Array.from(input.files))
  input.value = ''
}

const onPaste = async (e: ClipboardEvent) => {
  const files = Array.from(e.clipboardData?.files ?? [])
  if (files.length) {
    e.preventDefault()
    await addFiles(files)
    return
  }
  // 粘贴的是阵容码文本且焦点不在输入框：自动填进去
  const text = e.clipboardData?.getData('text')?.trim()
  const target = e.target as HTMLElement
  // 粘贴公众号文章链接（不在输入框里）：直接导入
  const wx = text ? (findWechatAlbumUrl(text) ?? findWechatUrl(text)) : null
  if (wx && !['INPUT', 'TEXTAREA'].includes(target?.tagName)) {
    e.preventDefault()
    wechatUrl.value = wx
    await importWechat()
    return
  }
  if (text && TEAM_CODE_RE.test(text) && !['INPUT', 'TEXTAREA'].includes(target?.tagName)) {
    e.preventDefault()
    wechatUrl.value = text
    await importWechat()
  }
}

// ---- 公众号文章导入 / 合集（逻辑在 use-wechat-collections.ts，阵容页「获取最新」共用） ----
const wechatUrl = ref('')
const importing = ref(false)
const importedNote = ref('')
const {
  sources,
  saveSources,
  openedKey,
  loadingSource,
  sourceError,
  sourceNeedVerify,
  showAllTiers,
  noCode,
  failed,
  job,
  verifying,
  verifyOpened,
  autoSync,
  autoSyncing,
  lastAutoAt,
  readArticle,
  openExternal,
  openVerify,
  hasArticle,
  isKnownTooOld,
  isAlbumSource,
  countFrom,
  addSourceUrl,
  removeSource,
  loadSource,
  toggleSource,
  replaceSourceUrl,
  verifySource,
  fetchItems,
  fetchGroup,
  stopJob,
  verifyAndResume,
  runAutoSync,
  setAutoSync,
  isRetired
} = useWechatCollections()

const canFetch = (url: string) => !hasArticle(url) && !isKnownTooOld(articleKey(url))

// 超出「只收近 N 天」的旧阵容放在折叠的「较早」里（不自动删除）
const showOlder = ref(false)
const sections = computed(() => {
  const days = lineupMaxAge.value
  const recent: MyLineup[] = []
  const older: MyLineup[] = []
  for (const x of list.value) {
    ;(x.pinned || isWithinMaxAge(x.publishedAt ?? x.createdAt, days) ? recent : older).push(x)
  }
  return [
    { key: 'recent', items: recent, groups: groupSame(recent) },
    ...(older.length ? [{ key: 'older', items: older, groups: groupSame(older) }] : [])
  ]
})

/**
 * 相同阵容码折叠（设置 → 云顶 → 相同阵容码自动折叠）：同一阵容码从不同公众号 / 合集导入的只显示一张，
 * 置顶 → 档位高 → 发布新 的那张在前，其它在「另有 N 个相同阵容码」里。批量模式下不折叠（方便逐个删除）。
 */
const tierScore = (t?: string) => {
  const m = /^(S{1,3}|A|B|C)/.exec((t ?? '').toUpperCase())
  return m ? ({ SSS: 6, SS: 5, S: 4, A: 3, B: 2, C: 1 } as Record<string, number>)[m[1]] : 0
}
const groupSame = (items: MyLineup[]) =>
  collapseSameCode.value && !batch.value
    ? groupLineupsByCode(items, {
        keys: (x) => ({ code: x.code, heroIds: x.heroIds }),
        rating: (x) => (x.pinned ? 100 : 0) + tierScore(x.tier),
        time: (x) => x.publishedAt ?? x.createdAt
      })
    : items.map((x) => ({ best: x, others: [] as MyLineup[], key: x.id }))
const openSame = reactive(new Set<string>())
const sameCodeItems = (others: MyLineup[]): SameCodeItem[] =>
  others.map((o) => ({
    key: o.id,
    name: o.name,
    quality: o.tier,
    author: o.author || (o.articleKey ? '公众号文章' : '手动添加'),
    at: o.publishedAt ?? o.createdAt,
    atLabel: o.publishedAt ? '' : '添加于',
    url: o.articleUrl
  }))

/** 单篇导入：表单保存时带上来源 */
const pendingMeta = ref<ReturnType<typeof articleMeta> | null>(null)

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60_000)
  return m < 1 ? '刚刚' : m < 60 ? `${m} 分钟前` : `${Math.round(m / 60)} 小时前`
}

const runAutoSyncNow = async () => {
  const r = await runAutoSync(true)
  if (r.busy || r.added) return
  message.info(r.needVerify ? '微信要求验证，打开合集点「去验证」' : '合集没有新阵容')
}

// 换地址
const editingSource = ref<string | null>(null)
const editUrl = ref('')
const startEditSource = (src: WechatSource) => {
  editingSource.value = srcKey(src)
  editUrl.value = src.url
}
const saveSourceUrl = async (src: WechatSource) => {
  editingSource.value = null
  await replaceSourceUrl(src, editUrl.value)
}


// 一个输入框：单篇（一篇一套阵容）、合集（汇总文章，链着很多篇单篇）、阵容码，读到内容后自动分辨

const TEAM_CODE_RE = /0[0-9a-f]{20,}TFTSet\d+/i

const importWechat = async () => {
  const raw = wechatUrl.value.trim()
  if (!raw || importing.value) return
  // 公众号合集（专辑）链接：加进合集列表，读最新文章
  const albumUrl = findWechatAlbumUrl(raw)
  if (albumUrl) {
    importing.value = true
    try {
      const src = addSourceUrl(albumUrl)
      openedKey.value = srcKey(src)
      showAllTiers.value = false
      wechatUrl.value = ''
      await loadSource(src, true)
      if (!sourceError.value) message.info(`认出是公众号合集：${src.name || '已加进合集列表'}`)
    } finally {
      importing.value = false
    }
    return
  }
  const wx = findWechatUrl(raw)
  // 不是公众号链接：看看是不是阵容码（可以夹在一段文字里）
  if (!wx) {
    const code = TEAM_CODE_RE.exec(raw)?.[0]
    if (!code) {
      message.warning('没认出来：请粘贴公众号文章链接或阵容码')
      return
    }
    try {
      decodeTeamCode(code)
    } catch {
      message.warning('阵容码格式不对')
      return
    }
    if (list.value.some((x) => x.code.trim() === code)) {
      importedNote.value = '这套阵容已经在我的阵容里了'
      wechatUrl.value = ''
      return
    }
    form.code = code
    if (!form.name.trim()) form.name = raw.replace(code, '').replace(/[\s:：]+/g, ' ').trim().slice(0, 40)
    await submit()
    importedNote.value = '已按阵容码添加'
    wechatUrl.value = ''
    return
  }
  const url = wx
  importing.value = true
  importedNote.value = ''
  try {
    const a = await readArticle(url)
    const isCollection = !a.code && a.links.length > 1
    if (isCollection) {
      message.info(`认出是汇总文章：${a.title || '已加进合集列表'}`)
      // 汇总文章：加进列表并展开，由用户点「获取」；它属于公众号合集（专辑）时升级成合集，读最新文章
      const src = addSourceUrl(url, a.title)
      if (a.albums?.length) {
        openedKey.value = srcKey(src)
        showAllTiers.value = false
        wechatUrl.value = ''
        await loadSource(src, true)
        return
      }
      src.name = a.title || src.name
      src.groups = wechatTierGroups(a)
      src.lastAt = Date.now()
      saveSources()
      openedKey.value = srcKey(src)
      showAllTiers.value = false
      wechatUrl.value = ''
      return
    }
    if (articleTooOld(a.publishedAt)) {
      importedNote.value = `${a.title}：${tooOldNote(a.publishedAt!)}`
      wechatUrl.value = ''
      return
    }
    const images = await toImages(a)
    pendingMeta.value = articleMeta(a)
    form.name = a.title.slice(0, 40)
    form.code = a.code
    form.images = images
    if (a.code && !codeError.value) {
      if (list.value.some((x) => x.code.trim() === a.code)) {
        importedNote.value = `这套阵容已经在我的阵容里了：${a.title}`
        resetForm()
      } else {
        await submit()
        importedNote.value = `已导入：${a.title}（${images.length} 张图）`
      }
      wechatUrl.value = ''
    } else {
      importedNote.value = `文章里没找到电脑端阵容码，${images.length} 张图已放进表单，补上阵容码后保存`
    }
  } catch (e: any) {
    if (isNeedVerify(e)) {
      // 1.6.97：不在应用里开验证窗口，在浏览器打开原文，用户处理后再点「导入」
      importedNote.value = (await openVerify(url))
        ? '微信要求验证：已在浏览器打开原文，放行后再点一次导入'
        : '微信要求验证：请稍后再导入'
    } else message.warning(`导入失败：${e?.message ?? e}`)
  } finally {
    importing.value = false
  }
}

const submit = async () => {
  if (codeError.value) return
  saving.value = true
  try {
    await ensureTeamPlanner()
    undismissLineup({ code: form.code })
    await save({
      id: editingId.value ?? undefined,
      name: form.name,
      code: form.code,
      images: form.images,
      ...(editingId.value ? {} : (pendingMeta.value ?? {}))
    })
    pendingMeta.value = null
    message.success('已保存')
    resetForm()
  } catch (e: any) {
    message.warning(`保存失败：${e?.message ?? e}`)
  } finally {
    saving.value = false
  }
}

const edit = (item: MyLineup) => {
  editingId.value = item.id
  form.name = item.name
  form.code = item.code
  form.images = [...item.images]
}

const remove = async (id: string) => {
  await removeItem(id)
  if (editingId.value === id) resetForm()
}

const use = async (item: MyLineup) => {
  try {
    await navigator.clipboard.writeText(item.code)
    await markUsed(item)
    return true
  } catch (e: any) {
    message.warning(`复制失败：${e?.message ?? e}`)
    return null
  }
}

// 全屏播放
const viewer = ref<{ item: MyLineup } | null>(null)
const viewerShow = computed({
  get: () => !!viewer.value,
  set: (v: boolean) => {
    if (!v) viewer.value = null
  }
})
const play = (item: MyLineup) => {
  viewer.value = { item }
}

watch(teamPlanner, (tp) => tp && backfillHeroes())
onMounted(async () => {
  load()
  await ensureLoaded()
  ensureTeamPlanner().then(() => backfillHeroes())
  void runAutoSync()
})
</script>

<style scoped>
.job {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 6px 0;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(214, 178, 94, 0.08);
  font-size: 12px;
}
.job__text {
  flex-shrink: 0;
  max-width: 50%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.job__bar {
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.job__bar i {
  display: block;
  height: 100%;
  background: var(--la-gold-2);
  transition: width 0.3s;
}
.src__toggle {
  width: 18px;
  border: 0;
  background: transparent;
  color: var(--la-dim);
  cursor: pointer;
}
.sources__name {
  cursor: pointer;
}
.src__body {
  margin: 4px 0 8px 22px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.tier {
  border: 1px solid var(--la-line);
  border-radius: 8px;
  padding: 6px 8px;
}
.tier__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.tier__label {
  font-weight: 800;
  font-size: 12px;
  color: var(--la-dim);
}
.tier__label.is-top {
  color: var(--la-gold-2);
}
.tier__item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 0;
  font-size: 12px;
}
.tier__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.state {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--la-dim);
}
.state--ok {
  color: var(--la-teal);
}
.state--bad {
  color: var(--la-red);
}
.pin-mark,
.retired {
  color: #f0b4b4 !important;
  background: rgba(232, 90, 90, 0.18) !important;
}
.tier-mark {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
  background: rgba(214, 178, 94, 0.16);
  color: var(--la-gold-2);
}
.tier-mark {
  background: rgba(60, 200, 160, 0.14);
  color: var(--la-teal);
}
.thumb {
  position: relative;
  width: 72px;
  height: 48px;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid var(--la-gold-border);
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.thumb__del {
  position: absolute;
  top: 0;
  right: 0;
  width: 18px;
  height: 18px;
  line-height: 16px;
  font-size: 14px;
  background: rgba(0, 0, 0, 0.7);
  color: #fff;
  border-bottom-left-radius: 6px;
}
.thumb--add {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  cursor: pointer;
  color: var(--la-gold-1);
  border-style: dashed;
  transition: background-color 0.2s;
}
.thumb--add:hover {
  background: rgba(200, 170, 110, 0.08);
}
.cover {
  position: relative;
  height: 150px;
  cursor: pointer;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.cover--empty {
  cursor: default;
}
.cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s ease;
}
.cover:hover img {
  transform: scale(1.04);
}
.cover__count {
  position: absolute;
  top: 6px;
  right: 6px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  background: rgba(0, 0, 0, 0.6);
}
.cover__play {
  position: absolute;
  inset: auto 0 0 0;
  padding: 6px;
  text-align: center;
  font-size: 12px;
  color: var(--la-gold-1);
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.75));
  opacity: 0;
  transition: opacity 0.2s;
}
.cover:hover .cover__play {
  opacity: 1;
}
.batch-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.is-batch {
  cursor: pointer;
}
.is-picked {
  outline: 1px solid var(--la-gold-2);
  outline-offset: -1px;
  box-shadow: 0 0 0 3px rgba(214, 178, 94, 0.15);
}
.is-drag-over {
  outline: 1px dashed var(--la-gold-2);
  outline-offset: 2px;
}
.is-dragging {
  opacity: 0.45;
}
.pick {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 3;
  width: 20px;
  height: 20px;
  border: 1px solid rgba(214, 178, 94, 0.7);
  border-radius: 5px;
  background: rgba(10, 12, 16, 0.75);
  color: #1a1408;
  font-size: 13px;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
}
.pick.is-on {
  background: var(--la-gold-2);
}
.older-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 16px 0 8px;
  border: 0;
  background: transparent;
  color: var(--la-gold-1);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.sources {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--la-line);
  background: rgba(255, 255, 255, 0.02);
}
.sources__head,
.sources__row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sources__name {
  max-width: 420px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 13px;
}
</style>
<style scoped>
.cf-head {
  font-size: 15px;
}
.cf-body {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 6px 2px 2px;
}
.cf-warn {
  width: 44px;
  height: 40px;
  flex-shrink: 0;
}
.cf-text {
  min-width: 0;
}
.cf-title {
  font-size: 15px;
  font-weight: 700;
  color: #f3e3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cf-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--la-text-2);
  white-space: nowrap;
}
.cf-note {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(200, 170, 110, 0.14);
  font-size: 12px;
  line-height: 1.6;
  color: var(--la-text-3);
}
.cf-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 14px;
}
</style>
