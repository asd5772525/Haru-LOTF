<template>
  <!-- 1.6.84：城邦构图：没有面板，信息写在画师的场景物件上。两栏对称：
       一栏战绩 + 好友，另一栏前五 + 皮肤 + 播报，底部一行都落在核心的水平线上 -->
  <div class="comp" :class="`r-${regionKey}`">
    <i v-if="comp.shade" class="shade" :class="`sh-${comp.shade}`" />

    <RecordObject
      :x="a + (COL_W - L.record.size) / 2"
      :y="L.record.y"
      :size="L.record.size"
      :record="data.record"
      :obj="data.obj"
      :ink="comp.recordInk"
      :area="comp.recordText"
      title="打开完整战绩"
      class="clickable"
      @click="emit('history')"
    />
    <FriendsObject
      :x="a"
      :y="L.friends.y"
      :w="COL_W"
      :label="comp.friendsLabel"
      :friends="data.friends"
      :connected="connected"
      :obj="data.obj"
    />
    <Top5Object
      :x="b"
      :y="L.top5.y"
      :w="COL_W"
      :label="comp.top5Label"
      :items="data.top5"
      :obj="data.obj"
      @open="(id) => emit('open', id)"
    />
    <SkinTriptych
      :x="b"
      :y="L.skins.y"
      :w="L.skins.w"
      :h="L.skins.h"
      :gap="L.skins.gap"
      :skins="data.skins"
      :total="data.skinTotal"
      :can-apply="data.canApply"
      :champ="data.champName"
      :word="comp.skinWord"
      :obj="data.obj"
      :region-key="regionKey"
      @pick="(id) => emit('pick', id)"
    />
    <LogObject
      :x="b"
      :y="L.log.y"
      :w="COL_W"
      :title="comp.logTitle"
      :lines="data.log"
      :obj="data.obj"
    />
  </div>
</template>

<script setup lang="ts">
import { COL_W, LAYOUT as L, colX, type RegionComp } from '@shared/haru/hub-regions/comp'
import { computed } from 'vue'

import FriendsObject from './FriendsObject.vue'
import LogObject from './LogObject.vue'
import RecordObject from './RecordObject.vue'
import SkinTriptych from './SkinTriptych.vue'
import Top5Object from './Top5Object.vue'
import type { StageData } from './types'

const props = defineProps<{
  regionKey: string
  comp: RegionComp
  data: StageData
  connected: boolean
}>()
const emit = defineEmits<{ pick: [id: number]; open: [id: number]; history: [] }>()

/** a = 战绩 + 好友那一栏，b = 另一栏 */
const a = computed(() => colX(props.comp.side))
const b = computed(() => colX(props.comp.side === 'left' ? 'right' : 'left'))
</script>

<style scoped src="./obj.css"></style>
<style scoped>
.comp {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.comp > * {
  pointer-events: auto;
}
.clickable {
  cursor: pointer;
}
.comp > .shade {
  pointer-events: none;
}
.shade {
  position: absolute;
  inset: 0;
  z-index: 3;
}
.sh-left,
.sh-both {
  background: linear-gradient(
    90deg,
    rgba(1, 8, 16, 0.5),
    rgba(1, 8, 16, 0.12) 30%,
    transparent 38%
  );
}
.sh-right {
  background: linear-gradient(
    270deg,
    rgba(1, 8, 16, 0.5),
    rgba(1, 8, 16, 0.12) 30%,
    transparent 38%
  );
}
.sh-both {
  background:
    linear-gradient(90deg, rgba(1, 8, 16, 0.5), rgba(1, 8, 16, 0.12) 30%, transparent 38%),
    linear-gradient(270deg, rgba(1, 8, 16, 0.5), rgba(1, 8, 16, 0.12) 30%, transparent 38%);
}
</style>
