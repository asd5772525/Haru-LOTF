<template>
  <div class="h-full w-full" @paste="onPaste">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6">
        <div class="la-card mb-4 p-4">
          <div class="mb-2 text-sm font-bold text-[var(--la-gold-1)]">
            {{ editingId ? '编辑阵容' : '添加阵容' }}
          </div>
          <div v-if="!editingId" class="mb-3 flex flex-wrap items-center gap-2">
            <NInput
              v-model:value="wechatUrl"
              size="small"
              clearable
              placeholder="粘贴任意内容：公众号单篇 / 合集链接，或阵容码，自动识别"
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
              <span class="text-xs font-bold">合集</span>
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
              <NButton size="tiny" quaternary :disabled="autoSyncing || !!job" @click="runAutoSync(true)">
                立即更新
              </NButton>
              <NSwitch v-model:value="autoSync" size="small" />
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
                去验证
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
                  <span class="sources__name" :title="src.url" @click="toggleSource(src)">
                    {{ src.name || src.url }}
                  </span>
                  <span class="la-meta text-xs">已加入 {{ countFrom(src) }} 套</span>
                  <span class="flex-1" />
                  <NButton size="tiny" quaternary @click="openExternal(src.url)">原文</NButton>
                  <NButton size="tiny" quaternary @click="startEditSource(src)">换地址</NButton>
                  <NPopconfirm @positive-click="removeSource(src)">
                    <template #trigger><NButton size="tiny" quaternary>移除</NButton></template>
                    移除这个合集，并删除从它加入的 {{ countFrom(src) }} 套阵容？
                  </NPopconfirm>
                </template>
              </div>

              <div v-if="openedKey === srcKey(src)" class="src__body">
                <div v-if="loadingSource" class="la-meta text-xs">正在读取合集…</div>
                <div v-else-if="sourceError" class="text-xs text-red-400">
                  {{ sourceError }}
                  <NButton v-if="sourceNeedVerify" size="tiny" type="primary" :loading="verifying" @click="verifySource(src)">
                    去验证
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
                          :disabled="!!job || g.items.every((it) => hasArticle(it.url))"
                          @click="fetchGroup(src, g)"
                        >
                          获取本档（{{ g.items.filter((it) => !hasArticle(it.url)).length }}）
                        </NButton>
                      </div>
                      <div v-for="(it, k) in g.items" :key="it.url" class="tier__item">
                        <span class="tier__name" :title="it.url">{{ it.label || `第 ${k + 1} 篇` }}</span>
                        <span v-if="hasArticle(it.url)" class="state state--ok">已加入</span>
                        <span v-else-if="noCode.has(articleKey(it.url))" class="state">没有阵容码</span>
                        <span v-else-if="failed.has(articleKey(it.url))" class="state state--bad">失败</span>
                        <span class="flex-1" />
                        <NButton size="tiny" quaternary @click="openExternal(it.url)">打开</NButton>
                        <NButton
                          size="tiny"
                          secondary
                          :disabled="!!job || hasArticle(it.url)"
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

        <NEmpty v-if="!list.length" description="还没有保存的阵容" class="py-10" />

        <TransitionGroup
          name="la-list"
          tag="div"
          class="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3"
        >
          <div v-for="item in list" :key="item.id" class="la-card la-card--hover overflow-hidden">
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
                <NButton size="tiny" quaternary title="上移" @click="move(item, -1)">↑</NButton>
                <NButton size="tiny" quaternary title="下移" @click="move(item, 1)">↓</NButton>
                <NButton size="tiny" quaternary @click="edit(item)">编辑</NButton>
                <NPopconfirm @positive-click="remove(item.id)">
                  <template #trigger><NButton size="tiny" quaternary>删除</NButton></template>
                  删除这个阵容？
                </NPopconfirm>
              </div>
            </div>
          </div>
        </TransitionGroup>
      </div>
    </NScrollbar>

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
import { decodeTeamCode, normalizeCharacterId } from '@shared/tft/team-code'
import {
  NButton,
  NEmpty,
  NInput,
  NPopconfirm,
  NScrollbar,
  NSwitch,
  useMessage
} from 'naive-ui'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import ImageSlideshow from './ImageSlideshow.vue'
import LineupSourceLine from './LineupSourceLine.vue'
import OverlayButton from './OverlayButton.vue'
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { HARU_NEWS_NAMESPACE } from '@shared/haru/news'
import {
  type WechatArticle,
  type WechatTierGroup,
  findWechatUrl,
  wechatArticleKey,
  wechatTierGroups
} from '@shared/haru/wechat'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { type MyLineup, compressImage, dataUrlToBlob, useMyLineups } from './use-my-lineups'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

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
  removeWhere,
  decodeHeroes
} = useMyLineups()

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
  const wx = text ? findWechatUrl(text) : null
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

