<template>
  <!--
    「我的」（1.6.36）：和两个世界一样用顶部二级导航（战绩 · 云顶战绩 · 当前对局 · 工具），去掉 240px 侧栏。
    头像信息块在页头左边；连接（多客户端选择）、更新进度留在页头右边；自检、设置在 Haru 菜单。
  -->
  <div class="me-page">
    <PageHeader :model-value="activeName" :tabs="headerTabs" @update:model-value="go">
      <template #lead>
        <div class="profile">
          <LcuImage
            v-if="lcs.summoner.me"
            class="profile__avatar"
            :src="profileIconUri(lcs.summoner.me.profileIconId)"
          />
          <img v-else class="profile__avatar profile__avatar--empty" :src="logo" alt="" />
          <div class="min-w-0">
            <StreamerModeMaskedText>
              <template #masked><div class="profile__name">召唤师</div></template>
              <div class="profile__name">
                {{ lcs.summoner.me?.gameName ?? '未连接' }}
                <span v-if="lcs.summoner.me" class="profile__tag">#{{ lcs.summoner.me.tagLine }}</span>
              </div>
            </StreamerModeMaskedText>
            <div class="profile__sub">
              <template v-if="lcs.isConnected"><i class="la-dot is-ok" /> 已连接</template>
              <template v-else>打开游戏客户端后自动连接</template>
            </div>
          </div>
        </div>
      </template>
      <template #actions>
        <div class="me-fixed"><SidebarFixed is-collapsed /></div>
      </template>
    </PageHeader>

    <main class="me-content">
      <div v-if="subTitle" class="subbar">
        <KeepAlive>
          <PlayerTabsTitle v-if="subTitle === 'player-tabs'" />
          <OngoingGameTitle v-else-if="subTitle === 'ongoing-game'" />
        </KeepAlive>
      </div>
      <div class="me-content__body">
        <RouterView v-slot="{ Component }">
          <Transition name="la-page">
            <KeepAlive>
              <component :is="Component" />
            </KeepAlive>
          </Transition>
        </RouterView>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import logo from '@renderer-shared/assets/icon/haru-lotf.webp'
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import StreamerModeMaskedText from '@renderer-shared/components/StreamerModeMaskedText.vue'
import { profileIconUri } from '@renderer-shared/shards/league-client/game-data-assets'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { useOngoingGameStore } from '@renderer-shared/shards/ongoing-game/store'
import { computed, watch } from 'vue'

import PageHeader, { type PageHeaderTab } from '@main-window/components/PageHeader.vue'
import { useRoute, useRouter } from 'vue-router'

import SidebarFixed from '@main-window/components/sidebar/SidebarFixed.vue'
import OngoingGameTitle from '@main-window/components/titlebar/OngoingGameTitle.vue'
import PlayerTabsTitle from '@main-window/components/titlebar/PlayerTabsTitle.vue'

defineOptions({ name: 'MePage' })

const NAV = [
  { name: 'player-tabs', label: '战绩', hint: '大乱斗等 · 查别人', needClient: false },
  { name: 'tft-history', label: '云顶战绩', hint: '最近对局 · 阵容码', needClient: false },
  { name: 'ongoing-game', label: '当前对局', hint: '双方战绩', needClient: true },
  { name: 'toolkit', label: '工具', hint: '大厅 · 好友 · 客户端', needClient: false }
]

const lcs = useLeagueClientStore()
const ogs = useOngoingGameStore()
const route = useRoute()
const router = useRouter()

const inGame = computed(
  () => ogs.queryStage.phase !== 'unavailable' && ogs.queryStage.phase !== 'lobby'
)

const subTitle = computed(() => {
  if (route.name === 'player-tabs' && lcs.isConnected) return 'player-tabs'
  if (route.name === 'ongoing-game' && ogs.queryStage.phase !== 'unavailable') return 'ongoing-game'
  return null
})

const activeName = computed(() => (route.name as string) ?? 'player-tabs')
const headerTabs = computed<PageHeaderTab[]>(() =>
  NAV.map((n) => ({
    key: n.name,
    name: n.label,
    tip: n.needClient && !lcs.isConnected ? `${n.hint}（需要连接客户端）` : n.hint,
    disabled: n.needClient && !lcs.isConnected,
    badge: n.name === 'ongoing-game' && inGame.value ? '进行中' : null,
    live: true
  }))
)

const go = (name: string) => {
  if (route.name !== name) void router.replace({ name })
}

// 断开客户端时，「当前对局」没有内容可看
watch(
  () => lcs.isConnected,
  (connected) => {
    if (!connected && route.name === 'ongoing-game') void router.replace({ name: 'player-tabs' })
  }
)
</script>

<style scoped>
.me-page {
  box-sizing: border-box;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.profile {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  max-width: 260px;
}

.profile__avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid var(--la-gold-2);
  flex-shrink: 0;
}

.profile__avatar--empty {
  object-fit: contain;
  background: rgba(16, 16, 19, 0.9);
}

.profile__name {
  font-size: var(--la-fs-body);
  font-weight: 700;
  color: var(--la-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.3;
}

.profile__tag {
  font-weight: 400;
  color: var(--la-text-2);
}

.profile__sub {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--la-fs-xs);
  color: var(--la-text-3);
  line-height: 1.3;
}

/* 连接 / 更新：原侧栏底部的那几项，横排、只留图标 */
.me-fixed :deep(.sidebar-fixed) {
  flex-direction: row;
  align-items: center;
  gap: 2px;
}
.me-fixed :deep(.menu-item) {
  width: auto;
  padding: 0;
}
.me-fixed :deep(.menu-item__label) {
  display: none;
}

.me-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.subbar {
  height: var(--la-titlebar-height);
  flex-shrink: 0;
  padding-left: 16px;
  border-bottom: 1px solid var(--la-line);
}

.me-content__body {
  position: relative;
  flex: 1;
  min-height: 0;
}
</style>
