import { describe, expect, it } from 'vitest'

import {
  type ActivityItem,
  attachChampionIds,
  decodeEntities,
  extractActivityPeriod,
  findPatchNotes,
  inferModifierTag,
  isActivityTitle,
  parseMayhemSection,
  parseNewsList,
  parsePatchPage,
  sliceH3Section,
  sniffCharset,
  sortActivities,
  summarize
} from './news'
import { detectFreebie, parseNewsList as parseNewsList2 } from './news'
import { PATCH_2623_MAYHEM_HTML, PATCH_2624_HTML } from './news.fixtures'

describe('news list', () => {
  it('parses tencent list and picks LoL patch notes newest first', () => {
    const raw = {
      status: 1,
      data: {
        result: [
          { iDocID: '1', sTitle: '19.1云顶之弈版本更新公告', sIdxTime: '2026-12-02 19:37:51' },
          { iDocID: '2', sTitle: '26.23版本更新公告', sIdxTime: '2026-11-18 19:28:48' },
          {
            iDocID: '3',
            sTitle: '26.24版本更新公告',
            sIdxTime: '2026-12-09 18:32:38',
            sCoverList: [{ url: '//static.gametalk.qq.com/a.jpg' }]
          },
          { iDocID: '', sTitle: 'x' }
        ]
      }
    }
    const items = parseNewsList(raw)
    expect(items).toHaveLength(3)
    expect(items[2].cover).toBe('https://static.gametalk.qq.com/a.jpg')
    expect(findPatchNotes(items).map((p) => p.version)).toEqual(['26.24', '26.23'])
    expect(parseNewsList(null)).toEqual([])
  })

  it('classifies activity titles', () => {
    expect(isActivityTitle('璀璨臻彩召唤活动上新')).toBe(true)
    expect(isActivityTitle('荣誉之路 限时开放')).toBe(true)
    expect(isActivityTitle('BLG冠军纪念图标&表情开放领取')).toBe(true)
    expect(isActivityTitle('26.24版本更新公告')).toBe(false)
    expect(isActivityTitle('12月11日周免英雄更新公告')).toBe(false)
    expect(isActivityTitle('2026年12月10日 不停机更新公告')).toBe(false)
    expect(isActivityTitle('冰雪节(2026)系列皮肤即将上线')).toBe(false)
  })
})

describe('patch page', () => {
  it('decodes entities', () => {
    expect(decodeEntities('15 &rarr; 20 &rArr; 3&nbsp;&#21326;')).toBe('15 → 20 ⇒ 3 华')
  })

  it('parses 26.24 (augments in <strong>name<br/>lines</strong> form) and items', () => {
    const notes = parsePatchPage(PATCH_2624_HTML, {
      version: '26.24',
      docId: '3',
      url: 'u',
      publishedAt: '2026-12-09'
    })!
    expect(notes).toBeTruthy()
    expect(notes.intro[0]).toContain('26.24版本现已上线')
    const augments = notes.groups.find((g) => g.title === '强化符文')!
    expect(augments.entries.map((e) => e.name)).toEqual([
      '远射天资',
      '黄铜爆音',
      '升级：焚天',
      '终极九头蛇',
      '将他们放倒倒倒',
      '泰坦的坚决',
      '大腕',
      '单曲红人',
      '电涌力场'
    ])
    const hydra = augments.entries.find((e) => e.name === '终极九头蛇')!
    expect(hydra.lines).toHaveLength(2)
    expect(hydra.lines[1]).toBe(
      '被动伤害：80%攻击力+2%最大生命值物理伤害 → 60%攻击力+2%最大生命值物理伤害'
    )
    const bugs = notes.groups.find((g) => g.title === 'BUG修复')!
    expect(bugs.entries).toHaveLength(0)
    expect(bugs.bullets.length).toBeGreaterThan(0)

    expect(notes.items?.entries).toEqual([
      { name: '冰脉护手', lines: ['技能急速：15 → 20'], tag: '增强' }
    ])
  })

  it('parses 26.23 (name paragraph + ul) with champion tags', () => {
    const section = sliceH3Section(PATCH_2623_MAYHEM_HTML, '海克斯大乱斗')!
    const { groups } = parseMayhemSection(section)
    expect(groups.map((g) => g.title)).toEqual(['英雄', '强化符文', '赛季之星', '系统', 'BUG修复'])
    const champs = groups[0].entries
    expect(champs).toHaveLength(10)
    const tag = (n: string) => champs.find((e) => e.name === n)!.tag
    expect(tag('布兰德')).toBe('增强') // 承受伤害 110% → 105%
    expect(tag('格温')).toBe('削弱') // 承受伤害 100% → 105%
    expect(tag('贾克斯')).toBe('削弱')
    expect(tag('拉克丝')).toBe('增强')
    const augments = groups[1].entries
    expect(augments[0]).toMatchObject({ name: '坚不可破', tag: '新增' })
    expect(augments[0].lines[0]).toContain('获得20护甲')
    expect(augments.find((e) => e.name === '拯救')!.lines).toEqual(['冷却时间：90秒 ⇒ 50秒'])
    expect(groups[2].entries.find((e) => e.name === '真实伤害')).toBeTruthy()
    expect(groups[3].entries[0].name).toBe('防御塔镀层')
    expect(groups[3].entries[0].lines.join('')).toContain('120护甲')

    attachChampionIds(groups, [
      { heroId: '63', name: '复仇焰魂', title: '布兰德', alias: 'Brand' },
      { heroId: '24', name: '武器大师', title: '贾克斯', alias: 'Jax' }
    ])
    expect(champs.find((e) => e.name === '布兰德')!.championId).toBe(63)
    expect(champs.find((e) => e.name === '贾克斯')!.championId).toBe(24)
  })

  it('infers tags only from clean single-number lines', () => {
    expect(inferModifierTag(['冷却时间：90秒 ⇒ 50秒'])).toBe('增强')
    expect(inferModifierTag(['承受伤害：97% ⇒ 100%', '造成伤害：105% ⇒ 100%'])).toBe('削弱')
    expect(inferModifierTag(['造成伤害：93% ⇒ 95%', '承受伤害：105% ⇒ 100%'])).toBe('增强')
    expect(inferModifierTag(['触发伤害：17%已损失生命值 → (75-275) +10%已损失生命值'])).toBeNull()
  })

  it('returns null when page has neither section', () => {
    expect(
      parsePatchPage('<h3>英雄</h3>', { version: '1', docId: '1', url: '', publishedAt: '' })
    ).toBe(null)
  })
})

