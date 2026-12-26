import { AkariReleaseSchema } from '@shared/shards/akari-api'
import { describe, expect, it } from 'vitest'

import { HARU_GITHUB_REPO } from '../../../shared/haru/repo'
import {
  isSupportedWin32X64Artifact,
  resolveSelfUpdateReleaseInfo
} from '../self-update/release-info'
import {
  UPDATE_GITHUB_REPO,
  githubReleaseToAkariRelease,
  isUpdateRepoConfigured,
  parseExpandedAssets,
  parseSha256Sums,
  parseTagFromReleaseUrl,
  resolveUpdateRepo,
  webReleaseToGithubRelease
} from './github-release'

const release = {
  tag_name: 'v1.6.0',
  body: '更新说明',
  published_at: '2026-12-11T10:00:00Z',
  assets: [
    {
      name: 'haru-lotf-win-x64-1.6.0.7z',
      size: 123,
      content_type: 'application/octet-stream',
      browser_download_url:
        'https://github.com/me/repo/releases/download/v1.6.0/haru-lotf-win-x64-1.6.0.7z',
      digest: 'sha256:abc'
    },
    {
      name: 'SHA256SUMS.txt',
      size: 1,
      content_type: 'text/plain',
      browser_download_url: 'https://github.com/me/repo/releases/download/v1.6.0/SHA256SUMS.txt'
    }
  ]
}

describe('github release adapter', () => {
  it('maps a GitHub release into a valid Akari release', () => {
    const r = githubReleaseToAkariRelease(release)
    expect(AkariReleaseSchema.parse(r)).toBeTruthy()
    expect(r.version).toBe('1.6.0')
    expect(r.artifacts).toHaveLength(1)
    expect(r.artifacts[0].sha256).toBe('abc')
    expect(isSupportedWin32X64Artifact(r.artifacts[0])).toBe(true)
  })

  it('is seen as an update by the self updater', () => {
    const info = resolveSelfUpdateReleaseInfo(githubReleaseToAkariRelease(release), '1.5.1', {
      platform: 'win32',
      arch: 'x64'
    })
    expect(info?.isNew).toBe(true)
    expect(info?.isUpdateSupported).toBe(true)
  })

  it('detects the placeholder repo', () => {
    expect(isUpdateRepoConfigured('__UPDATE_GITHUB_REPO__')).toBe(false)
    expect(isUpdateRepoConfigured('me/my-repo')).toBe(true)
  })
})

describe('内置更新仓库', () => {
  it('CI 未替换占位符时用内置仓库', () => {
    expect(resolveUpdateRepo('__UPDATE_GITHUB_REPO__')).toBe('asd5772525/Haru-LOTF')
    expect(HARU_GITHUB_REPO).toBe('asd5772525/Haru-LOTF')
    expect(UPDATE_GITHUB_REPO).toBe('asd5772525/Haru-LOTF')
  })

  it('CI 注入了仓库时以 CI 为准', () => {
    expect(resolveUpdateRepo('someone/fork')).toBe('someone/fork')
  })
})

describe('github release page fallback', () => {
  it('parses tag from redirect url', () => {
    expect(
      parseTagFromReleaseUrl('https://github.com/asd5772525/Haru-LOTF/releases/tag/v1.6.10')
    ).toBe('v1.6.10')
    expect(parseTagFromReleaseUrl('https://github.com/asd5772525/Haru-LOTF/releases')).toBeNull()
    expect(parseTagFromReleaseUrl(undefined)).toBeNull()
  })

  it('parses asset links from expanded_assets html', () => {
    const html = `
      <a href="/asd5772525/Haru-LOTF/releases/download/v1.6.10/haru-lotf-setup-1.6.10.exe">x</a>
      <a href="/asd5772525/Haru-LOTF/releases/download/v1.6.10/haru-lotf-win-x64-1.6.10.7z">y</a>
      <a href="/asd5772525/Haru-LOTF/releases/download/v1.6.10/haru-lotf-win-x64-1.6.10.7z">dup</a>
      <a href="/asd5772525/Haru-LOTF/archive/refs/tags/v1.6.10.zip">src</a>`
    const assets = parseExpandedAssets(html, 'v1.6.10', 'asd5772525/Haru-LOTF')
    expect(assets.map((a) => a.name)).toEqual([
      'haru-lotf-setup-1.6.10.exe',
      'haru-lotf-win-x64-1.6.10.7z'
    ])
    const release = githubReleaseToAkariRelease(
      webReleaseToGithubRelease(
        'v1.6.10',
        assets.map((a) => ({ ...a, size: 100 }))
      )
    )
    expect(release.version).toBe('1.6.10')
    expect(release.artifacts).toHaveLength(1)
    expect(release.artifacts[0].downloadUrl).toBe(
      'https://github.com/asd5772525/Haru-LOTF/releases/download/v1.6.10/haru-lotf-win-x64-1.6.10.7z'
    )
    expect(release.artifacts[0].sha256).toBeNull()
  })

  it('fills SHA256 from SHA256SUMS.txt on the web fallback (1.6.64)', () => {
    const hex = 'a'.repeat(64)
    const sums = parseSha256Sums(
      `${hex}  haru-lotf-win-x64-1.6.64.7z\r\n${'B'.repeat(64)} *haru-lotf-win-x64-1.6.64-app-electron41.9.2.tar.gz\njunk line\n`
    )
    expect(sums.get('haru-lotf-win-x64-1.6.64.7z')).toBe(hex)
    expect(sums.get('haru-lotf-win-x64-1.6.64-app-electron41.9.2.tar.gz')).toBe('b'.repeat(64))
    const release = githubReleaseToAkariRelease(
      webReleaseToGithubRelease(
        'v1.6.64',
        [
          { name: 'haru-lotf-win-x64-1.6.64.7z', url: 'https://x/a.7z', size: 1 },
          {
            name: 'haru-lotf-win-x64-1.6.64-app-electron41.9.2.tar.gz',
            url: 'https://x/a.tar.gz',
            size: 1
          }
        ],
        '',
        sums
      )
    )
    expect(release.artifacts.map((a) => a.sha256)).toEqual([hex, 'b'.repeat(64)])
  })
})
