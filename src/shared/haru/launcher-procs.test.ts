import { describe, expect, it } from 'vitest'

import { anyLauncherRunning, parseLauncherProcs } from './launcher-procs'

const csv = (...names: string[]) =>
  names.map((n) => `"${n}","123","Console","1","10,000 K"`).join('\r\n')

describe('parseLauncherProcs', () => {
  it('detects wegame / lol / tft', () => {
    expect(parseLauncherProcs(csv('explorer.exe', 'wegame.exe'))).toEqual({
      wegame: true,
      lol: false,
      tft: false
    })
    expect(parseLauncherProcs(csv('LeagueClientUx.exe'))).toEqual({
      wegame: false,
      lol: true,
      tft: false
    })
    expect(parseLauncherProcs(csv('League of Legends.exe')).lol).toBe(true)
    expect(parseLauncherProcs(csv('TFT-Win64-Shipping.exe')).tft).toBe(true)
  })
  it('ignores unrelated processes', () => {
    const p = parseLauncherProcs(csv('Client.exe', 'chrome.exe', 'WeGameLauncherHelper.exe'))
    expect(anyLauncherRunning(p)).toBe(false)
    expect(anyLauncherRunning(null)).toBe(false)
  })
})
