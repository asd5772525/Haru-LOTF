<template>
  <TabbedPage :icon="Trophy" title="云顶之弈" :tabs="tabs" route-name="tft" default-tab="lineups" />
</template>

<script setup lang="ts">
import { Calculator, Code, Currency, Trophy, Tools } from '@vicons/carbon'
import { RecentlyViewed } from '@vicons/carbon'
import { ListAlt } from '@vicons/fa'

import TabbedPage, { TabConfig } from '@main-window/components/TabbedPage.vue'

import EconomyCalc from './EconomyCalc.vue'
import ItemsTraits from './ItemsTraits.vue'
import LineupRanking from './LineupRanking.vue'
import MatchHistory from './MatchHistory.vue'
import RollCalculator from './RollCalculator.vue'
import TeamCodeTool from './TeamCodeTool.vue'

const tabs: TabConfig[] = [
  { key: 'lineups', name: '阵容排行', icon: ListAlt, component: LineupRanking },
  { key: 'team-code', name: '阵容码 / 拿牌提醒', icon: Code, component: TeamCodeTool },
  { key: 'roll', name: '追三计算', icon: Calculator, component: RollCalculator },
  { key: 'economy', name: '升级与利息', icon: Currency, component: EconomyCalc },
  { key: 'history', name: '我的战绩', icon: RecentlyViewed, component: MatchHistory },
  { key: 'reference', name: '装备与羁绊', icon: Tools, component: ItemsTraits }
]
</script>
