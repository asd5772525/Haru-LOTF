<template>
  <!-- 版本资讯：只放海克斯大乱斗相关的调整（英雄 / 强化符文 / 装备 …），来自腾讯国服官网版本公告 -->
  <div class="news">
    <div class="news__head">
      <div class="versions">
        <button
          v-for="(p, i) in patches"
          :key="p.version"
          class="versions__item"
          :class="{ 'is-on': i === active }"
          @click="active = i"
        >
          {{ p.version }}<small v-if="i === 0">当前</small>
        </button>
      </div>
      <span class="dim small">
        <template v-if="patchLoading">正在读取官网公告…</template>
        <template v-else-if="patchNotes?.stale && patches.length">
          网络不通，显示的是上次获取的内容
        </template>
        <template v-else-if="current">发布于 {{ current.publishedAt.slice(0, 10) }}</template>
      </span>
      <div class="spacer" />
      <a v-if="current" class="link" :href="current.url" target="_blank">官网公告</a>
      <button class="link" :disabled="patchLoading" @click="loadPatchNotes(true)">刷新</button>
    </div>

    <div v-if="!patches.length" class="la-card empty">
      <template v-if="patchLoading">正在读取官网版本公告…</template>
      <template v-else>
        没拿到版本公告{{ patchNotes?.error ? `（${patchNotes.error}）` : '' }}。
        <button class="link" @click="loadPatchNotes(true)">重试</button>
      </template>
    </div>

    <template v-if="current">
      <p v-if="current.intro.length" class="intro">{{ current.intro.join(' ') }}</p>

      <section v-for="g in sections" :key="g.title" class="la-card group">
        <div class="group__title">
          {{ g.title }}
          <span v-if="g.title === '装备'" class="dim small">（全模式通用，大乱斗同样生效）</span>
          <span class="dim small">{{ g.entries.length || g.bullets.length }} 项</span>
        </div>
        <p v-for="(l, i) in g.intro" :key="`i${i}`" class="dim small">{{ l }}</p>

        <div v-if="g.entries.length" class="entries">
          <div v-for="e in g.entries" :key="e.name" class="entry">
            <div class="entry__head">
              <ChampionIcon
                v-if="e.championId"
                class="entry__icon"
                round
                :champion-id="e.championId"
              />
              <b>{{ e.name }}</b>
              <span v-if="e.tag" class="tag" :class="tagClass(e.tag)">{{ e.tag }}</span>
            </div>
            <ul class="entry__lines">
              <li v-for="(l, i) in e.lines" :key="i">{{ l }}</li>
            </ul>
          </div>
        </div>

        <template v-if="g.bullets.length">
          <button v-if="isCollapsible(g)" class="link mt-1" @click="toggle(g.title)">
            {{ expanded.has(g.title) ? '收起' : `展开 ${g.bullets.length} 条` }}
          </button>
          <ul v-if="!isCollapsible(g) || expanded.has(g.title)" class="bullets">
            <li v-for="(b, i) in g.bullets" :key="i">{{ b }}</li>
          </ul>
        </template>
      </section>

      <div v-if="!sections.length" class="la-card empty">这个版本没有海克斯大乱斗相关的调整。</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import type { PatchGroup, PatchTag } from '@shared/haru/news'
import { computed, onMounted, reactive, ref, watch } from 'vue'

import { useHaruNews } from '@main-window/composables/useHaruNews'

const { patchNotes, patchLoading, loadPatchNotes } = useHaruNews()

const patches = computed(() => patchNotes.value?.patches ?? [])
const active = ref(0)
const current = computed(() => patches.value[active.value] ?? patches.value[0] ?? null)

watch(patches, () => {
  if (active.value >= patches.value.length) active.value = 0
})

/** 展示顺序：英雄、强化符文、装备，其后是其它小标题（赛季之星 / 系统 / BUG修复） */
const ORDER = ['英雄', '强化符文', '装备']
const sections = computed<PatchGroup[]>(() => {
  const p = current.value
  if (!p) return []
  const groups = [...p.groups]
  if (p.items) groups.push(p.items)
  return groups
    .filter((g) => g.entries.length || g.bullets.length)
    .sort((a, b) => {
      const ia = ORDER.indexOf(a.title)
      const ib = ORDER.indexOf(b.title)
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    })
})

const expanded = reactive(new Set<string>())
const isCollapsible = (g: PatchGroup) => g.bullets.length > 4
const toggle = (title: string) => {
  if (expanded.has(title)) expanded.delete(title)
  else expanded.add(title)
}

const tagClass = (t: PatchTag) =>
  ({ 新增: 'tag--new', 增强: 'tag--up', 削弱: 'tag--down', 调整: 'tag--mid' })[t]

onMounted(() => loadPatchNotes())
</script>

<style scoped>
.news {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 0 24px;
}

.news__head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.spacer {
  flex: 1;
}

.versions {
  display: flex;
  padding: 3px;
  border-radius: 10px;
  border: 1px solid var(--la-line);
  background: rgba(255, 255, 255, 0.03);
}

.versions__item {
  padding: 4px 14px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--la-dim);
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.versions__item small {
  margin-left: 4px;
  font-weight: 400;
  font-size: 11px;
}

.versions__item.is-on {
  background: rgba(214, 178, 94, 0.16);
  color: var(--la-gold-2);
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
  text-decoration: none;
}

.link:disabled {
  opacity: 0.5;
  cursor: default;
}

.intro {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--la-dim);
}

.empty {
  padding: 24px;
  text-align: center;
  color: var(--la-dim);
}

.group {
  padding: 14px 16px;
}

.group__title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 15px;
  font-weight: 800;
  color: #fff;
}

.entries {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 10px;
}

.entry {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--la-line);
  background: rgba(255, 255, 255, 0.025);
}

.entry__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.entry__icon {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
}

.entry__lines,
.bullets {
  margin: 0;
  padding-left: 16px;
  font-size: 12.5px;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.82);
}

.bullets {
  margin-top: 6px;
  color: var(--la-dim);
}

.tag {
  padding: 1px 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
}

.tag--new {
  background: rgba(106, 140, 255, 0.18);
  color: #9fb4ff;
}

.tag--up {
  background: rgba(60, 200, 160, 0.16);
  color: var(--la-teal);
}

.tag--down {
  background: rgba(230, 90, 90, 0.16);
  color: var(--la-red);
}

.tag--mid {
  background: rgba(214, 178, 94, 0.16);
  color: var(--la-gold-2);
}
</style>
