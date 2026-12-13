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
              :placeholder="
                importMode === 'collection'
                  ? '粘贴合集文章链接（一篇里链着很多阵容的那种），导入里面全部阵容并加进来源'
                  : '粘贴单篇阵容文章链接，导入它的阵容码和一图'
              "
              class="min-w-[280px] flex-1"
              @keyup.enter="importWechat()"
            />
            <NRadioGroup v-model:value="importMode" size="small">
              <NRadioButton value="single">单篇阵容</NRadioButton>
              <NRadioButton value="collection">合集</NRadioButton>
            </NRadioGroup>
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
              <span class="text-xs font-bold">合集来源</span>
              <span class="la-meta text-xs">点「更新」把汇总里新出的阵容码和一图导进来，已导入的自动跳过</span>
              <span class="flex-1" />
              <NButton size="tiny" secondary :loading="importing" @click="updateAllSources">
                全部更新
              </NButton>
            </div>
            <div v-for="(src, i) in sources" :key="src.url" class="sources__row">
              <span class="sources__name" :title="src.url">{{ src.name || src.url }}</span>
              <span v-if="src.lastAt" class="la-meta text-xs">
                {{ new Date(src.lastAt).toLocaleDateString() }} 更新过
              </span>
              <span class="flex-1" />
              <NButton size="tiny" quaternary :disabled="importing" @click="updateSource(src)">
                更新
              </NButton>
              <NButton size="tiny" quaternary :disabled="importing" @click="removeSource(i)">
                移除
              </NButton>
            </div>
            <div class="sources__row">
              <NInput
                v-model:value="newSource"
                size="tiny"
                placeholder="添加汇总文章链接"
                class="flex-1"
                @keyup.enter="addSource"
              />
              <NButton size="tiny" secondary :disabled="!newSource.trim()" @click="addSource">
                添加
              </NButton>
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
                <span class="flex-1 truncate font-bold" :title="item.name">{{ item.name }}</span>
                <CopyButton label="使用" :action="() => use(item)" />
                <OverlayButton :title="item.name" :hero-ids="item.heroIds" :images="item.images" />
              </div>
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

    <Teleport to="body">
      <Transition name="la-fade">
        <div
          v-if="viewer"
          class="viewer"
          @click.self="viewer = null"
          @keydown="onKey"
          tabindex="0"
          ref="viewerEl"
        >
          <Transition name="la-slide" mode="out-in">
            <img :key="viewer.index" :src="viewer.item.images[viewer.index]" class="viewer__img" />
          </Transition>
          <div class="viewer__bar">
            <span class="font-bold">{{ viewer.item.name }}</span>
            <span class="la-meta">{{ viewer.index + 1 }} / {{ viewer.item.images.length }}</span>
            <NButton size="tiny" secondary @click="step(-1)">上一张</NButton>
            <NButton size="tiny" secondary @click="toggleAuto">{{
              autoTimer ? '暂停' : '自动播放'
            }}</NButton>
            <NButton size="tiny" secondary @click="step(1)">下一张</NButton>
            <CopyButton label="使用阵容码" :action="() => use(viewer!.item)" />
            <NButton size="tiny" quaternary @click="viewer = null">关闭</NButton>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { decodeTeamCode, normalizeCharacterId } from '@shared/tft/team-code'
import {
  NButton,
  NEmpty,
  NInput,
  NPopconfirm,
  NRadioButton,
  NRadioGroup,
  NScrollbar,
  useMessage
} from 'naive-ui'
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import OverlayButton from './OverlayButton.vue'
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { HARU_NEWS_NAMESPACE } from '@shared/haru/news'
import { type WechatArticle, findWechatUrl, wechatArticleKey } from '@shared/haru/wechat'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { type MyLineup, compressImage, useMyLineups } from './use-my-lineups'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const message = useMessage()
const { chess, load, teamPlanner } = useTftData()
const { ensureTeamPlanner } = useTeamCode()
const { list, ensureLoaded, save, remove: removeItem, markUsed, backfillHeroes } = useMyLineups()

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
  if (text && !['INPUT', 'TEXTAREA'].includes(target?.tagName)) {
    try {
      decodeTeamCode(text)
      form.code = text
    } catch {
      // 不是阵容码
    }
  }
}

