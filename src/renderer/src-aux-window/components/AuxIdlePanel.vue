<template>
  <!-- 1.6.46：大厅助手空闲态——紧凑的状态 + 开关 + 快捷入口，替代原来的大 logo -->
  <div class="aux-idle">
    <div class="status-line">
      <span class="dot" :class="dotClass" />
      <span class="conn">{{ connText }}</span>
      <span v-if="regionText" class="muted">· {{ regionText }}</span>
      <span class="phase">{{ phaseText }}</span>
    </div>

    <div v-if="meName" class="card me">
      <span class="label">召唤师</span>
      <span class="value" :title="meName">{{ meName }}</span>
      <span v-if="lcs.summoner.me?.summonerLevel" class="muted"
        >Lv.{{ lcs.summoner.me.summonerLevel }}</span
      >
    </div>

    <div class="card">
      <div class="row">
        <div class="col">
          <span class="title">自动接受对局</span>
          <span class="muted small">
            英雄联盟 / 云顶之弈通用{{
              agfs.settings.autoAcceptEnabled && agfs.settings.autoAcceptDelaySeconds > 0
                ? ` · 延迟 ${agfs.settings.autoAcceptDelaySeconds}s`
                : ''
            }}
          </span>
        </div>
        <NSwitch
          size="small"
          :value="agfs.settings.autoAcceptEnabled"
          @update:value="(v: boolean) => agf.setAutoAcceptEnabled(v)"
        />
      </div>
    </div>

    <div class="card">
      <span class="title">快捷打开</span>
      <div class="btns">
        <RgButton kind="ghost" @click="go('aram')">大乱斗出装</RgButton>
        <RgButton kind="ghost" @click="go('tft')">云顶阵容</RgButton>
      </div>
    </div>

    <div class="foot muted small">进入大厅 / 选人后这里会显示对应操作</div>
  </div>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { AutoGameflowRenderer } from '@renderer-shared/shards/auto-gameflow'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { REGION_NAME, TENCENT_RSO_PLATFORM_NAME } from '@shared/utils/platform-names'
import { NSwitch } from 'naive-ui'

import RgButton from './RgButton.vue'
import { computed } from 'vue'

const lcs = useLeagueClientStore()
const agfs = useAutoGameflowStore()
const agf = useInstance(AutoGameflowRenderer)
const wm = useInstance(WindowManagerRenderer)

const PHASE_TEXT: Record<string, string> = {
  None: '空闲',
  Lobby: '房间中',
  Matchmaking: '匹配中',
  ReadyCheck: '等待接受',
  ChampSelect: '英雄选择',
  GameStart: '游戏启动中',
  InProgress: '游戏中',
  Reconnect: '等待重连',
  WaitingForStats: '等待结算',
  PreEndOfGame: '结算中',
  EndOfGame: '对局结束',
  WatchInProgress: '观战中'
}

const dotClass = computed(() => (lcs.isConnected ? 'on' : lcs.isConnecting ? 'pending' : 'off'))
const connText = computed(() =>
  lcs.isConnected ? '已连接' : lcs.isConnecting ? '连接中' : '未连接客户端'
)
const regionText = computed(() => {
  const a = lcs.auth
  if (!lcs.isConnected || !a) return ''
  const p = (TENCENT_RSO_PLATFORM_NAME as Record<string, string>)[a.rsoPlatformId]
  return p || (REGION_NAME as Record<string, string>)[a.region] || a.region || ''
})
const phaseText = computed(() => {
  if (!lcs.isConnected) return ''
  const p = lcs.gameflow.phase
  return p ? PHASE_TEXT[p] || p : '空闲'
})
const meName = computed(() => {
  const me = lcs.summoner.me
  if (!lcs.isConnected || !me) return ''
  return me.gameName ? `${me.gameName}${me.tagLine ? `#${me.tagLine}` : ''}` : me.displayName
})

const go = (name: 'aram' | 'tft') => {
  wm.mainWindow.navigate({ name }).catch(() => {})
}
</script>

<style scoped>
.aux-idle {
  height: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  font-size: 13px;
}

.status-line {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 2px 4px;
  border-bottom: 1px solid color-mix(in srgb, var(--rg-accent) 40%, transparent);
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.dot.on {
  background: #3ecf8e;
  box-shadow: 0 0 6px rgba(62, 207, 142, 0.6);
}
.dot.pending {
  background: #e6b450;
}
.dot.off {
  background: #8a8f98;
}
.conn {
  font-weight: 600;
}
.phase {
  margin-left: auto;
  font-size: 12px;
  color: var(--rg-accent2);
}

.card {
  padding: 9px 12px;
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
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.card.me {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.card .label {
  font-size: 12px;
  opacity: 0.6;
}
.card .value {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  flex: 1;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.title {
  font-weight: 600;
}
.btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.btns > * {
  width: 100%;
}
.muted {
  opacity: 0.6;
}
.small {
  font-size: 11.5px;
}
.foot {
  margin-top: auto;
  text-align: center;
  padding-bottom: 2px;
}
</style>
