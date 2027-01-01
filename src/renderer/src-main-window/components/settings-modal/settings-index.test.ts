import { describe, expect, it } from 'vitest'

import {
  SETTINGS_ENTRIES,
  SETTINGS_TABS,
  resolveSettingsTarget,
  searchSettings,
  tabCountLabel
} from './settings-index'

describe('settings-index', () => {
  it('has 6 tabs and every entry has a unique id in a known tab', () => {
    expect(SETTINGS_TABS.map((t) => t.label)).toEqual([
      '通用',
      '大乱斗',
      '云顶',
      '自动化',
      '小窗与快捷键',
      '关于与更新'
    ])
    const ids = SETTINGS_ENTRIES.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    const tabs = new Set(SETTINGS_TABS.map((t) => t.key))
    expect(SETTINGS_ENTRIES.every((e) => tabs.has(e.tab))).toBe(true)
  })

  it('each setting lives in one place (labels are unique)', () => {
    const labels = SETTINGS_ENTRIES.map((e) => e.label)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('removed settings are gone', () => {
    const labels = SETTINGS_ENTRIES.map((e) => e.label).join('|')
    expect(labels).not.toContain('打野偏好')
    expect(labels).not.toContain('战绩项显示边框')
    expect(labels).not.toContain('打开 / 关闭小窗')
  })

  it('maps legacy tab ids used by deep links', () => {
    expect(resolveSettingsTarget('automation')).toEqual({ tab: 'automation' })
    expect(resolveSettingsTarget('ongoing-game')).toEqual({ tab: 'aram', anchor: 'aram.ogEnabled' })
    expect(resolveSettingsTarget('misc').tab).toBe('general')
    expect(resolveSettingsTarget('basic').tab).toBe('general')
    expect(resolveSettingsTarget('about').tab).toBe('about')
    expect(resolveSettingsTarget('tft')).toEqual({ tab: 'tft' })
    expect(resolveSettingsTarget('auto.accept')).toEqual({ tab: 'automation', anchor: 'auto.accept' })
    expect(resolveSettingsTarget('nope').tab).toBe('general')
    expect(resolveSettingsTarget(undefined).tab).toBe('general')
  })

  it('searches labels, sections, keywords; label prefix ranks first', () => {
    const r = searchSettings('自动接受')
    expect(r[0].id).toBe('auto.accept')
    expect(searchSettings('快捷键').every((e) => e.tab === 'windows')).toBe(true)
    expect(searchSettings('快捷键').length).toBeGreaterThanOrEqual(4)
    // 别名：旧名字「自动英雄配置」能找到合并后的那一项
    expect(searchSettings('自动英雄配置').map((e) => e.id)).toContain('aram.champOverride')
    // 多个词都要命中
    expect(searchSettings('小窗 透明')[0].id).toBe('tft.overlayOpacity')
    expect(searchSettings('PROXY').map((e) => e.id)).toEqual(['about.proxy'])
    expect(searchSettings('   ')).toEqual([])
    expect(searchSettings('完全不存在的设置')).toEqual([])
  })

  it('tab counts mark advanced groups', () => {
    expect(tabCountLabel('general')).toBe('12') // 1.6.60：去掉语言设置项；1.6.65：加话多程度；1.6.97：去掉复活倒计时
    expect(tabCountLabel('automation')).toBe('5 + 高级')
    expect(tabCountLabel('about')).toMatch(/\+ 高级$/)
  })

  it('1.6.97：复活倒计时、技能计时器窗口、对局叠加窗口已移除，搜不到', () => {
    const ids = SETTINGS_ENTRIES.map((e) => e.id)
    for (const id of ['general.respawnTimer', 'win.ogWindow', 'win.keyOgWindow', 'win.cdEnabled'])
      expect(ids).not.toContain(id)
  })

  it('1.6.60：画面点击兜底已移除，搜不到', () => {
    const ids = SETTINGS_ENTRIES.map((e) => e.id)
    expect(ids).not.toContain('auto.tftScreenClick')
    expect(ids).not.toContain('auto.tftScreenClickFrames')
  })

  it('topbar-mirrored rows are tagged', () => {
    const topbar = SETTINGS_ENTRIES.filter((e) => e.topbar).map((e) => e.id)
    expect(topbar).toEqual(
      expect.arrayContaining(['auto.accept', 'tft.overlayAutoShow', 'aram.autoSelect'])
    )
  })

  it('1.6.38 音效 / WeGame / 装备页 / 海克斯小窗能搜到', () => {
    expect(searchSettings('音效').map((e) => e.id)).toEqual(
      expect.arrayContaining(['general.connectSound', 'general.acceptSound', 'general.updateSound', 'general.praiseSound'])
    )
    expect(searchSettings('连接成功').map((e) => e.id)).toContain('general.connectSound')
    expect(searchSettings('哈鲁哥真帅').map((e) => e.id)).toEqual(['general.praiseSound'])
    expect(searchSettings('wegame').map((e) => e.id)).toContain('general.wegamePath')
    expect(searchSettings('自动注入').map((e) => e.id)).toContain('aram.autoItems')
    expect(searchSettings('海克斯').map((e) => e.id)).toContain('aram.augmentOverlay')
  })
})
