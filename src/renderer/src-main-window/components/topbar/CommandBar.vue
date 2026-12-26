<template>
  <!-- 1.6.63：顶栏常驻命令栏。1.6.66：改成「功能下拉 + 英雄输入」组合：左边下拉放预设功能（开关 / 操作 / 跳转），右边输入框只搜英雄（「名字#编号」仍可查战绩） -->
  <div ref="rootEl" class="cmdbar" :class="{ 'is-open': open || menuOpen }">
    <button
      type="button"
      class="cmdbar__menu-btn"
      :class="{ 'is-on': menuOpen }"
      @click="toggleMenu"
    >
      功能
      <svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true">
        <path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.4" />
      </svg>
    </button>
    <span class="cmdbar__sep" />
    <svg class="cmdbar__icon" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
      <circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6" />
      <path d="M10.4 10.4 14 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
    </svg>
    <input
      ref="inputEl"
      v-model="query"
      class="cmdbar__input"
      :placeholder="placeholder"
      spellcheck="false"
      @focus="onFocus"
      @keydown="onKeydown"
    />

    <!-- 功能下拉 -->
    <div v-if="menuOpen" class="cmdbar__pop cmdbar__pop--menu" @mousedown.prevent>
      <template v-for="(c, i) in menuItems" :key="c.id">
        <div v-if="i === 0 || menuItems[i - 1].group !== c.group" class="cmdbar__group">
          // {{ c.group }}
        </div>
        <button type="button" class="cmdbar__item" @click="run(c)">
          <span class="cmdbar__title">{{ c.title }}</span>
          <small v-if="c.hint" class="cmdbar__hint">{{ c.hint }}</small>
        </button>
      </template>
    </div>

    <!-- 英雄搜索结果 -->
    <div v-else-if="open && list.length" class="cmdbar__pop" @mousedown.prevent>
      <button
        v-for="(c, i) in list"
        :key="c.id"
        type="button"
        class="cmdbar__item"
        :class="{ 'is-active': i === active }"
        @mouseenter="active = i"
        @click="run(c)"
      >
        <span class="cmdbar__title">{{ c.title }}</span>
        <small v-if="c.hint" class="cmdbar__hint">{{ c.hint }}</small>
      </button>
      <div class="cmdbar__foot">↑↓ 选择 · Enter 打开出装 · Esc 关闭</div>
    </div>
    <div v-else-if="open && query.trim()" class="cmdbar__pop cmdbar__empty" @mousedown.prevent>
      没有这个英雄{{ allowSummoner ? '。查战绩请输入「名字#编号」' : '' }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { type CommandItem, asSummonerQuery, filterCommands } from '@shared/haru/command-bar'
import { onClickOutside } from '@vueuse/core'
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  commands: CommandItem[]
  /** 主播模式下不提供召唤师搜索 */
  allowSummoner: boolean
}>()

const emits = defineEmits<{
  run: [id: string, query: string]
}>()

const rootEl = ref<HTMLElement>()
const inputEl = ref<HTMLInputElement>()
const query = ref('')
const open = ref(false)
const active = ref(0)

const menuOpen = ref(false)

const placeholder = computed(() =>
  props.allowSummoner ? '输入英雄名（或 名字#编号）' : '输入英雄名'
)

/** 下拉里的预设功能：除了英雄以外的全部命令，按分组原顺序 */
const menuItems = computed(() => props.commands.filter((c) => c.group !== '英雄'))
const champions = computed(() => props.commands.filter((c) => c.group === '英雄'))

const list = computed<CommandItem[]>(() => {
  if (!query.value.trim()) return []
  const out = filterCommands(champions.value, query.value).slice(0, 8)
  const s = props.allowSummoner ? asSummonerQuery(query.value) : null
  return s
    ? [{ id: 'summoner', group: '召唤师', title: `查战绩：${s}`, hint: 'Enter' }, ...out]
    : out
})

watch(list, () => (active.value = 0))

const toggleMenu = () => {
  menuOpen.value = !menuOpen.value
  if (menuOpen.value) open.value = false
}

