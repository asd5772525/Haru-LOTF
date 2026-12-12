import { ModeType, PositionType, RegionType, TierType } from '@shared/types/opgg'
import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'

export const useOpggStore = defineStore('shard:opgg-renderer', () => {
  const frontendSettings = shallowReactive({
    autoApplyRunes: false,
    autoApplyItems: false,
    autoApplySpells: false,
    /** 选人阶段自动切到英雄数据页（主窗口不抢焦点） */
    autoJumpInChampSelect: true,
    /** 选人时不弹出主窗口，只闪烁任务栏 */
    flashInsteadOfShowInChampSelect: true
  })

  const savedPreferences = shallowReactive<{
    flashPosition: 'auto' | 'd' | 'f'
    mode: ModeType
    position: PositionType
    region: RegionType
    tier: TierType
  }>({
    flashPosition: 'auto',
    mode: 'ranked',
    position: 'top',
    region: 'global',
    tier: 'all'
  })

  return {
    frontendSettings,
    savedPreferences
  }
})
