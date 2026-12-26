import type { AkariRelease, AkariReleaseArtifact } from '@shared/shards/akari-api'
import type { SelfUpdateReleaseInfo } from '@shared/shards/self-update'
import { gt } from 'semver'

import { shouldRunSelfUpdateLifecycle } from './platform'

export interface SelfUpdateTarget {
  platform: NodeJS.Platform
  arch: string
  /** 当前 Electron 版本；有它才会挑选小更新包 */
  electronVersion?: string
}

const APP_ONLY_ARTIFACT_RE = /-app-electron(\d+\.\d+\.\d+)\.tar\.gz$/i

/** 1.6.62：小更新包只替换 resources，要求新版本用的 Electron 和当前完全一致 */
export function findAppOnlyArtifact(
  artifacts: AkariReleaseArtifact[],
  electronVersion: string | undefined
) {
  if (!electronVersion) {
    return null
  }

  return (
    artifacts.find((a) => {
      if (a.platform !== 'win32' || a.arch !== 'x64') {
        return false
      }
      const m = APP_ONLY_ARTIFACT_RE.exec(a.fileName)
      return m !== null && m[1] === electronVersion
    }) ?? null
  )
}

export function isSupportedWin32X64Artifact(artifact: AkariReleaseArtifact) {
  if (artifact.platform !== 'win32' || artifact.arch !== 'x64') {
    return false
  }

  if (artifact.contentType === 'application/x-7z-compressed') {
    return true
  }

  return (
    artifact.contentType === 'application/octet-stream' &&
    artifact.fileName.toLowerCase().endsWith('.7z')
  )
}

export function resolveSelfUpdateReleaseInfo(
  release: AkariRelease | null,
  currentVersion: string,
  target: SelfUpdateTarget
): SelfUpdateReleaseInfo | null {
  if (!release) {
    return null
  }

  const supported = shouldRunSelfUpdateLifecycle(target.platform, target.arch)
  const artifact = supported ? (release.artifacts.find(isSupportedWin32X64Artifact) ?? null) : null
  const appArtifact =
    supported && artifact ? findAppOnlyArtifact(release.artifacts, target.electronVersion) : null

  return {
    version: release.version,
    currentVersion,
    publishedAt: release.publishedAt,
    description: release.description,
    isNew: gt(release.version, currentVersion),
    isUpdateSupported: artifact !== null,
    artifact,
    appArtifact
  }
}
