import {
  type AkariApiLanguage,
  type AkariRelease,
  AkariReleaseSchema
} from '@shared/shards/akari-api'
import axios from 'axios'

import type { AkariApiMainContext } from './context'
import {
  UPDATE_GITHUB_REPO,
  githubReleaseToAkariRelease,
  isUpdateRepoConfigured,
  latestReleaseApiUrl
} from './github-release'

export class AkariApiReleaseLoader {
  private _updatePromise: Promise<AkariRelease> | null = null

  constructor(private readonly _context: AkariApiMainContext) {}

  updateLatestRelease(language: AkariApiLanguage) {
    if (this._updatePromise) {
      return this._updatePromise
    }

    this._context.state.setUpdatingLatestRelease(true)

    const updatePromise = this._fetchLatestRelease(language)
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

  private async _fetchLatestRelease(_language: AkariApiLanguage): Promise<AkariRelease> {
    // 自用版：只从自己的 GitHub 仓库检查更新，不再访问 Akari 官方更新服务器
    if (!isUpdateRepoConfigured()) {
      throw new Error(`Update repository is not configured: ${UPDATE_GITHUB_REPO}`)
    }

    const response = await axios.get(latestReleaseApiUrl(), {
      timeout: 15000,
      headers: { Accept: 'application/vnd.github+json' }
    })
    return AkariReleaseSchema.parse(githubReleaseToAkariRelease(response.data))
  }
}
