import { describe, expect, it, vi } from 'vitest'

import { filterPortableSettings } from './settings-json-file-service'

vi.mock('electron', () => ({ app: { getPath: () => '/tmp' } }))
vi.mock('node:original-fs', async () => {
  const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
  return { ...fs, default: fs }
})

describe('设置备份不含连接凭据（LeagueAkari 699df2a）', () => {
  it('导出 / 导入时去掉 lastConnectedClient', () => {
    expect(
      filterPortableSettings([
        { key: 'league-client-main/autoConnect', value: true },
        { key: 'league-client-main/lastConnectedClient', value: { pid: 1, authToken: 's' } },
        { key: 'auto-gameflow-main/autoAcceptEnabled', value: true }
      ])
    ).toEqual([
      { key: 'league-client-main/autoConnect', value: true },
      { key: 'auto-gameflow-main/autoAcceptEnabled', value: true }
    ])
  })
})
