import type { AkariRelease } from '@shared/shards/akari-api'

/**
 * 自用版：更新信息改从自己的 GitHub 仓库 Releases 读取
 * CI 构建时会把 __UPDATE_GITHUB_REPO__ 替换成实际的 owner/repo（见 .github/workflows/release.yml）
 */
export const UPDATE_GITHUB_REPO = '__UPDATE_GITHUB_REPO__'

export function isUpdateRepoConfigured(repo = UPDATE_GITHUB_REPO) {
  return /^[\w.-]+\/[\w.-]+$/.test(repo)
}

export function latestReleaseApiUrl(repo = UPDATE_GITHUB_REPO) {
  return `https://api.github.com/repos/${repo}/releases/latest`
}

interface GithubAsset {
  name: string
  size: number
  content_type: string
  browser_download_url: string
  digest?: string | null
}

interface GithubRelease {
  tag_name: string
  name?: string | null
  body?: string | null
  published_at?: string | null
  created_at?: string | null
  draft?: boolean
  prerelease?: boolean
  assets?: GithubAsset[]
}

/** GitHub Release → Akari 自更新使用的结构；只认 Windows x64 的 .7z 包 */
export function githubReleaseToAkariRelease(release: GithubRelease): AkariRelease {
  const version = release.tag_name.replace(/^v/i, '')
  const assets = release.assets ?? []

  return {
    version,
    publishedAt: release.published_at ?? release.created_at ?? new Date(0).toISOString(),
    description: release.body ?? '',
    artifacts: assets
      .filter((a) => a.name.toLowerCase().endsWith('.7z'))
      .map((a) => {
        const sha = a.digest?.startsWith('sha256:') ? a.digest.slice('sha256:'.length) : null
        return {
          platform: 'win32',
          arch: 'x64',
          fileName: a.name,
          size: a.size,
          contentType: 'application/x-7z-compressed',
          sha256: sha,
          downloadUrl: a.browser_download_url
        }
      })
  }
}

/**
 * 远程配置（大区服务器、支持的队列、自动选英雄分组）放在自己仓库 main 分支的 config/ 目录下。
 * 改仓库里的 json 即可生效，不需要发新版本。先走 GitHub，失败再走 jsDelivr 镜像。
 */
export function remoteConfigUrls(file: string, repo = UPDATE_GITHUB_REPO) {
  return [
    `https://raw.githubusercontent.com/${repo}/main/config/${file}`,
    `https://cdn.jsdelivr.net/gh/${repo}@main/config/${file}`
  ]
}