const onFocus = () => {
  open.value = true
  menuOpen.value = false
}

const close = () => {
  open.value = false
  menuOpen.value = false
  query.value = ''
  inputEl.value?.blur()
}

const run = (c: CommandItem) => {
  const q = query.value.trim()
  close()
  emits('run', c.id, q)
}

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    active.value = (active.value + 1) % Math.max(1, list.value.length)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    active.value = (active.value - 1 + list.value.length) % Math.max(1, list.value.length)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const c = list.value[active.value]
    if (c) run(c)
  } else if (e.key === 'Escape') {
    e.preventDefault()
    close()
  }
}

onClickOutside(rootEl, () => {
  menuOpen.value = false
  if (open.value) {
    open.value = false
    query.value = ''
  }
})

defineExpose({ focus: () => inputEl.value?.focus() })
</script>

<style scoped>
.cmdbar {
  /* 1.6.66：顶栏整体是拖动区域，输入框必须排除，否则点上去是拖窗口、打不了字 */
  -webkit-app-region: no-drag;
  position: relative;
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 1;
  min-width: 140px;
  width: 300px;
  height: 28px;
  padding: 0 10px 0 4px;
  border: 1px solid var(--la-line);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--la-dim);
  font-size: 12px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    width 0.2s;
}
.cmdbar:hover {
  border-color: rgba(212, 175, 55, 0.4);
}
.cmdbar.is-open {
  width: 380px;
  border-color: rgba(63, 208, 194, 0.55);
  box-shadow: 0 0 14px rgba(63, 208, 194, 0.18);
}
.cmdbar__icon {
  flex-shrink: 0;
}
.cmdbar__menu-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  height: 22px;
  padding: 0 8px 0 10px;
  border: 0;
  border-radius: 11px;
  background: rgba(212, 175, 55, 0.1);
  color: #e9cf7f;
  font-size: 12px;
  cursor: pointer;
}
.cmdbar__menu-btn:hover,
.cmdbar__menu-btn.is-on {
  background: rgba(212, 175, 55, 0.22);
}
.cmdbar__sep {
  flex-shrink: 0;
  width: 1px;
  height: 14px;
  background: var(--la-line);
}
.cmdbar__pop--menu {
  max-height: 60vh;
  overflow-y: auto;
}
.cmdbar__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: 0;
  background: transparent;
  color: #e8edf5;
  font-size: 12px;
}
.cmdbar__input::placeholder {
  color: var(--la-dim);
}
.cmdbar__pop {
  position: absolute;
  z-index: 50;
  left: -1px;
  right: -1px;
  top: calc(100% + 6px);
  padding: 6px;
  border: 1px solid rgba(63, 208, 194, 0.35);
  background: rgba(6, 12, 18, 0.97);
  clip-path: polygon(
    10px 0,
    100% 0,
    100% calc(100% - 10px),
    calc(100% - 10px) 100%,
    0 100%,
    0 10px
  );
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5);
}
.cmdbar__group {
  padding: 6px 8px 3px;
  font-family: Consolas, 'Cascadia Mono', monospace;
  font-size: 10px;
  letter-spacing: 2px;
  color: rgba(92, 200, 255, 0.7);
}
.cmdbar__item {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 8px;
  padding: 6px 8px;
  border: 0;
  border-left: 2px solid transparent;
  background: transparent;
  color: #dfe6ee;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.cmdbar__item.is-active {
  border-left-color: var(--la-teal);
  background: rgba(63, 208, 194, 0.1);
  color: #fff;
}
.cmdbar__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.cmdbar__hint {
  flex-shrink: 0;
  color: var(--la-dim);
  font-size: 11px;
}
.cmdbar__foot {
  margin-top: 4px;
  padding: 6px 8px 2px;
  border-top: 1px dashed rgba(255, 255, 255, 0.08);
  font-size: 10px;
  color: var(--la-dim);
}
.cmdbar__empty {
  padding: 12px;
  font-size: 12px;
  color: var(--la-dim);
}
@media (max-width: 1180px) {
  .cmdbar {
    width: 180px;
  }
}
</style>
