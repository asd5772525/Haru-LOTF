<template>
  <!-- 1.6.89：房间工具 = 客户端当前开放的模式直接列出来，点一下就建对应的房间；按编号建房收进下面一行 -->
  <SettingsSection :title="t('toolkit.lobby.title')">
    <div v-if="!lcs.isConnected" class="lt-empty">连上英雄联盟客户端后显示可建的模式</div>
    <template v-else>
      <div v-if="loading" class="lt-empty">正在读取客户端开放的模式…</div>
      <div v-else-if="!groups.length" class="lt-empty">
        客户端没有返回可建的模式
        <button class="lt-link" @click="load">重新读取</button>
      </div>
      <div v-for="g in groups" :key="g.key" class="lt-group">
        <div class="lt-group__t">
          {{ g.label }}<small v-if="g.note">{{ g.note }}</small>
        </div>
        <div class="lt-grid">
          <button
            v-for="q in g.items"
            :key="q.id"
            type="button"
            class="lt-mode"
            :class="{ off: !q.ok, busy: busyId === q.id }"
            :disabled="busyId !== null"
            :title="q.ok ? `点击创建房间 · 队列 ${q.id}` : `当前账号不满足条件 · 队列 ${q.id}`"
            @click="create(q.id, q.name)"
          >
            <LcuImage v-if="iconOf(q)" :src="iconOf(q)" class="lt-mode__ico" />
            <span class="lt-mode__n">{{ q.name }}</span>
            <span class="lt-mode__id">{{ q.id }}</span>
          </button>
        </div>
      </div>
    </template>

    <SettingsRow
      :label="t('toolkit.lobby.createIdLobby.label')"
      :label-description="t('toolkit.lobby.createIdLobby.description')"
      :label-width="260"
    >
      <div class="flex max-w-full items-center gap-2">
        <NInputNumber
          v-model:value="idInput"
          class="w-32!"
          size="small"
          :show-button="false"
          placeholder="队列编号"
        />
        <NButton
          :disabled="!lcs.isConnected || !idInput || busyId !== null"
          size="small"
          @click="idInput && create(idInput, `队列 ${idInput}`)"
          >{{ t('toolkit.lobby.createIdLobby.button') }}</NButton
        >
      </div>
    </SettingsRow>
  </SettingsSection>
</template>

<script setup lang="ts">
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { useComponentName } from '@renderer-shared/composables/useComponentName'
import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { type LobbyQueueLike, groupLobbyQueues } from '@shared/haru/lobby-queues'
import { useTranslation } from 'i18next-vue'
import { NButton, NInputNumber, useMessage } from 'naive-ui'
import { computed, ref, shallowRef, watch } from 'vue'

import { useCreateLobby } from '@main-window/composables/useCreateLobby'
import { useMapAssets } from '@main-window/composables/useMapAssets'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'
import { errText } from '@main-window/views/hub/parts/hub-utils'

const { t } = useTranslation()
const componentName = useComponentName()

const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const logger = useInstance(LoggerRenderer)
const message = useMessage()
const { create: createLobby, isTftQueue } = useCreateLobby()
const tft = useTftClientStatus()

const queues = shallowRef<LobbyQueueLike[]>([])
const eligible = shallowRef<Set<number> | null>(null)
const loading = ref(false)

const load = async () => {
  if (!lcs.isConnected) return
  loading.value = true
  try {
    const { data } = await lc.api.gameQueues.getQueues()
    queues.value = (data ?? []) as unknown as LobbyQueueLike[]
  } catch {
    queues.value = []
  }
  try {
    const [a, b] = await Promise.all([
      lc.api.lobby.getEligiblePartyQueues(),
      lc.api.lobby.getEligibleSelfQueues()
    ])
    const self = new Set(b.data.filter((q) => q.eligible).map((q) => q.queueId))
    eligible.value = new Set(
      a.data.filter((q) => q.eligible && self.has(q.queueId)).map((q) => q.queueId)
    )
  } catch {
    eligible.value = null
  }
  loading.value = false
}
watch(
  () => lcs.isConnected,
  (c) => {
    queues.value = []
    eligible.value = null
    if (c) void load()
  },
  { immediate: true }
)

const groups = computed(() => groupLobbyQueues(queues.value, eligible.value))

// 1.6.93：模式块加官方模式图标（客户端地图资源里的 game-select-icon）
const mapAssets = useMapAssets()
const iconMap = computed(() => {
  const m: Record<string, string> = {}
  for (const [mapId, list] of Object.entries(mapAssets.value ?? {})) {
    for (const item of list) {
      const k = `${mapId}_${item.gameMode}`
      if (!m[k] && item.assets?.['game-select-icon-hover'])
        m[k] = item.assets['game-select-icon-hover']
    }
  }
  return m
})
const iconOf = (q: { mapId?: number; gameMode?: string }) =>
  q.mapId !== undefined && q.gameMode ? iconMap.value[`${q.mapId}_${q.gameMode}`] : undefined

const busyId = ref<number | null>(null)
const idInput = ref<number | null>(null)

const create = async (id: number, name: string) => {
  if (busyId.value !== null) return
  busyId.value = id
  try {
    const gm = queues.value.find((q) => q.id === id)?.gameMode
    const via = await createLobby(id, gm)
    message.success(`已创建房间 · ${name}${via === 'tft' ? '（云顶客户端）' : ''}`)
  } catch (e) {
    logger.warn(componentName, 'Failed to create queue lobby', e)
    const tftIdle =
      isTftQueue(id, queues.value.find((q) => q.id === id)?.gameMode) &&
      !(tft.status.value?.processRunning || tft.status.value?.clientActive)
    message.warning(`${name} 建房失败：${errText(e)}${tftIdle ? '（先打开云顶客户端再建）' : ''}`, {
      duration: 6000
    })
  } finally {
    busyId.value = null
  }
}
</script>

<style scoped>
.lt-empty {
  padding: 10px 2px 14px;
  font-size: 12.5px;
  color: var(--la-dim);
}
.lt-link {
  margin-left: 8px;
  color: var(--la-gold-2);
  text-decoration: underline;
  cursor: pointer;
}
.lt-group {
  margin-bottom: 14px;
}
.lt-group__t {
  margin-bottom: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--la-gold-2);
  white-space: nowrap;
}
.lt-group__t small {
  margin-left: 8px;
  font-weight: 400;
  font-size: 11px;
  color: var(--la-dim);
}
.lt-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 8px;
}
.lt-mode {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--la-gold-border);
  background: linear-gradient(180deg, rgba(200, 170, 110, 0.08), rgba(200, 170, 110, 0.02));
  color: #f0e6d2;
  cursor: pointer;
  text-align: left;
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
  transition:
    border-color 0.15s,
    background-color 0.15s;
}
.lt-mode:hover:not(:disabled) {
  border-color: var(--la-gold-2);
  background-color: rgba(200, 170, 110, 0.12);
}
.lt-mode:disabled {
  cursor: default;
}
.lt-mode.busy {
  border-color: var(--la-teal);
}
.lt-mode.off {
  opacity: 0.45;
}
.lt-mode__ico {
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 4px;
}
.lt-mode__n {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lt-mode__id {
  flex: none;
  font-size: 10.5px;
  color: var(--la-dim);
}
</style>
