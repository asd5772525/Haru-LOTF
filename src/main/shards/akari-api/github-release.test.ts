import { AkariReleaseSchema } from '@shared/shards/akari-api'
import { describe, expect, it } from 'vitest'

import {
  isSupportedWin32X64Artifact,
  resolveSelfUpdateReleaseInfo
} from '../self-update/release-info'
import { githubReleaseToAkariRelease, isUpdateRepoConfigured } from './github-release'

const release = {
  tag_name: 'v1.6.0',
  body: '更新说明',
  published_at: '2026-12-11T10:00:00Z',
  assets: [
    {
      name: 'league-akari-win-x64-1.6.0.7z',
      size: 123,
      content_type: 'application/octet-stream',
      browser_download_url:
        'https://github.com/me/repo/releases/download/v1.6.0/league-akari-win-x64-1.6.0.7z',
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
