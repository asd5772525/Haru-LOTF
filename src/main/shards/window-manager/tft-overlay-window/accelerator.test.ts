import { describe, expect, it } from 'vitest'

import { shortcutIdToAccelerator } from './accelerator'

describe('shortcutIdToAccelerator', () => {
  it('converts akari shortcut ids', () => {
    expect(shortcutIdToAccelerator('LeftShift+LeftAlt+T')).toBe('Shift+Alt+T')
    expect(shortcutIdToAccelerator('LeftControl+F5')).toBe('Control+F5')
    expect(shortcutIdToAccelerator('RightAlt+Numpad3')).toBe('Alt+num3')
    expect(shortcutIdToAccelerator('LeftShift+LeftAlt')).toBeNull()
    expect(shortcutIdToAccelerator('A+B')).toBeNull()
    expect(shortcutIdToAccelerator('Foo+T')).toBeNull()
  })
})
