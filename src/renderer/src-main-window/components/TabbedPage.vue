<template>
  <div class="flex h-full flex-col">
    <!-- 1.6.36：统一页头。variant=subnav 是二级导航（云顶 / 我的），segmented 是嵌在别的页里的三级（工具） -->
    <PageHeader
      v-if="variant !== 'segmented'"
      v-model="currentTab"
      :tabs="headerTabs"
    >
      <template v-if="$slots.extra" #actions><slot name="extra" /></template>
    </PageHeader>
    <div v-else class="la-page tabbed-seg">
      <div class="la-segmented">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="la-segmented__item"
          :class="{ 'is-active': currentTab === tab.key }"
          @click="currentTab = tab.key"
        >
          {{ tab.name }}
        </button>
      </div>
      <div v-if="$slots.extra" class="ml-auto flex shrink-0 items-center gap-2"><slot name="extra" /></div>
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
import PageHeader, { type PageHeaderTab } from './PageHeader.vue'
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
  /** 可选分组名（1.6.36 起页头不再分组显示，保留字段兼容） */
  group?: string
  /** 标签后的小数字 */
  badge?: string | number | null
}

const props = defineProps<{
  icon: ComponentC | FunctionalComponent
  title: string
  tabs: TabConfig[]
  disableTransition?: boolean
  /** 顶栏已经写了页名时隐藏左侧标题（1.6.36 起页头不显示标题，保留兼容） */
  hideTitle?: boolean
  /** subnav（默认）= 二级导航；segmented = 嵌在其他页里的三级分段 */
  variant?: 'subnav' | 'segmented'

  /**
   * 暂时强制要求路由必须提供 route name
   */
  routeName: string
  defaultTab?: string
}>()

const currentTab = ref(props.defaultTab ?? props.tabs[0]?.key ?? '')

const headerTabs = computed<PageHeaderTab[]>(() =>
  props.tabs.map((t) => ({ key: t.key, name: t.name, badge: t.badge }))
)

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
.tabbed-seg {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 12px;
  padding-bottom: 4px;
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
