import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AkariApiMainContext } from './context'
import { AkariApiReleaseLoader } from './release-loader'
import { AkariApiState } from './state'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('axios', () => ({ default: { get } }))
vi.mock('./github-release', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./github-release')>()
  return {
    ...actual,
    isUpdateRepoConfigured: () => true,
    latestReleaseApiUrl: () => 'https://api.github.com/repos/me/repo/releases/latest'
  }
})

const githubRelease = {
  tag_name: 'v1.6.0',
  body: '更新内容',
  published_at: '2026-12-11T10:00:00Z',
  assets: [
    {
      name: 'league-akari-win-x64-1.6.0.7z',
      size: 2048,
      content_type: 'application/octet-stream',
      browser_download_url: 'https://github.com/me/repo/releases/download/v1.6.0/a.7z'
    }
  ]
}

function createContext() {
  return {
    api: { getLatestRelease: vi.fn() },
    appCommon: { settings: { locale: 'zh-CN' } },
    logger: { info: vi.fn(), warn: vi.fn() },
    state: new AkariApiState()
  } as unknown as AkariApiMainContext
}

afterEach(() => {
  get.mockReset()
})

describe('release loader (GitHub)', () => {
  it('reads the latest release from GitHub and never calls the Akari API', async () => {
    get.mockResolvedValue({ data: githubRelease })
    const context = createContext()
    const release = await new AkariApiReleaseLoader(context).updateLatestRelease('zh-CN')

    expect(get).toHaveBeenCalledWith(
      'https://api.github.com/repos/me/repo/releases/latest',
      expect.anything()
    )
    expect((context.api as any).getLatestRelease).not.toHaveBeenCalled()
    expect(release.version).toBe('1.6.0')
    expect(context.state.latestRelease?.artifacts[0].fileName).toBe('league-akari-win-x64-1.6.0.7z')
    expect(context.state.isUpdatingLatestRelease).toBe(false)
  })

  it('shares an in-flight request', async () => {
    get.mockResolvedValue({ data: githubRelease })
    const loader = new AkariApiReleaseLoader(createContext())
    const a = loader.updateLatestRelease('zh-CN')
    const b = loader.updateLatestRelease('zh-CN')
    expect(a).toBe(b)
    await a
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('reports failures', async () => {
    get.mockRejectedValue(new Error('offline'))
    const context = createContext()
    await expect(new AkariApiReleaseLoader(context).updateLatestRelease('zh-CN')).rejects.toThrow(
      'offline'
    )
    expect(context.logger.warn).toHaveBeenCalled()
  })
})
