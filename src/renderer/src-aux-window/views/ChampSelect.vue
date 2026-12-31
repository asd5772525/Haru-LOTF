<template>
  <NScrollbar class="cs-skin box-border px-3 py-2">
    <BenchChampionsMini style="margin-bottom: 4px" />
    <ChampSelectActions style="margin-bottom: 4px" />
    <AutomationPlan style="margin-bottom: 4px" />
    <SkinSelectionMini style="margin-bottom: 4px" />
    <ChampSelectOperations />
  </NScrollbar>
</template>

<script setup lang="ts">
import AutomationPlan from '@aux-window/components/AutomationPlan.vue'
import BenchChampionsMini from '@aux-window/components/BenchChampionsMini.vue'
import ChampSelectActions from '@aux-window/components/ChampSelectActions.vue'
import ChampSelectOperations from '@aux-window/components/ChampSelectOperations.vue'
import SkinSelectionMini from '@aux-window/components/SkinSelectionMini.vue'
import { NScrollbar } from 'naive-ui'
</script>

<!-- 1.6.93：大乱斗选人小窗跟随城邦：背景用城邦底图压暗，头像描边 / 提示条 / 分隔改城邦主色 -->
<style>
.cs-skin {
  background:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--rg-sky1, #0b0f17) 88%, transparent),
      color-mix(in srgb, var(--rg-sky2, #05070b) 94%, transparent)
    ),
    var(--rg-bg, none) center / cover no-repeat;
}
.cs-skin .mi__img.mi__img {
  box-shadow: 0 0 0 1.5px var(--vc, color-mix(in srgb, var(--rg-accent, var(--la-gold, #c8aa6e)) 45%, transparent));
}
.cs-skin .mi--cur .mi__img.mi__img {
  box-shadow:
    0 0 0 2px var(--vc, var(--rg-accent, var(--la-gold, #c8aa6e))),
    0 0 10px color-mix(in srgb, var(--rg-accent, var(--la-gold, #c8aa6e)) 40%, transparent);
}
.cs-skin .hud-hint.hud-hint {
  border-color: color-mix(in srgb, var(--rg-accent, var(--la-gold, #c8aa6e)) 60%, transparent);
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--rg-accent, var(--la-gold, #c8aa6e)) 16%, transparent),
    color-mix(in srgb, var(--rg-accent2, #0ac8b9) 6%, transparent)
  );
}
.cs-skin .hud-hint__text.hud-hint__text b {
  color: var(--rg-accent, #e9cf7f);
}
.cs-skin > .n-scrollbar-container > .n-scrollbar-content > * + * {
  border-top: 1px solid color-mix(in srgb, var(--rg-accent, var(--la-gold, #c8aa6e)) 18%, transparent);
  padding-top: 6px;
}
</style>
