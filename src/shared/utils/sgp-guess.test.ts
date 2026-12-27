import { describe, expect, it } from 'vitest'

import { guessTencentSgpServer } from './sgp'

describe('guessTencentSgpServer', () => {
  it('guesses an address for unknown Tencent servers', () => {
    expect(guessTencentSgpServer('TENCENT_XY200')).toEqual({
      matchHistory: 'https://xy200-sgp.lol.qq.com:21019',
      common: 'https://xy200-sgp.lol.qq.com:21019',
      isTencent: true
    })
  })

  it('ignores non-Tencent servers', () => {
    expect(guessTencentSgpServer('KR')).toBeNull()
    expect(guessTencentSgpServer('')).toBeNull()
  })
})
