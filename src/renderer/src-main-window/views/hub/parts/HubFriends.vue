<template>
  <section>
    <header class="hd">{{ word }} · {{ friends.length }} 在线</header>
    <div class="fr__list">
      <div v-for="f in friends" :key="f.puuid" class="fr" :title="f.gameName">
        <span class="fr__face">
          <LcuImage v-if="f.icon" :src="profileIconUri(f.icon)" class="fr__icon" />
        </span>
        <span class="fr__txt">
          <b
            ><StreamerModeMaskedText>{{ f.gameName }}</StreamerModeMaskedText></b
          >
          <small
            :class="
              f.statusText === '游戏中' ? 'is-warn' : f.statusText === '离开' ? 'is-off' : 'is-ok'
            "
            >{{ f.statusText }}</small
          >
        </span>
      </div>
      <div v-if="!friends.length" class="empty">
        {{ connected ? '暂无好友在线' : '连上客户端后显示' }}
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import StreamerModeMaskedText from '@renderer-shared/components/StreamerModeMaskedText.vue'
import { profileIconUri } from '@renderer-shared/shards/league-client/game-data-assets'

defineProps<{
  /** 好友栏标题（每个城邦叫法不同） */
  word: string
  friends: { puuid: string; gameName: string; icon?: number | null; statusText: string }[]
  connected: boolean
}>()
</script>

<style scoped src="./hub-common.css"></style>
<style scoped>
/* ===== 好友 ===== */
.friends .hd {
  text-shadow: 0 1px 4px #000;
}
.fr__list {
  display: flex;
  gap: 8px;
  overflow: hidden;
}
.friends.is-list .fr__list {
  flex-direction: column;
  gap: 6px;
}
.friends.is-grid .fr__list {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.fr {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 4px;
  background: var(--rg-panel);
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 40%, transparent);
  border-radius: 8px;
  box-shadow: 0 0 14px color-mix(in srgb, var(--rg-accent) 18%, transparent);
}
.friends.is-list .fr,
.friends.is-grid .fr {
  flex-direction: row;
  padding: 5px 8px;
}
.m-tomb .fr,
.m-meadow .fr,
.m-astral .fr,
.m-ice .fr {
  border-radius: 40px 40px 10px 10px;
}
.friends.is-list .fr,
.friends.is-grid .fr {
  border-radius: 8px;
}
.fr__face {
  width: 38px;
  height: 38px;
  flex: none;
  background: rgba(255, 255, 255, 0.08);
}
.fr__icon {
  width: 100%;
  height: 100%;
  display: block;
}
.fr__txt {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  width: 100%;
  text-align: center;
}
.friends.is-list .fr__txt,
.friends.is-grid .fr__txt {
  align-items: flex-start;
}
.fr__txt b {
  font-size: 12px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fr__txt small {
  font-size: 10px;
}
.fr__txt .is-ok {
  color: #6be39a;
}
.fr__txt .is-warn {
  color: var(--rg-accent2);
}
.fr__txt .is-off {
  opacity: 0.6;
}
</style>
