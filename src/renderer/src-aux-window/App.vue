<template>
  <div id="aux-window-frame" class="rg-aux" :class="`r-${key}`" :style="vars">
    <i class="rg-aux__bg" aria-hidden="true" />
    <SetupInAppScope />
    <AuxWindowTitlebar />
    <div class="content">
      <IndicatorView />
    </div>
  </div>
</template>

<script setup lang="ts">
import { SetupInAppScope } from '@renderer-shared/shards/setup-in-app-scope/setup-in-app-scope-component'

import AuxWindowTitlebar from './components/AuxWindowTitlebar.vue'
import IndicatorView from './views/Indicator.vue'
import { useAuxRegion } from './composables/region-skin'

// 1.6.85：整窗跟随指挥台城邦：远景 + 主题色
const { key, vars } = useAuxRegion()
</script>

<style>
#aux-window-frame {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-width: var(--la-app-min-width);
  min-height: var(--la-app-min-height);

  > .content {
    position: relative;
    height: 0;
    flex: 1;
    overflow: hidden;
  }
}

/* 1.6.85：城邦样式 */
.rg-aux {
  position: relative;
  color: #f2e8d8;
  background: linear-gradient(180deg, var(--rg-sky1), var(--rg-sky2));
}
.rg-aux__bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(3, 5, 9, 0.55), rgba(3, 5, 9, 0.2) 35%, rgba(3, 5, 9, 0.85)),
    var(--rg-bg) 50% 30% / cover no-repeat;
  opacity: 0.9;
}
/* 卡片：去掉圆角方块，改成两头切角的暗底 + 城邦色细边 */
.rg-aux .n-card {
  --n-color: rgba(4, 6, 10, 0.62) !important;
  --n-border-color: transparent !important;
  --n-border-radius: 0 !important;
  background: rgba(4, 6, 10, 0.62);
  clip-path: polygon(
    10px 0,
    calc(100% - 10px) 0,
    100% 10px,
    100% calc(100% - 10px),
    calc(100% - 10px) 100%,
    10px 100%,
    0 calc(100% - 10px),
    0 10px
  );
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, var(--rg-accent) 55%, transparent),
    inset 0 -1px 0 color-mix(in srgb, var(--rg-accent) 30%, transparent);
}
.rg-aux .text-gray-600,
.rg-aux .text-gray-500 {
  color: #d8cdb8 !important;
}
</style>