// ---- 公众号文章导入 ----
const ipc = useInstance(AkariIpcRenderer)
const wechatUrl = ref('')
const importing = ref(false)
const importedNote = ref('')

const dataUrlToBlob = (dataUrl: string) => {
  const [head, b64] = dataUrl.split(',')
  const type = /data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg'
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type })
}

type ImportedArticle = WechatArticle & { images: string[]; failedImages: number }

const readArticle = (url: string) =>
  ipc.call<ImportedArticle>(HARU_NEWS_NAMESPACE, 'importWechatArticle', url)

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

// 已经处理过的文章（导入过或确认没有阵容码），下次更新直接跳过，不再请求微信
const IMPORTED_KEY = 'haru-wechat-imported-v1'
const importedKeys = new Set<string>(
  (() => {
    try {
      return JSON.parse(localStorage.getItem(IMPORTED_KEY) ?? '[]') as string[]
    } catch {
      return []
    }
  })()
)
const markImported = (key: string) => {
  importedKeys.add(key)
  localStorage.setItem(IMPORTED_KEY, JSON.stringify([...importedKeys].slice(-3000)))
}

/** 汇总文章：逐篇打开里面链接的阵容文章，有阵容码的直接存进我的阵容 */
const importIndex = async (index: ImportedArticle) => {
  await ensureTeamPlanner()
  const known = new Set(list.value.map((x) => x.code.trim()))
  let added = 0
  let skipped = 0
  let noCode = 0
  let failed = 0
  for (let i = 0; i < index.links.length; i++) {
    const link = index.links[i]
    const key = wechatArticleKey(link)
    if (importedKeys.has(key)) {
      skipped++
      continue
    }
    importedNote.value = `「${index.title}」：正在导入 ${i + 1} / ${index.links.length}…`
    try {
      const a = await readArticle(link)
      if (!a.code) {
        noCode++
      } else if (known.has(a.code)) {
        skipped++
      } else {
        const label = index.linkLabels[i]
        const name = label && label.length >= 2 ? `${label}｜${a.title}` : a.title
        await save({ name: name.slice(0, 40), code: a.code, images: await toImages(a) })
        known.add(a.code)
        added++
      }
      markImported(key)
    } catch (e: any) {
      failed++
      // 微信拦截时后面也会失败，直接停；下次更新从没导入的继续
      if (/验证|频繁/.test(e?.message ?? '')) {
        importedNote.value = `微信要求验证，已停在第 ${i + 1} 篇（已新增 ${added} 套）。再点更新会从这里继续`
        message.warning(importedNote.value)
        return added
      }
    }
    await sleep(1200 + Math.random() * 800) // 别太快，免得被微信拦
  }
  importedNote.value = [
    `「${index.title}」：新增 ${added} 套`,
    skipped ? `${skipped} 篇之前导入过` : '',
    noCode ? `${noCode} 篇没有阵容码` : '',
    failed ? `${failed} 篇打不开` : ''
  ]
    .filter(Boolean)
    .join(' · ')
  return added
}

// ---- 阵容来源（用户自己维护的汇总文章列表）----
interface WechatSource {
  url: string
  name: string
  lastAt?: number
}
const SOURCES_KEY = 'haru-wechat-sources-v1'
const DEFAULT_SOURCES: WechatSource[] = [
  { url: 'https://mp.weixin.qq.com/s/p_1kHS7P7cdWWNrMK6_0dA', name: '云顶S19最强阵容一图汇总' },
  { url: 'https://mp.weixin.qq.com/s/ZiUdfj2b5Q5DDC3FZbKaiA', name: '小鱼一图流 · S19铲榜' }
]
const sources = ref<WechatSource[]>(
  (() => {
    try {
      const raw = localStorage.getItem(SOURCES_KEY)
      return raw ? (JSON.parse(raw) as WechatSource[]) : DEFAULT_SOURCES.map((x) => ({ ...x }))
    } catch {
      return DEFAULT_SOURCES.map((x) => ({ ...x }))
    }
  })()
)
const saveSources = () => localStorage.setItem(SOURCES_KEY, JSON.stringify(sources.value))
const newSource = ref('')

