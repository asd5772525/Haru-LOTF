import { describe, expect, it } from 'vitest'

import { FEMALE_CHAMPION_IDS, parsePrestigeList, shuffleArts } from './prestige-arts'

const script = `(function(factory){window.X=factory();})(function(){return {"1":{"heroId":64,"itemName":"龙的传人 李青 乘龙御天","instanceId":"dbe2cbf1-3ebd-454c-847d-a3d5af8fccde"},"2":{"heroId":103,"itemName":"偶像歌手 阿狸 高山杜鹃","instanceId":"f2294165-cb81-4d0d-94bd-a703c8eded59"},"3":{"heroId":"10","itemName":" 灵魂莲华 凯尔 春晓 ","instanceId":"aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"},"4":{"heroId":103,"itemName":"dup","instanceId":"f2294165-cb81-4d0d-94bd-a703c8eded59"},"5":{"heroId":99,"itemName":"bad","instanceId":"../x"}};});`

describe('prestige arts', () => {
  it('keeps female champions only, dedups, builds site3 urls', () => {
    const r = parsePrestigeList(script)
    expect(r.map((x) => x.heroId)).toEqual([103, 10])
    expect(r[1].name).toBe('灵魂莲华 凯尔 春晓')
    expect(r[0].url).toBe(
      'https://game.gtimg.cn/images/lol/act/a20230715chromahub/skin/site3-f2294165-cb81-4d0d-94bd-a703c8eded59.jpg'
    )
  })
  it('tolerates junk', () => {
    expect(parsePrestigeList('')).toEqual([])
    expect(parsePrestigeList('return {bad};')).toEqual([])
    expect(parsePrestigeList(null)).toEqual([])
  })
  it('female list has no obvious male', () => {
    for (const id of [64, 157, 86, 910, 902]) expect(FEMALE_CHAMPION_IDS.has(id)).toBe(false)
    expect(FEMALE_CHAMPION_IDS.has(103)).toBe(true)
  })
  it('shuffle is deterministic per seed and keeps items', () => {
    const a = shuffleArts([1, 2, 3, 4, 5], 42)
    expect(shuffleArts([1, 2, 3, 4, 5], 42)).toEqual(a)
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5])
  })
})
