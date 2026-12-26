import { type AkariRelease, AkariReleaseSchema } from '@shared/shards/akari-api'
import axios from 'axios'

import type { AkariApiMainContext } from './context'
import {
  APP_ONLY_ARTIFACT_RE,
  SHA256SUMS_ASSET,
  UPDATE_GITHUB_REPO,
  expandedAssetsUrl,
  githubReleaseToAkariRelease,
  isUpdateRepoConfigured,
  latestReleaseApiUrl,
  latestReleasePageUrl,
  parseExpandedAssets,
  parseSha256Sums,
  parseTagFromReleaseUrl,
  webReleaseToGithubRelease
} from './github-release'

export class AkariApiReleaseLoader {
  private _updatePromise: Promise<AkariRelease> | null = null

  constructor(private readonly _context: AkariApiMainContext) {}

  updateLatestRelease() {
    if (this._updatePromise) {
      return this._updatePromise
    }

    this._context.state.setUpdatingLatestRelease(true)

    const updatePromise = this._fetchLatestRelease()
      .then((release) => {
        this._context.state.setLatestRelease(release)
        this._context.logger.info('Updated latest release')
        return release
      })
      .catch((error) => {
        this._context.logger.warn('Update latest release failed', error)
        throw error
      })
      .finally(() => {
        this._context.state.setUpdatingLatestRelease(false)
        if (this._updatePromise === updatePromise) {
          this._updatePromise = null
        }
      })

    this._updatePromise = updatePromise
    return updatePromise
  }

  private async _fetchLatestRelease(): Promise<AkariRelease> {
    // 自用版：只从自己的 GitHub 仓库检查更新，不再访问 Akari 官方更新服务器
    if (!isUpdateRepoConfigured()) {
      throw new Error(`Update repository is not configured: ${UPDATE_GITHUB_REPO}`)
    }

    try {
      const response = await axios.get(latestReleaseApiUrl(), {
        timeout: 15000,
        headers: { Accept: 'application/vnd.github+json' }
      })
      return AkariReleaseSchema.parse(githubReleaseToAkariRelease(response.data))
    } catch (error) {
      // API 被限流（403/429）或不可用时，改走网页读取，用户无感
      this._context.logger.warn('GitHub API failed, falling back to release pages', error)
      return this._fetchLatestReleaseFromPages()
    }
  }

  private async _fetchLatestReleaseFromPages(): Promise<AkariRelease> {
    const latest = await axios.get(latestReleasePageUrl(), {
      timeout: 15000,
      maxRedirects: 0,
      responseType: 'text',
      validateStatus: (s) => s >= 200 && s < 400
    })

    const tag =
      parseTagFromReleaseUrl(latest.headers['location']) ??
      parseTagFromReleaseUrl(latest.request?.res?.responseUrl)

    if (!tag) {
      throw new Error('Cannot resolve latest release tag from GitHub page')
    }

    const page = await axios.get<string>(expandedAssetsUrl(tag), {
      timeout: 15000,
      responseType: 'text'
    })

    const parsed = parseExpandedAssets(page.data, tag)

    // 发布说明（CI 上传的 release-notes.md；走下载地址，不受 API 限流）
    let body = ''
    const notes = parsed.find((a) => a.name.toLowerCase() === 'release-notes.md')
    if (notes) {
      try {
        const r = await axios.get<string>(notes.url, {
          timeout: 10000,
          responseType: 'text',
          maxRedirects: 5
        })
        body = typeof r.data === 'string' ? r.data.slice(0, 20000) : ''
      } catch {
        // 拿不到说明不影响更新
      }
    }

    // 1.6.64：校验值（CI 上传的 SHA256SUMS.txt），没有它在线更新会因缺校验值被拒
    let sums = new Map<string, string>()
    const sumsAsset = parsed.find((a) => a.name === SHA256SUMS_ASSET)
    if (sumsAsset) {
      try {
        const r = await axios.get<string>(sumsAsset.url, {
          timeout: 10000,
          responseType: 'text',
          maxRedirects: 5
        })
        sums = parseSha256Sums(typeof r.data === 'string' ? r.data : '')
      } catch (error) {
        this._context.logger.warn('Failed to read SHA256SUMS.txt from release page', error)
      }
    }

    const assets = await Promise.all(
      parsed
        // 1.6.64：小更新包（*-app-electron*.tar.gz）也要，原来网页方式只认 .7z
        .filter((a) => a.name.toLowerCase().endsWith('.7z') || APP_ONLY_ARTIFACT_RE.test(a.name))
        .map(async (a) => {
          let size = 0
          try {
            const head = await axios.head(a.url, { timeout: 15000, maxRedirects: 5 })
            size = Number(head.headers['content-length']) || 0
          } catch {
            // 拿不到大小不影响下载
          }
          return { ...a, size }
        })
    )

    return AkariReleaseSchema.parse(
      githubReleaseToAkariRelease(webReleaseToGithubRelease(tag, assets, body, sums))
    )
  }
}