// ---- 公众号文章导入 ----
const ipc = useInstance(AkariIpcRenderer)
const wechatUrl = ref('')
const importing = ref(false)
const importedNote = ref('')


type ImportedArticle = WechatArticle & { images: string[]; failedImages: number }

const readArticle = (url: string) =>
  ipc.call<ImportedArticle>(HARU_NEWS_NAMESPACE, 'importWechatArticle', url)

/** 公众号文章的来源信息（存进我的阵容，卡片上显示来源和日期） */
const articleMeta = (a: ImportedArticle) => ({
  author: a.author || undefined,
  articleUrl: a.url || undefined,
  publishedAt: a.publishedAt ?? undefined
})
/** 单篇导入：表单保存时带上来源 */
const pendingMeta = ref<ReturnType<typeof articleMeta> | null>(null)

const toImages = async (a: ImportedArticle) => {
  const images: string[] = []
  for (const d of a.images) {
    try {
      images.push(await compressImage(dataUrlToBlob(d), 2000, 0.9))
    } catch {
      // 跳过读不了的图
    }
  }
  return images
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const articleKey = wechatArticleKey
const isNeedVerify = (e: any) => /NEED_VERIFY|验证/.test(e?.message ?? String(e))
const openExternal = (url: string) => void ipc.call(HARU_NEWS_NAMESPACE, 'openExternal', url)
const openVerify = (url: string) =>
  ipc.call<boolean>(HARU_NEWS_NAMESPACE, 'openWechatVerify', url)

// 合集里已经加过的文章（按文章 key 看我的阵容里有没有）
const articleKeysInList = computed(
  () => new Set(list.value.map((x) => x.articleKey).filter(Boolean) as string[])
)
const hasArticle = (url: string) => articleKeysInList.value.has(articleKey(url))
const noCode = reactive(new Set<string>())
const failed = reactive(new Set<string>())

// ---- 合集（用户自己维护的汇总文章列表）----
interface WechatSource {
  url: string
  name: string
  lastAt?: number
  /** 上次读到的档位分组（打开时先显示它，再后台刷新） */
  groups?: WechatTierGroup[]
}
const SOURCES_KEY = 'haru-wechat-sources-v2'
const DEFAULT_SOURCES: WechatSource[] = [
  { url: 'https://mp.weixin.qq.com/s/p_1kHS7P7cdWWNrMK6_0dA', name: '云顶S19最强阵容一图汇总' },
  { url: 'https://mp.weixin.qq.com/s/ZiUdfj2b5Q5DDC3FZbKaiA', name: '小鱼一图流 · S19铲榜' }
]
const sources = ref<WechatSource[]>(
  (() => {
    try {
      const raw =
        localStorage.getItem(SOURCES_KEY) ?? localStorage.getItem('haru-wechat-sources-v1')
      return raw ? (JSON.parse(raw) as WechatSource[]) : DEFAULT_SOURCES.map((x) => ({ ...x }))
    } catch {
      return DEFAULT_SOURCES.map((x) => ({ ...x }))
    }
  })()
)
const saveSources = () => localStorage.setItem(SOURCES_KEY, JSON.stringify(sources.value))
const srcKey = (src: WechatSource) => articleKey(src.url)
const countFrom = (src: WechatSource) => list.value.filter((x) => x.source === srcKey(src)).length

const addSourceUrl = (url: string, name = '') => {
  let src = sources.value.find((x) => srcKey(x) === articleKey(url))
  if (!src) {
    sources.value.push({ url, name })
    saveSources()
    src = sources.value[sources.value.length - 1]
  }
  return src
}

/** 删掉某个合集加进来的所有阵容 */
const clearBatch = async (key: string) => {
  const n = await removeWhere((x) => x.source === key)
  if (n) message.info(`已移除旧合集的 ${n} 套阵容`)
}

const removeSource = async (src: WechatSource) => {
  await clearBatch(srcKey(src))
  sources.value = sources.value.filter((x) => x !== src)
  if (openedKey.value === srcKey(src)) openedKey.value = null
  saveSources()
}

// 换地址：新合集替换旧的，旧合集加进来的阵容自动批量移除
const editingSource = ref<string | null>(null)
const editUrl = ref('')
const startEditSource = (src: WechatSource) => {
  editingSource.value = srcKey(src)
  editUrl.value = src.url
}
const saveSourceUrl = async (src: WechatSource) => {
  const url = findWechatUrl(editUrl.value)
  if (!url) {
    message.warning('不是公众号文章链接')
    return
  }
  editingSource.value = null
  if (articleKey(url) === srcKey(src)) return
  if (job.value) stopJob()
  const oldKey = srcKey(src)
  await clearBatch(oldKey)
  src.url = url
  src.name = ''
  src.groups = undefined
  src.lastAt = undefined
  saveSources()
  if (openedKey.value === oldKey) openedKey.value = null
  await toggleSource(src)
}

// 打开合集：读汇总文章，按档位分组
const openedKey = ref<string | null>(null)
const loadingSource = ref(false)
const sourceError = ref('')
const sourceNeedVerify = ref(false)
const showAllTiers = ref(false)

const loadSource = async (src: WechatSource, force = false) => {
  if (src.groups && !force) return
  loadingSource.value = true
  sourceError.value = ''
  sourceNeedVerify.value = false
  try {
    const a = await readArticle(src.url)
    if (a.code || !a.links.length) {
      sourceError.value = '这篇是单篇阵容，不是合集，用上面「单篇阵容」导入'
      return
    }
    src.name = a.title || src.name
    src.groups = wechatTierGroups(a)
    src.lastAt = Date.now()
    saveSources()
  } catch (e: any) {
    sourceNeedVerify.value = isNeedVerify(e)
    sourceError.value = sourceNeedVerify.value
      ? '微信要求验证'
      : `读取失败：${e?.message ?? e}`
  } finally {
    loadingSource.value = false
  }
}

const toggleSource = async (src: WechatSource) => {
  if (openedKey.value === srcKey(src)) {
    openedKey.value = null
    return
  }
  openedKey.value = srcKey(src)
  showAllTiers.value = false
  await loadSource(src)
}

const verifying = ref(false)
const verifySource = async (src: WechatSource) => {
  verifying.value = true
  try {
    if (await openVerify(src.url)) await loadSource(src, true)
  } finally {
    verifying.value = false
  }
}

// ---- 获取任务：逐篇读取，可中断；遇到验证暂停，点「去验证」后接着来 ----
interface FetchTask {
  url: string
  label: string
  tier: string
  source: string
}
const job = ref<{
  tasks: FetchTask[]
  done: number
  total: number
  current: string
  needVerify: boolean
  added: number
  stopped: boolean
} | null>(null)

const runJob = async () => {
  const j = job.value
  if (!j) return
  await ensureTeamPlanner()
  const known = new Set(list.value.map((x) => x.code.trim()))
  while (j.done < j.total) {
    if (j.stopped || job.value !== j) return
    const t = j.tasks[j.done]
    const key = articleKey(t.url)
    j.current = t.label || `第 ${j.done + 1} 篇`
    if (!hasArticle(t.url)) {
      try {
        const a = await readArticle(t.url)
        if (j.stopped) return
        failed.delete(key)
        if (!a.code) {
          noCode.add(key)
        } else if (known.has(a.code)) {
          // 同一套阵容已经手动加过：补上来源，算作已加入
          const same = list.value.find((x) => x.code.trim() === a.code)
          if (same && !same.articleKey)
            await save({ ...same, source: t.source, articleKey: key, tier: t.tier, ...articleMeta(a) })
        } else {
          const name = t.label && t.label.length >= 2 ? `${t.label}｜${a.title}` : a.title
          await save({
            name: name.slice(0, 40),
            code: a.code,
            images: await toImages(a),
            source: t.source,
            articleKey: key,
            tier: t.tier,
            ...articleMeta(a)
          })
          known.add(a.code)
          j.added++
        }
      } catch (e: any) {
        if (isNeedVerify(e)) {
          j.needVerify = true
          return // 等用户点「去验证」
        }
        failed.add(key)
      }
      if (j.done + 1 < j.total) await sleep(1200 + Math.random() * 800) // 别太快，免得被微信拦
    }
    j.done++
  }
  if (job.value === j) {
    message.success(`获取完成，新增 ${j.added} 套阵容`)
    job.value = null
  }
}

const fetchItems = (src: WechatSource, tier: string, items: { url: string; label: string }[]) => {
  if (job.value) return
  const tasks = items
    .filter((it) => !hasArticle(it.url))
    .map((it) => ({ url: it.url, label: it.label, tier, source: srcKey(src) }))
  if (!tasks.length) return
  tasks.forEach((t) => noCode.delete(articleKey(t.url)))
  job.value = {
    tasks,
    done: 0,
    total: tasks.length,
    current: '',
    needVerify: false,
    added: 0,
    stopped: false
  }
  void runJob()
}
const fetchGroup = (src: WechatSource, g: WechatTierGroup) => fetchItems(src, g.label, g.items)

const stopJob = () => {
  if (!job.value) return
  job.value.stopped = true
  message.info(`已中断，新增 ${job.value.added} 套`)
  job.value = null
}

const verifyAndResume = async () => {
  const j = job.value
  if (!j) return
  verifying.value = true
  try {
    const ok = await openVerify(j.tasks[j.done].url)
    if (!ok) {
      message.warning('验证没有完成，可以再点「去验证」')
      return
    }
    j.needVerify = false
    void runJob()
  } finally {
    verifying.value = false
  }
}
onBeforeUnmount(() => job.value && (job.value.stopped = true))

// ---- 自动更新：打开「我的阵容」和之后每 3 小时，重读合集，把最高档位里新出的阵容码自动加进来 ----
const AUTO_KEY = 'haru-wechat-auto-v1'
const AUTO_AT_KEY = 'haru-wechat-auto-at-v1'
const AUTO_EVERY = 3 * 3600_000
const autoSync = ref(localStorage.getItem(AUTO_KEY) !== '0')
watch(autoSync, (v) => {
  localStorage.setItem(AUTO_KEY, v ? '1' : '0')
  if (v) void runAutoSync()
})
const autoSyncing = ref(false)
const lastAutoAt = ref(Number(localStorage.getItem(AUTO_AT_KEY) || 0))
const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60_000)
  return m < 1 ? '刚刚' : m < 60 ? `${m} 分钟前` : `${Math.round(m / 60)} 小时前`
}

