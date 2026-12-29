<template>
  <section>
    <!-- 皮肤展示位（每个城邦只有这一处） -->
    <div class="show">
      <div class="show__main">
        <LcuImage
          v-if="shownSkin"
          :src="
            horizontal
              ? shownSkin.uncenteredSplashPath || shownSkin.splashPath
              : shownSkin.loadScreenPath || shownSkin.tilePath
          "
          class="show__img"
        />
        <img v-else-if="prestigeCards[0]" :src="prestigeCards[0].url" class="show__img" alt="" />
        <div class="show__cap">
          <small>我的皮肤</small>
          <b>{{
            shownSkin
              ? shownSkin.isBase
                ? '经典'
                : skinLabel(shownSkin.name)
              : (prestigeCards[0]?.name ?? '臻彩藏品')
          }}</b>
          <em v-if="shownSkin && shownSkin.id === equippedSkin">使用中</em>
          <em v-else-if="mySkins.total">已拥有 {{ mySkins.total }}</em>
        </div>
      </div>
      <div class="show__thumbs">
        <template v-if="mySkins.list.length">
          <button
            v-for="s in mySkins.list.filter((x) => x.id !== shownSkin?.id).slice(0, 2)"
            :key="s.id"
            class="show__thumb"
            :title="s.name"
            @click="emit('pick', s.id)"
          >
            <LcuImage :src="s.tilePath || s.loadScreenPath" class="show__img" />
          </button>
        </template>
        <template v-else>
          <span
            v-for="a in prestigeCards.slice(1, 3)"
            :key="a.url"
            class="show__thumb"
            :title="a.name"
          >
            <img :src="a.url" class="show__img" alt="" />
          </span>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import type { ChampionSkinItem } from '@shared/http-api-axios-helper/league-client/champions'
import type { PrestigeArt } from '@shared/haru/prestige-arts'

defineProps<{
  /** 横版（宽 ≥ 高）用横幅原画，竖版用加载图 */
  horizontal: boolean
  shownSkin: ChampionSkinItem | null
  equippedSkin: number | null
  mySkins: { total: number; list: ChampionSkinItem[] }
  prestigeCards: PrestigeArt[]
  skinLabel: (name: string) => string
}>()
const emit = defineEmits<{ pick: [id: number] }>()
</script>

<style scoped>
/* ===== 皮肤展示位 ===== */
.show {
  position: absolute;
  inset: 0;
  display: flex;
  gap: 8px;
  padding: 8px;
  box-sizing: border-box;
  background: color-mix(in srgb, var(--rg-panel) 70%, transparent);
  border: 2px solid color-mix(in srgb, var(--rg-accent2) 70%, transparent);
  box-shadow:
    inset 0 0 30px rgba(0, 0, 0, 0.7),
    0 0 26px color-mix(in srgb, var(--rg-accent) 30%, transparent),
    0 16px 34px rgba(0, 0, 0, 0.55);
}
.skins.is-v .show {
  flex-direction: column;
}
.show::before,
.show::after {
  content: '';
  position: absolute;
  width: 40px;
  height: 40px;
  background: var(--rg-corner) center / contain no-repeat;
  z-index: 2;
}
.show::before {
  left: -12px;
  top: -12px;
}
.show::after {
  right: -12px;
  bottom: -12px;
  transform: rotate(180deg);
}
.m-jade .show,
.m-meadow .show,
.m-astral .show {
  border-radius: 14px;
  --show-r: 14px;
}
.m-tomb .show,
.m-marble .show {
  --show-r: 20px;
}
.m-chitin .show {
  --show-r: 18px;
}
.m-tomb .show,
.m-marble .show {
  border-radius: 56px 56px 8px 8px;
}
.m-chitin .show {
  border-radius: 28px 10px 28px 10px;
}
.show__main {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  /* 1.6.71：内框圆角比外框小一圈，避免异形外框把原画和文字裁掉 */
  border-radius: max(4px, calc(var(--show-r, 6px) - 6px));
}
.show__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 22%;
  display: block;
}
.show__cap {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 18px 14px 10px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.85));
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}
.show__cap small {
  width: 100%;
  font-size: 10px;
  letter-spacing: 0.15em;
  color: var(--rg-accent2);
}
.show__cap b {
  font-size: 15px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.show__cap em {
  font-style: normal;
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 8px;
  background: var(--rg-accent);
  color: #111;
}
.show__thumbs {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 26%;
}
.skins.is-v .show__thumbs {
  flex-direction: row;
  width: auto;
  height: 24%;
}
.show__thumb {
  flex: 1;
  padding: 0;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 50%, transparent);
  background: #000;
  cursor: pointer;
  border-radius: 4px;
}
.show__thumb:hover {
  border-color: var(--rg-accent);
}
</style>
