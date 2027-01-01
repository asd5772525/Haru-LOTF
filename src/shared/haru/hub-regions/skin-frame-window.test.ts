import { describe, expect, it } from 'vitest'

import { SKIN_FRAME_WINDOW, skinArtBox } from './skin-frame-window'

describe('1.6.100 皮肤框窗口', () => {
  it('covers all 14 regions', () => {
    expect(Object.keys(SKIN_FRAME_WINDOW)).toHaveLength(14)
  })
  it('maps window to percent box with pad', () => {
    expect(skinArtBox('freljord')).toEqual({
      left: '29.62%',
      top: '22.50%',
      width: '40.38%',
      height: '52.75%'
    })
    expect(skinArtBox('unknown', 0).left).toBe('11.54%')
  })
})
