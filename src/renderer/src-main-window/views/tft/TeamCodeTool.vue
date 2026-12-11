<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6">
        <NAlert type="info" class="mb-4" :show-icon="false">
          阵容码可直接粘贴进云顶之弈「阵容规划器」。规划器开启提醒后，商店里出现这些英雄时客户端会高亮提示，这是游戏自带功能，不读屏、不改游戏。
          <span v-if="!lcs.isConnected" class="font-bold"
            >当前未连接客户端，无法读取本赛季的英雄编号。</span
          >
          <span v-else-if="teamPlannerError" class="font-bold"
            >读取客户端英雄表失败：{{ teamPlannerError }}</span
          >
        </NAlert>

        <div class="mb-6">
          <div class="mb-2 font-bold">解析阵容码</div>
          <div class="flex gap-2">
            <NInput
              v-model:value="codeInput"
              size="small"
              placeholder="粘贴阵容码，例如 02xxx...TFTSet19"
              clearable
            />
            <NButton size="small" secondary @click="decode">解析</NButton>
          </div>
          <div v-if="decodeError" class="mt-2 text-xs text-red-500">{{ decodeError }}</div>
          <div v-if="decoded.length" class="mt-3 flex flex-wrap gap-2">
            <div
              v-for="c in decoded"
              :key="c.character_id"
              class="flex w-[52px] flex-col items-center"
            >
              <TftChampionAvatar
                :champion="findChess(c.character_id)"
                :fallback="c.display_name"
                :size="44"
              />
              <span class="mt-0.5 w-full truncate text-center text-[11px]">{{
                findChess(c.character_id)?.name ?? c.display_name
              }}</span>
            </div>
          </div>
        </div>

        <div>
          <div class="mb-2 flex items-center gap-2">
            <span class="font-bold">自己组阵容</span>
            <span class="text-xs opacity-60">点击英雄加入（最多 10 个），再点一次移除</span>
            <div class="flex-1" />
            <NButton size="small" :disabled="!picked.length" @click="picked = []">清空</NButton>
            <NButton
              size="small"
              type="primary"
              :disabled="!picked.length"
              @click="copyTeamCode(picked)"
            >
              生成并复制阵容码
            </NButton>
          </div>
          <div
            class="mb-3 flex min-h-[52px] flex-wrap gap-2 rounded-md border border-dashed border-black/20 p-2 dark:border-white/20"
          >
            <TftChampionAvatar
              v-for="id in picked"
              :key="id"
              :champion="chessById.get(id)"
              :size="40"
              class="cursor-pointer"
              @click="togglePick(id)"
            />
          </div>
          <div v-for="cost in [1, 2, 3, 4, 5]" :key="cost" class="mb-2">
            <div class="mb-1 text-xs opacity-60">{{ cost }} 费</div>
            <div class="flex flex-wrap gap-1.5">
              <div
                v-for="c in byCost(cost)"
                :key="c.heroId"
                class="flex w-[46px] cursor-pointer flex-col items-center"
                :class="{ 'opacity-40': picked.includes(c.heroId) }"
                @click="togglePick(c.heroId)"
              >
                <TftChampionAvatar :champion="c" :size="38" />
                <span class="mt-0.5 w-full truncate text-center text-[11px]">{{ c.name }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import {
  normalizeCharacterId,
  resolveTeamCode,
  type TeamPlannerChampion
} from '@shared/tft/team-code'
import { shopChampions } from '@shared/tft/tencent-data'
import { NAlert, NButton, NInput, NScrollbar, useMessage } from 'naive-ui'
import { computed, onMounted, ref, shallowRef } from 'vue'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const { chess, chessById, teamPlannerError, load } = useTftData()
const { copyTeamCode, ensureTeamPlanner, lcs } = useTeamCode()
const message = useMessage()

const codeInput = ref('')
const decodeError = ref('')
const decoded = shallowRef<TeamPlannerChampion[]>([])
const picked = ref<string[]>([])

const looseChess = computed(
  () => new Map(chess.value.map((c) => [normalizeCharacterId(c.heroId), c]))
)
const findChess = (id: string) =>
  chessById.value.get(id) ?? looseChess.value.get(normalizeCharacterId(id))

const shop = computed(() => shopChampions(chess.value))
const byCost = (cost: number) => shop.value.filter((c) => c.cost === cost)

const togglePick = (id: string) => {
  if (picked.value.includes(id)) {
    picked.value = picked.value.filter((x) => x !== id)
  } else if (picked.value.length >= 10) {
    message.warning('阵容码最多 10 个英雄')
  } else {
    picked.value = [...picked.value, id]
  }
}

const decode = async () => {
  decodeError.value = ''
  decoded.value = []
  const data = await ensureTeamPlanner()
  if (!data) {
    decodeError.value = '需要先连接游戏客户端'
    return
  }
  try {
    decoded.value = resolveTeamCode(codeInput.value, data).champions
    if (!decoded.value.length) decodeError.value = '阵容码里没有可识别的英雄'
  } catch (err: any) {
    decodeError.value = err?.message ?? String(err)
  }
}

onMounted(() => load())
</script>
