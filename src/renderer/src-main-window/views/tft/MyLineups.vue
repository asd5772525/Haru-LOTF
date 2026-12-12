<template>
  <div class="h-full w-full" @paste="onPaste">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6">
        <div class="la-card mb-4 p-4">
          <div class="mb-2 text-sm font-bold text-[var(--la-gold-1)]">
            {{ editingId ? '编辑阵容' : '添加阵容' }}
          </div>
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
                <OverlayButton :title="item.name" :hero-ids="item.heroIds" />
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
import { NButton, NEmpty, NInput, NPopconfirm, NScrollbar, useMessage } from 'naive-ui'
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import OverlayButton from './OverlayButton.vue'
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
  if (text && !['INPUT', 'TEXTAREA'].includes(target?.tagName)) {
    try {
      decodeTeamCode(text)
      form.code = text
    } catch {
      // 不是阵容码
    }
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
</style>
