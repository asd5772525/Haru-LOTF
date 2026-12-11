import { describe, expect, it, vi } from 'vitest'

import {
  AKARI_API_BOOTSTRAP_CACHE_PATH,
  AkariApiBootstrapController
} from './bootstrap-controller'

vi.mock('electron', () => ({
  app: {
    getVersion: () => '1.5.0'
  }
}))

describe('Akari API bootstrap controller', () => {
  it('deletes a local bootstrap cache that does not match the current schema', async () => {
    const settingService = {
      jsonConfigFileExists: vi.fn().mockResolvedValue(true),
      readFromJsonConfigFile: vi.fn().mockResolvedValue({ schemaVersion: 2 }),
      writeToJsonConfigFile: vi.fn(),
      deleteJsonConfigFile: vi.fn().mockResolvedValue(undefined)
    }
    const controller = new AkariApiBootstrapController(
      settingService as never,
      { info: vi.fn(), warn: vi.fn() } as never
    )

    await controller.init()

    expect(settingService.deleteJsonConfigFile).toHaveBeenCalledWith(AKARI_API_BOOTSTRAP_CACHE_PATH)
  })
})