describe('activities', () => {
  it('extracts periods', () => {
    expect(
      extractActivityPeriod('活动时间： 2026年12月11日——2026年12月31日 活动入口', 2026)
    ).toEqual({
      startAt: '2026-12-11T00:00:00+08:00',
      endAt: '2026-12-31T23:59:00+08:00'
    })
    expect(
      extractActivityPeriod('活动时间: 2026年11月19日10:00-2026年11月23日9:59', 2026)?.endAt
    ).toBe('2026-11-23T09:59:00+08:00')
    // 没写年份且跨年
    expect(extractActivityPeriod('活动时间：12月20日-1月6日', 2026)?.endAt).toBe(
      '2027-01-06T23:59:00+08:00'
    )
    // 多段取最晚结束
    expect(
      extractActivityPeriod(
        '活动时间: 2026年11月11日—2026年12月20日 …… 活动时间: 2026年11月19日10:00-2026年11月23日9:59',
        2026
      )?.endAt
    ).toBe('2026-12-20T23:59:00+08:00')
    expect(extractActivityPeriod('召唤师可以参与12月1日上线的幸运之门召唤活动', 2026)).toBeNull()
  })

  it('sorts by deadline, undated last, drops ended', () => {
    const base = { url: '', cover: null, startAt: null, summary: '' }
    const items: ActivityItem[] = [
      {
        ...base,
        docId: 'a',
        title: 'a',
        publishedAt: '2026-12-01',
        endAt: '2026-12-31T23:59:00+08:00'
      },
      { ...base, docId: 'b', title: 'b', publishedAt: '2026-12-02', endAt: null },
      {
        ...base,
        docId: 'c',
        title: 'c',
        publishedAt: '2026-12-03',
        endAt: '2026-12-20T23:59:00+08:00'
      },
      {
        ...base,
        docId: 'd',
        title: 'd',
        publishedAt: '2026-11-01',
        endAt: '2026-11-23T09:59:00+08:00'
      },
      { ...base, docId: 'e', title: 'e', publishedAt: '2026-12-05', endAt: null }
    ]
    const now = Date.parse('2026-12-13T09:00:00+08:00')
    expect(sortActivities(items, now).map((i) => i.docId)).toEqual(['c', 'a', 'e', 'b'])
  })

  it('summarizes and sniffs charset', () => {
    expect(
      summarize('亲爱的召唤师：\n新一期璀璨臻彩召唤活动上线，至臻皮肤限时加入特等奖池。')
    ).toBe('新一期璀璨臻彩召唤活动上线，至臻皮肤限时加入特等奖池。')
    expect(sniffCharset('<meta charset="utf-8">', 'https://lol.qq.com/act/x')).toBe('utf-8')
    expect(sniffCharset('', 'https://lol.qq.com/gicp/news/410/1.html')).toBe('gbk')
  })
})

describe('detectFreebie', () => {
  it('marks free claimable rewards', () => {
    expect(
      detectFreebie('BLG冠军纪念图标&表情开放领取', '活动期间登录游戏即可领取冠军图标与表情')
    ).toEqual({
      rewards: ['图标', '表情']
    })
    expect(detectFreebie('冰雪节活动', '完成任务可获得永久皮肤和宝箱')!.rewards).toEqual([
      '皮肤',
      '宝箱'
    ])
  })
  it('ignores paid gacha / discounts and plain news', () => {
    expect(detectFreebie('璀璨臻彩召唤活动上新', '召唤可获得皮肤，免费领取一次')).toBeNull()
    expect(detectFreebie('荣誉之路 限时开放', '对局获得荣誉点数')).toBeNull()
    expect(
      parseNewsList2({
        data: {
          items: [
            { iDocID: '1', sTitle: 't', sCreated: '2026-12-11 10:00:00', sIMGNew: 'http://a/b.jpg' }
          ]
        }
      })
    ).toEqual([{ docId: '1', title: 't', time: '2026-12-11 10:00:00', cover: 'https://a/b.jpg' }])
  })
})
