import { describe, expect, it } from 'vitest'

import {
  cdragonAssetUrl,
  filterMythicSkins,
  mythicOrder,
  mythicShuffle,
  mythicSplashSrc,
  splashEvictions
} from './mythic-splash'

describe('1.6.82 臻彩轮播', () => {
  it('maps LCU asset paths to CommunityDragon (lowercased)', () => {
    expect(
      cdragonAssetUrl(
        '/lol-game-data/assets/ASSETS/Characters/Leblanc/Skins/Skin29/Images/leblanc_splash_centered_29.jpg'
      )
    ).toBe(
      'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/characters/leblanc/skins/skin29/images/leblanc_splash_centered_29.jpg'
    )
    expect(cdragonAssetUrl('')).toBeNull()
    expect(cdragonAssetUrl(null)).toBeNull()
  })

  it('keeps only kMythic, non-base skins with a splash, deduped', () => {
    const raw = {
      '1000': {
        id: 1000,
        name: '经典',
        rarity: 'kNoRarity',
        isBase: true,
        splashPath: '/lol-game-data/assets/a.jpg'
      },
      '7029': {
        id: 7029,
        name: '至臻 魔女 乐芙兰',
        rarity: 'kMythic',
        splashPath: '/lol-game-data/assets/B.jpg'
      },
      '7030': { id: 7030, name: '无图', rarity: 'kMythic' },
      '103': { id: 103, name: '史诗', rarity: 'kEpic', splashPath: '/lol-game-data/assets/c.jpg' }
    }
    const r = filterMythicSkins(raw)
    expect(r).toEqual([
      {
        id: 7029,
        name: '至臻 魔女 乐芙兰',
        url: 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/b.jpg'
      }
    ])
    expect(filterMythicSkins([raw['7029'], raw['7029']])).toHaveLength(1)
    expect(filterMythicSkins(null)).toEqual([])
    expect(mythicSplashSrc(7029)).toBe('akari://haru-splash/7029')
  })

  it('cache keeps the newest 6', () => {
    const files = Array.from({ length: 8 }, (_, i) => ({ name: `${i}.jpg`, at: i }))
    expect(splashEvictions(files)).toEqual(['1.jpg', '0.jpg'])
  })

  it('daily order is stable and a permutation', () => {
    const l = [1, 2, 3, 4, 5, 6]
    expect(mythicOrder(l, 20000)).toEqual(mythicOrder(l, 20000))
    expect([...mythicOrder(l, 20000)].sort()).toEqual(l)
  })

  it('random order is a permutation and follows rand', () => {
    const l = [1, 2, 3, 4, 5, 6]
    expect([...mythicShuffle(l)].sort()).toEqual(l)
    expect(mythicShuffle(l, () => 0)).toEqual([2, 3, 4, 5, 6, 1])
  })
})
