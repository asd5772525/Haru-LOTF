<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6">
        <div class="mb-4 flex flex-wrap items-center gap-4">
          <label class="flex items-center gap-2 text-sm">
            当前等级
            <NInputNumber v-model:value="level" size="small" :min="1" :max="9" class="!w-[90px]" />
          </label>
          <label class="flex items-center gap-2 text-sm">
            当前经验
            <NInputNumber v-model:value="xp" size="small" :min="0" :max="67" class="!w-[90px]" />
            <span class="text-xs opacity-60">/ {{ XP_TO_NEXT[level] ?? '-' }}</span>
          </label>
          <label class="flex items-center gap-2 text-sm">
            金币
            <NInputNumber
              v-model:value="gold"
              size="small"
              :min="0"
              :max="999"
              class="!w-[100px]"
            />
          </label>
        </div>

        <div class="mb-4 grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
          <div class="rounded-md bg-black/5 px-3 py-2 dark:bg-white/8">
            <div class="text-xs opacity-60">本回合利息</div>
            <div class="text-[22px] font-bold">{{ interestOf(gold) }}</div>
            <div class="text-[11px] opacity-60">
              {{ gold >= 50 ? '已满利息' : `再存 ${10 - (gold % 10)} 金币多 1 利息` }}
            </div>
          </div>
          <div class="rounded-md bg-black/5 px-3 py-2 dark:bg-white/8">
            <div class="text-xs opacity-60">不掉利息档可花</div>
            <div class="text-[22px] font-bold">{{ spendableKeepingInterest(gold) }}</div>
            <div class="text-[11px] opacity-60">花完仍保持 {{ interestOf(gold) }} 利息</div>
          </div>
        </div>

        <table class="w-full text-sm">
          <thead>
            <tr class="text-left text-xs opacity-60">
              <th class="py-1">升到</th>
              <th>还差经验</th>
              <th>现在买需要</th>
              <th>下回合再买</th>
              <th>买完剩余</th>
              <th>剩余利息</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in plans"
              :key="p.targetLevel"
              class="border-t border-black/10 dark:border-white/10"
              :class="{ 'opacity-50': !p.affordable }"
            >
              <td class="py-1.5 font-bold">{{ p.targetLevel }} 级</td>
              <td>{{ p.xpNeeded }}</td>
              <td>{{ p.goldNeeded }} 金币</td>
              <td>{{ p.goldNeededNextRound }} 金币</td>
              <td :class="p.goldLeft < 0 ? 'text-red-500' : ''">
                {{ p.goldLeft < 0 ? `差 ${-p.goldLeft}` : p.goldLeft }}
              </td>
              <td>{{ p.affordable ? p.interestAfter : '-' }}</td>
            </tr>
          </tbody>
        </table>

        <div class="mt-3 text-xs opacity-60">
          按 Set 19（19.1）经验表：到 2~10 级分别要 2、2、6、10、20、36、60、68、68 点。每 4 金币买
          4 点经验，每回合自然 +2；利息每 10 金币 1 块，最多 5 块。
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import { XP_TO_NEXT, interestOf, planLevels, spendableKeepingInterest } from '@shared/tft/economy'
import { NInputNumber, NScrollbar } from 'naive-ui'
import { computed, ref } from 'vue'

const level = ref(7)
const xp = ref(0)
const gold = ref(50)

const plans = computed(() =>
  planLevels(level.value ?? 1, xp.value ?? 0, gold.value ?? 0).slice(0, 3)
)
</script>
