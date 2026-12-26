import { HARU_GITHUB_REPO } from '@shared/haru/repo'
import type { AkariRelease } from '@shared/shards/akari-api'

/**
 * 自用版：更新信息改从自己的 GitHub 仓库 Releases 读取
 * 默认内置仓库 asd5772525/Haru-LOTF（src/shared/haru/repo.ts），本地自己打的包也能更新。
 * CI 构建时会把 __UPDATE_GITHUB_REPO__ 替换成实际的 owner/repo（见 .github/workflows/release.yml），
 * 这样仓库改名或被 fork 后，CI 打的包会自动指向新仓库。
 */
const CI_UPDATE_GITHUB_REPO = '__UPDATE_GITHUB_REPO__'

export function isUpdateRepoConfigured(repo: string = UPDATE_GITHUB_REPO) {
  return /^[\w.-]+\/[\w.-]+$/.test(repo)
}

export function resolveUpdateRepo(ciRepo: string, fallback = HARU_GITHUB_REPO) {
  return isUpdateRepoConfigured(ciRepo) ? ciRepo : fallback
}

export const UPDATE_GITHUB_REPO = resolveUpdateRepo(CI_UPDATE_GITHUB_REPO)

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

/** 1.6.62：只含 resources 的小更新包，文件名形如 haru-lotf-win-x64-1.6.62-app-electron41.9.2.tar.gz */
export const APP_ONLY_ARTIFACT_RE = /-app-electron(\d+\.\d+\.\d+)\.tar\.gz$/i

/** GitHub Release → Akari 自更新使用的结构；认 Windows x64 的 .7z 完整包和 .tar.gz 小更新包 */
export function githubReleaseToAkariRelease(release: GithubRelease): AkariRelease {
  const version = release.tag_name.replace(/^v/i, '')
  const assets = release.assets ?? []

  return {
    version,
    publishedAt: release.published_at ?? release.created_at ?? new Date(0).toISOString(),
    description: release.body ?? '',
    artifacts: assets
      .filter((a) => a.name.toLowerCase().endsWith('.7z') || APP_ONLY_ARTIFACT_RE.test(a.name))
      .map((a) => {
        const sha = a.digest?.startsWith('sha256:') ? a.digest.slice('sha256:'.length) : null
        return {
          platform: 'win32',
          arch: 'x64',
          fileName: a.name,
          size: a.size,
          contentType: a.name.toLowerCase().endsWith('.7z')
            ? 'application/x-7z-compressed'
            : 'application/gzip',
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

/**
 * GitHub API 未登录每小时只有 60 次（按 IP 计），国内共享出口 IP 很容易用完，返回 403。
 * 备用方案走网页（不受这个限制）：
 * 1. https://github.com/<repo>/releases/latest 会 302 到 /releases/tag/<tag>
 * 2. https://github.com/<repo>/releases/expanded_assets/<tag> 的 HTML 里列出资产下载链接
 */
export function latestReleasePageUrl(repo = UPDATE_GITHUB_REPO) {
  return `https://github.com/${repo}/releases/latest`
}

export function expandedAssetsUrl(tag: string, repo = UPDATE_GITHUB_REPO) {
  return `https://github.com/${repo}/releases/expanded_assets/${encodeURIComponent(tag)}`
}

/** 从 /releases/tag/<tag> 形式的地址中取出 tag；取不到返回 null */
export function parseTagFromReleaseUrl(url: string | null | undefined) {
  if (!url) return null
  const m = /\/releases\/tag\/([^/?#]+)/.exec(url)
  return m ? decodeURIComponent(m[1]) : null
}

/** 从 expanded_assets 页面 HTML 中解析资产下载链接（去重，转成绝对地址） */
export function parseExpandedAssets(html: string, tag: string, repo = UPDATE_GITHUB_REPO) {
  const prefix = `/${repo}/releases/download/${tag}/`
  const result: { name: string; url: string }[] = []
  const seen = new Set<string>()
  const re = /href="([^"]+)"/g
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    const href = m[1].replace(/&amp;/g, '&')
    const path = href.startsWith('https://github.com')
      ? href.slice('https://github.com'.length)
      : href
    if (!path.startsWith(prefix)) continue
    const name = decodeURIComponent(path.slice(prefix.length))
    if (!name || name.includes('/') || seen.has(name)) continue
    seen.add(name)
    result.push({ name, url: `https://github.com${path}` })
  }
  return result
}

/** 1.6.64：CI 随 Release 上传的校验文件名（sha256sum 格式：「<hex>  <文件名>」每行一个） */
export const SHA256SUMS_ASSET = 'SHA256SUMS.txt'

/** 解析 sha256sum 输出；文件名前可带 `*`（二进制模式） */
export function parseSha256Sums(text: string) {
  const map = new Map<string, string>()
  for (const line of text.split(/\r?\n/)) {
    const m = /^([0-9a-fA-F]{64})\s+\*?(.+?)\s*$/.exec(line.trim())
    if (m) map.set(m[2], m[1].toLowerCase())
  }
  return map
}

/**
 * 网页方式拿到的信息 → 与 API 相同的结构（发布说明来自 release-notes.md 资产，大小另行获取）。
 * 1.6.64：SHA256 来自 SHA256SUMS.txt 资产；原来网页方式没有校验值，
 * 而 1.6.61 起缺校验值拒绝更新，所以 API 被限流时在线更新必定失败。
 */
export function webReleaseToGithubRelease(
  tag: string,
  assets: { name: string; url: string; size: number }[],
  body = '',
  sums: Map<string, string> = new Map()
): GithubRelease {
  return {
    tag_name: tag,
    body,
    published_at: null,
    assets: assets.map((a) => {
      const sha = sums.get(a.name)
      return {
        name: a.name,
        size: a.size,
        content_type: 'application/octet-stream',
        browser_download_url: a.url,
        digest: sha ? `sha256:${sha}` : null
      }
    })
  }
}