const addSource = () => {
  const url = findWechatUrl(newSource.value)
  if (!url) {
    message.warning('不是公众号文章链接')
    return
  }
  if (sources.value.some((x) => wechatArticleKey(x.url) === wechatArticleKey(url))) {
    message.info('已经在列表里了')
  } else {
    sources.value.push({ url, name: '' })
    saveSources()
  }
  newSource.value = ''
}

const removeSource = (i: number) => {
  sources.value.splice(i, 1)
  saveSources()
}

const updateSource = async (src: WechatSource) => {
  if (importing.value) return 0
  importing.value = true
  try {
    const a = await readArticle(src.url)
    src.name = a.title || src.name
    let added = 0
    if (!a.code && a.links.length) added = await importIndex(a)
    else message.info('这篇是单篇阵容，不是合集，用上面「单篇阵容」导入')
    src.lastAt = Date.now()
    saveSources()
    return added
  } catch (e: any) {
    message.warning(`更新失败：${e?.message ?? e}`)
    return 0
  } finally {
    importing.value = false
  }
}

const updateAllSources = async () => {
  let total = 0
  for (const src of sources.value) total += await updateSource(src)
  message.success(`全部更新完成，新增 ${total} 套阵容`)
}

// 单篇 = 一篇文章一套阵容；合集 = 汇总文章，里面链着很多篇单篇
// 选错了也没关系：读到文章后按实际内容处理，并把开关拨到对的那边
const importMode = ref<'single' | 'collection'>('single')

const importWechat = async () => {
  const url = findWechatUrl(wechatUrl.value) ?? wechatUrl.value.trim()
  if (!url || importing.value) return
  importing.value = true
  importedNote.value = ''
  try {
    const a = await readArticle(url)
    const isCollection = !a.code && a.links.length > 1
    if (isCollection !== (importMode.value === 'collection')) {
      importMode.value = isCollection ? 'collection' : 'single'
      message.info(isCollection ? '这是合集文章，按合集导入' : '这是单篇阵容文章，按单篇导入')
    }
    if (isCollection) {
      const added = await importIndex(a)
      message.success(`新增 ${added} 套阵容`)
      // 汇总文章顺手加进来源列表，下次点「更新」就行
      if (!sources.value.some((x) => wechatArticleKey(x.url) === wechatArticleKey(url))) {
        sources.value.push({ url, name: a.title, lastAt: Date.now() })
        saveSources()
      }
      wechatUrl.value = ''
      return
    }
    const images = await toImages(a)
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
    message.warning(`导入失败：${e?.message ?? e}`)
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
      images: form.images
    })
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
const viewer = ref<{ item: MyLineup; index: number } | null>(null)
const viewerEl = ref<HTMLElement | null>(null)
const autoTimer = ref<number | null>(null)
const play = async (item: MyLineup) => {
  viewer.value = { item, index: 0 }
  await nextTick()
  viewerEl.value?.focus()
}
const step = (d: number) => {
  if (!viewer.value) return
  const n = viewer.value.item.images.length
  viewer.value = { ...viewer.value, index: (viewer.value.index + d + n) % n }
}
const stopAuto = () => {
  if (autoTimer.value) window.clearInterval(autoTimer.value)
  autoTimer.value = null
}
const toggleAuto = () => {
  if (autoTimer.value) stopAuto()
  else autoTimer.value = window.setInterval(() => step(1), 3000)
}
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowRight') step(1)
  else if (e.key === 'ArrowLeft') step(-1)
  else if (e.key === 'Escape') viewer.value = null
}
watch(viewer, (v) => !v && stopAuto())
onBeforeUnmount(stopAuto)

watch(teamPlanner, (tp) => tp && backfillHeroes())
onMounted(async () => {
  load()
  await ensureLoaded()
  ensureTeamPlanner().then(() => backfillHeroes())
})
</script>

<style scoped>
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
.viewer {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(5, 5, 8, 0.92);
  outline: none;
}
.viewer__img {
  max-width: 92vw;
  max-height: calc(100vh - 110px);
  border-radius: 8px;
  box-shadow:
    0 0 0 1px var(--la-gold-border),
    0 20px 60px rgba(0, 0, 0, 0.6);
}
.viewer__bar {
  margin-top: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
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
