import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

import { migrateLegacyConfigDir } from './settings-json-file-service'

vi.mock('electron', () => ({ app: { getPath: () => os.tmpdir() } }))
vi.mock('node:original-fs', async () => {
  const real = await import('node:fs')
  return { default: real.default ?? real }
})
vi.mock('../storage', () => ({ StorageMain: class {} }))
vi.mock('../storage/entities/Settings', () => ({ Setting: class {} }))
vi.mock('../ipc', () => ({ AkariIpcError: class extends Error {} }))

describe('migrateLegacyConfigDir', () => {
  it('renames AkariConfig to HaruConfig once, never overwriting', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'haru-cfg-'))
    fs.mkdirSync(path.join(dir, 'AkariConfig', 'ns'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'AkariConfig', 'ns', 'a.json'), '{}')

    expect(migrateLegacyConfigDir(dir)).toBe(true)
    expect(fs.existsSync(path.join(dir, 'HaruConfig', 'ns', 'a.json'))).toBe(true)
    expect(fs.existsSync(path.join(dir, 'AkariConfig'))).toBe(false)

    fs.mkdirSync(path.join(dir, 'AkariConfig'))
    expect(migrateLegacyConfigDir(dir)).toBe(false)
    expect(fs.existsSync(path.join(dir, 'AkariConfig'))).toBe(true)
  })
})
