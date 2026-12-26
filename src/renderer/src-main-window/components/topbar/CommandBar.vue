<template>
  <!-- 1.6.63：顶栏常驻命令栏。输入英雄名直达出装、「名字#编号」查战绩、开关自动接受、跳转页面；快捷键可在设置里改 -->
  <div ref="rootEl" class="cmdbar" :class="{ 'is-open': open }">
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
      @focus="open = true"
      @keydown="onKeydown"
    />
    <kbd v-if="hotkey && !open" class="cmdbar__kbd">{{ hotkey }}</kbd>

    <div v-if="open && list.length" class="cmdbar__pop" @mousedown.prevent>
      <template v-for="(c, i) in list" :key="c.id">
        <div v-if="i === 0 || list[i - 1].group !== c.group" class="cmdbar__group">
          // {{ c.group }}
        </div>
        <button
          type="button"
          class="cmdbar__item"
          :class="{ 'is-active': i === active }"
          @mouseenter="active = i"
          @click="run(c)"
        >
          <span class="cmdbar__title">{{ c.title }}</span>
          <small v-if="c.hint" class="cmdbar__hint">{{ c.hint }}</small>
        </button>
      </template>
      <div class="cmdbar__foot">↑↓ 选择 · Enter 执行 · Esc 关闭</div>
    </div>
    <div v-else-if="open && query.trim()" class="cmdbar__pop cmdbar__empty" @mousedown.prevent>
      没有匹配的命令。查战绩请输入「名字#编号」
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  type CommandItem,
  asSummonerQuery,
  filterCommands,
  matchHotkey
} from '@shared/haru/command-bar'
import { onClickOutside, useEventListener } from '@vueuse/core'
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  commands: CommandItem[]
  hotkey: string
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

const placeholder = computed(() =>
  props.allowSummoner ? '英雄出装 / 名字#编号 / 自动接受 / 设置…' : '英雄出装 / 自动接受 / 设置…'
)

const list = computed<CommandItem[]>(() => {
  const out = filterCommands(props.commands, query.value)
  const s = props.allowSummoner ? asSummonerQuery(query.value) : null
  return s
    ? [{ id: 'summoner', group: '召唤师', title: `查战绩：${s}`, hint: 'Enter' }, ...out]
    : out
})

watch(list, () => (active.value = 0))

const close = () => {
  open.value = false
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
  if (open.value) {
    open.value = false
    query.value = ''
  }
})

// 主窗口内按快捷键聚焦（输入框、文本框里打字时不抢）
useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  if (!props.hotkey || !matchHotkey(props.hotkey, e)) return
  const t = e.target as HTMLElement | null
  if (
    t &&
    t !== inputEl.value &&
    (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
  )
    return
  e.preventDefault()
  inputEl.value?.focus()
  inputEl.value?.select()
})

defineExpose({ focus: () => inputEl.value?.focus() })
</script>

<style scoped>
.cmdbar {
  position: relative;
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 1;
  min-width: 140px;
  width: 300px;
  height: 28px;
  padding: 0 10px 0 12px;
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
.cmdbar__kbd {
  flex-shrink: 0;
  padding: 0 5px;
  border: 1px solid var(--la-line);
  border-radius: 4px;
  font-family: Consolas, 'Cascadia Mono', monospace;
  font-size: 10px;
  line-height: 16px;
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
