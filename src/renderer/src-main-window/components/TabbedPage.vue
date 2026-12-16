<template>
  <div class="flex h-full flex-col">
    <div class="tabbed-header flex items-end px-6">
      <div v-if="!hideTitle" class="tabbed-title mr-6 mb-1 flex shrink-0 items-center gap-2">
        <NIcon class="text-2xl" :component="icon" />
        <span class="text-base font-bold">{{ title }}</span>
      </div>
      <!-- 分组标签：组名 + 组内标签，组之间有分隔 -->
      <div v-if="groups" class="tab-groups">
        <div v-for="(g, gi) in groups" :key="g.name" class="tab-group">
          <span v-if="gi" class="tab-group__sep" />
          <span class="tab-group__name">{{ g.name }}</span>
          <button
            v-for="tab in g.tabs"
            :key="tab.key"
            class="tab-group__tab"
            :class="{ 'is-active': currentTab === tab.key }"
            @click="currentTab = tab.key"
          >
            <NIcon class="text-base" :component="tab.icon" />
            <span>{{ tab.name }}</span>
          </button>
        </div>
      </div>
      <NTabs
        v-else
        v-model:value="currentTab"
        :theme-overrides="{
          tabGapMediumBar: '16px',
          tabFontWeight: '600',
          tabFontWeightActive: '600',
          tabFontSizeMedium: '13px',
          tabTextColorBar: '#9a9480',
          tabTextColorHoverBar: '#e9d39a',
          tabTextColorActiveBar: '#f1dc9a',
          barColor: '#d4af37',
          tabBorderColor: 'transparent'
        }"
        size="medium"
      >
        <NTab v-for="tab in tabs" :key="tab.key" :name="tab.key" :tab="tab.name">
          <div class="flex items-center gap-1">
            <NIcon class="text-base" :component="tab.icon" />
            <span>{{ tab.name }}</span>
          </div>
        </NTab>
      </NTabs>
      <div v-if="$slots.extra" class="mb-1 ml-auto flex shrink-0 items-center gap-2">
        <slot name="extra" />
      </div>
    </div>
    <div class="relative h-0 flex-1">
      <KeepAlive v-if="disableTransition">
        <component :is="currentTabComponent" :key="currentTab" />
      </KeepAlive>
      <Transition v-else name="tab-fade">
        <KeepAlive>
          <component :is="currentTabComponent" :key="currentTab" />
        </KeepAlive>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NIcon, NTab, NTabs } from 'naive-ui'
import {
  Component as ComponentC,
  FunctionalComponent,
  computed,
  onActivated,
  ref,
  watch
} from 'vue'
import { useRoute, useRouter } from 'vue-router'

export interface TabConfig {
  key: string
  name: string
  icon: ComponentC | FunctionalComponent
  component: ComponentC
  /** 可选分组名；有任一标签带分组时，标题栏按组显示 */
  group?: string
}

const props = defineProps<{
  icon: ComponentC | FunctionalComponent
  title: string
  tabs: TabConfig[]
  disableTransition?: boolean
  /** 顶栏已经写了页名时隐藏左侧标题 */
  hideTitle?: boolean

  /**
   * 暂时强制要求路由必须提供 route name
   */
  routeName: string
  defaultTab?: string
}>()

const currentTab = ref(props.defaultTab ?? props.tabs[0]?.key ?? '')

const groups = computed(() => {
  if (!props.tabs.some((t) => t.group)) return null
  const list: { name: string; tabs: TabConfig[] }[] = []
  for (const t of props.tabs) {
    const name = t.group ?? ''
    let g = list.find((x) => x.name === name)
    if (!g) list.push((g = { name, tabs: [] }))
    g.tabs.push(t)
  }
  return list
})

const currentTabComponent = computed(() => {
  const tab = props.tabs.find((t) => t.key === currentTab.value)
  return tab?.component
})

const route = useRoute()
const router = useRouter()

onActivated(() => {
  router.replace({ name: props.routeName, params: { section: currentTab.value } })
})

watch(
  () => currentTab.value,
  (cur) => {
    // 已经在这个标签上（比如带着 ?mode= 跳进来）就不再替换，免得把查询参数冲掉
    if (route.name === props.routeName && route.params.section === cur) return
    router.replace({ name: props.routeName, params: { section: cur } })
  },
  { immediate: true }
)

// route to section
watch(
  [() => route.name, () => route.params.section],
  ([name, section]) => {
    if (name !== props.routeName || !section) {
      return
    }

    // 已删除 / 不存在的分区（例如旧版本收藏的地址）：留在当前标签并把地址改回来，避免空白页
    if (!props.tabs.some((t) => t.key === section)) {
      router.replace({ name: props.routeName, params: { section: currentTab.value } })
      return
    }

    currentTab.value = section as string
  },
  { immediate: true }
)
</script>

<style scoped>
/* 标签切换：150ms 淡入淡出，不再左右滑动 */
.tab-fade-enter-active {
  transition: opacity 0.15s ease;
}
.tab-fade-leave-active {
  position: absolute;
  inset: 0;
  transition: opacity 0.15s ease;
}
.tab-fade-enter-from,
.tab-fade-leave-to {
  opacity: 0;
}
.tab-groups {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 4px;
}
.tab-group {
  display: flex;
  align-items: center;
  gap: 2px;
}
.tab-group__sep {
  width: 1px;
  height: 18px;
  margin: 0 10px;
  background: rgba(212, 175, 55, 0.3);
}
.tab-group__name {
  margin-right: 4px;
  font-size: var(--la-fs-meta);
  color: var(--la-meta-color);
}
.tab-group__tab {
  appearance: none;
  border: 0;
  background: transparent;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px 9px;
  font-size: 13px;
  font-weight: 600;
  color: #9a9480;
  border-bottom: 2px solid transparent;
  transition:
    color 0.15s,
    border-color 0.15s;
}
.tab-group__tab:hover {
  color: #e9d39a;
}
.tab-group__tab.is-active {
  color: #f1dc9a;
  border-bottom-color: #d4af37;
}
.tabbed-header {
  border-bottom: 1px solid var(--la-hairline);
  background: transparent;
}
.tabbed-title {
  color: var(--la-gold-1);
  text-shadow: 0 0 12px rgba(212, 175, 55, 0.25);
}

.move-from-left-fade-enter-active {
  position: relative;
  transition:
    opacity 0.3s ease,
    right 0.3s cubic-bezier(0.19, 1, 0.22, 1);
}

.move-from-left-fade-leave-active {
  position: absolute;
  transition:
    opacity 0.3s ease,
    right 0.3s cubic-bezier(0.19, 1, 0.22, 1);
}

.move-from-left-fade-enter-from {
  right: 24px;
  opacity: 0;
}

.move-from-left-fade-leave-to {
  right: -24px;
  opacity: 0;
}

.move-from-left-fade-enter-to,
.move-from-left-fade-leave-from {
  right: 0;
  opacity: 1;
}

.move-from-right-fade-enter-active {
  position: relative;
  transition:
    opacity 0.3s ease,
    left 0.3s cubic-bezier(0.19, 1, 0.22, 1);
}

.move-from-right-fade-leave-active {
  position: absolute;
  transition:
    opacity 0.3s ease,
    left 0.3s cubic-bezier(0.19, 1, 0.22, 1);
}

.move-from-right-fade-enter-from {
  left: 24px;
  opacity: 0;
}

.move-from-right-fade-leave-to {
  left: -24px;
  opacity: 0;
}

.move-from-right-fade-enter-to,
.move-from-right-fade-leave-from {
  left: 0;
  opacity: 1;
}
</style>
