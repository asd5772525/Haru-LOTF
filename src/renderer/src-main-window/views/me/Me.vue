<template>
  <!-- 「我的」：两个模式之外的东西都在这里。左边导航，右边内容 -->
  <div class="me-page">
    <aside class="me-nav">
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
            <div class="profile__name">{{ lcs.summoner.me?.gameName ?? '未连接' }}</div>
          </StreamerModeMaskedText>
          <div class="profile__sub">
            <template v-if="lcs.summoner.me">#{{ lcs.summoner.me.tagLine }}</template>
            <template v-else>打开游戏客户端后自动连接</template>
          </div>
        </div>
      </div>

      <div class="nav">
        <button
          v-for="item in NAV"
          :key="item.name"
          class="nav__item"
          :class="{
            'is-on': $route.name === item.name,
            'is-disabled': item.needClient && !lcs.isConnected
          }"
          :disabled="item.needClient && !lcs.isConnected"
          @click="go(item.name)"
        >
          <span>{{ item.label }}</span>
          <em v-if="item.name === 'ongoing-game' && inGame" class="live">进行中</em>
          <em v-else>{{ item.hint }}</em>
        </button>
      </div>

      <div class="flex-1" />

      <!-- 连接、自检、设置、更新、复活：沿用原底栏 -->
      <div class="fixed-area">
        <SidebarFixed />
      </div>
    </aside>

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
import logo from '@renderer-shared/assets/icon/haru-lotf.png'
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import StreamerModeMaskedText from '@renderer-shared/components/StreamerModeMaskedText.vue'
import { profileIconUri } from '@renderer-shared/shards/league-client/game-data-assets'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { useOngoingGameStore } from '@renderer-shared/shards/ongoing-game/store'
import { computed, watch } from 'vue'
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
  gap: 16px;
  padding: 16px 18px;
}

.me-nav {
  width: 240px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  border: 1px solid var(--la-gold-border);
  background: rgba(16, 16, 19, 0.82);
  padding: 16px 12px 8px;
  min-height: 0;
  overflow-y: auto;
}

.profile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 6px 14px;
  border-bottom: 1px solid var(--la-line);
}

.profile__avatar {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: 2px solid var(--la-gold-2);
  flex-shrink: 0;
}

.profile__avatar--empty {
  object-fit: contain;
  background: rgba(16, 16, 19, 0.9);
}

.profile__name {
  font-size: 17px;
  font-weight: 800;
  color: #fff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile__sub {
  font-size: 12px;
  color: var(--la-dim);
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 12px;
}

.nav__item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--la-dim);
  font-weight: 600;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition:
    background 0.2s,
    color 0.2s;
}

.nav__item:hover {
  color: var(--la-color-text-primary);
  background: rgba(255, 255, 255, 0.04);
}

.nav__item.is-on {
  color: var(--la-gold-1);
  background: var(--la-panel-2);
}

.nav__item.is-disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.nav__item em {
  font-style: normal;
  font-weight: 400;
  font-size: 11px;
  color: var(--la-dim);
  white-space: nowrap;
}

.nav__item em.live {
  color: var(--la-teal);
}

.fixed-area {
  border-top: 1px solid var(--la-line);
  padding-top: 6px;
}

.me-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  border: 1px solid var(--la-line);
  background: rgba(12, 12, 15, 0.55);
  overflow: hidden;
}

.subbar {
  height: var(--la-titlebar-height);
  flex-shrink: 0;
  padding-left: 8px;
  border-bottom: 1px solid var(--la-line);
}

.me-content__body {
  position: relative;
  flex: 1;
  min-height: 0;
}
</style>