const runAutoSync = async (force = false) => {
  if ((!autoSync.value && !force) || autoSyncing.value || job.value) return
  if (!force && Date.now() - lastAutoAt.value < AUTO_EVERY) return
  autoSyncing.value = true
  try {
    const tasks: FetchTask[] = []
    for (const src of sources.value) {
      await loadSource(src, true)
      if (sourceNeedVerify.value) break // 微信要验证：停下，等用户点「去验证」
      const groups = src.groups ?? []
      const tops = groups.some((g) => g.top) ? groups.filter((g) => g.top) : groups.slice(0, 1)
      for (const g of tops) {
        for (const it of g.items) {
          if (hasArticle(it.url) || noCode.has(articleKey(it.url))) continue
          if (tasks.some((t) => articleKey(t.url) === articleKey(it.url))) continue
          tasks.push({ url: it.url, label: it.label, tier: g.label, source: srcKey(src) })
        }
      }
      await sleep(800)
    }
    lastAutoAt.value = Date.now()
    localStorage.setItem(AUTO_AT_KEY, String(lastAutoAt.value))
    if (tasks.length && !job.value) {
      job.value = {
        tasks,
        done: 0,
        total: tasks.length,
        current: '',
        needVerify: false,
        added: 0,
        stopped: false
      }
      void runJob()
    } else if (force) {
      message.info(sourceNeedVerify.value ? '微信要求验证，打开合集点「去验证」' : '合集没有新阵容')
    }
  } finally {
    autoSyncing.value = false
  }
}
const autoInterval = window.setInterval(() => void runAutoSync(), 10 * 60_000)
onBeforeUnmount(() => window.clearInterval(autoInterval))

