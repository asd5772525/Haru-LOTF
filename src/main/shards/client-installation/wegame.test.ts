import { describe, expect, it } from 'vitest'

import { firstExisting, parseRegQueryValue, toWeGameExe, wegameCandidates } from './wegame'

describe('wegame path resolution', () => {
  it('normalises dir / exe / quoted paths', () => {
    expect(toWeGameExe('D:\\WeGame')).toBe('D:\\WeGame\\wegame.exe')
    expect(toWeGameExe('"D:\\WeGame\\wegame.exe"')).toBe('D:\\WeGame\\wegame.exe')
    expect(toWeGameExe('  ')).toBeNull()
    expect(toWeGameExe(null)).toBeNull()
  })

  it('parses reg query output', () => {
    const out =
      '\r\nHKEY_CURRENT_USER\\Software\\Tencent\\WeGame\r\n    InstallPath    REG_SZ    E:\\Program Files\\WeGame\r\n    Version    REG_SZ    5.1\r\n'
    expect(parseRegQueryValue(out)).toBe('E:\\Program Files\\WeGame')
    expect(parseRegQueryValue('ERROR: not found')).toBeNull()
  })

  it('orders candidates: custom → detected → registry → common dirs, deduped', () => {
    const c = wegameCandidates({
      custom: 'F:\\Tools\\wegame.exe',
      detected: 'E:\\Program Files\\WeGame\\wegame.exe',
      regInstallPaths: ['E:\\Program Files\\WeGame', 'D:\\WeGame'],
      drives: ['C:', 'D:']
    })
    expect(c.slice(0, 3)).toEqual([
      'F:\\Tools\\wegame.exe',
      'E:\\Program Files\\WeGame\\wegame.exe',
      'D:\\WeGame\\wegame.exe'
    ])
    expect(c).toContain('C:\\Program Files (x86)\\WeGame\\wegame.exe')
    expect(c.filter((x) => x.toLowerCase() === 'd:\\wegame\\wegame.exe')).toHaveLength(1)
  })

  it('picks the first existing candidate', async () => {
    const c = wegameCandidates({ regInstallPaths: [], drives: ['C:', 'D:'] })
    const hit = await firstExisting(c, async (p) => p === 'D:\\Program Files\\WeGame\\wegame.exe')
    expect(hit).toBe('D:\\Program Files\\WeGame\\wegame.exe')
    expect(await firstExisting(c, async () => false)).toBeNull()
  })
})