/** 合集里已经找不到的文章 = 作者撤下或换掉了 */
const liveArticleKeys = computed(() => {
  const m = new Map<string, Set<string>>()
  for (const src of sources.value) {
    if (!src.groups) continue
    m.set(srcKey(src), new Set(src.groups.flatMap((g) => g.items.map((it) => articleKey(it.url)))))
  }
  return m
})
const isRetired = (item: MyLineup) => {
  if (!item.source || !item.articleKey) return false
  const live = liveArticleKeys.value.get(item.source)
  return !!live && !live.has(item.articleKey)
}

// 一个输入框：单篇（一篇一套阵容）、合集（汇总文章，链着很多篇单篇）、阵容码，读到内容后自动分辨

const TEAM_CODE_RE = /0[0-9a-f]{20,}TFTSet\d+/i

const importWechat = async () => {
  const raw = wechatUrl.value.trim()
  if (!raw || importing.value) return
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
      message.info(`认出是合集：${a.title || '已加进合集列表'}`)
      // 合集：加进列表并展开，由用户点「获取」
      const src = addSourceUrl(url, a.title)
      src.name = a.title || src.name
      src.groups = wechatTierGroups(a)
      src.lastAt = Date.now()
      saveSources()
      openedKey.value = srcKey(src)
      showAllTiers.value = false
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
      importedNote.value = '微信要求验证，验证窗口已打开，完成后会自动导入'
      if (await openVerify(url)) {
        importing.value = false
        return importWechat()
      }
      importedNote.value = '验证没有完成'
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
  font-size: 11px;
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
  font-size: 11px;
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
  background: rgba(212, 175, 55, 0.08);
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
  font-size: 11px;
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
  font-size: 12.5px;
}
</style>
