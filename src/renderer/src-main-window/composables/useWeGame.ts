import { toast } from '@renderer-shared/components/haru-hints/toast'
import { useInstance } from '@renderer-shared/shards'
import { CLIENT_INSTALLATION_MAIN_NAMESPACE } from '@renderer-shared/shards/client-installation/context'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { ref } from 'vue'

import { wegameCustomPath } from './haru-prefs'

type LaunchResult =
  | { ok: true; path: string }
  | {
      ok: false
      reason: 'unsupported' | 'not-found' | 'spawn-failed'
      path?: string
      error?: string
    }

/** 1.6.38：顶栏 Haru 图标 → 启动 WeGame；设置里可手动选路径 */
export function useWeGame(opts: { onNotFound?: () => void } = {}) {
  const ipc = useInstance(AkariIpcRenderer)
  const launching = ref(false)

  const launch = async () => {
    if (launching.value) return
    launching.value = true
    try {
      const r = await ipc.call<LaunchResult>(
        CLIENT_INSTALLATION_MAIN_NAMESPACE,
        'launchWeGameAuto',
        wegameCustomPath.value || null
      )
      if (r.ok) {
        toast({
          kind: 'success',
          key: 'wegame',
          title: '正在启动 WeGame',
          sub: '已经开着的话会切到已有窗口'
        })
      } else if (r.reason === 'not-found') {
        toast({
          kind: 'error',
          key: 'wegame',
          title: '没找到 WeGame',
          sub: '点这里到「设置 › 通用 › WeGame 路径」手动选择 wegame.exe',
          duration: 6000,
          onClick: opts.onNotFound
        })
      } else if (r.reason === 'unsupported') {
        toast({ kind: 'info', key: 'wegame', title: '只有 Windows 能启动 WeGame' })
      } else {
        toast({
          kind: 'error',
          key: 'wegame',
          title: 'WeGame 启动失败',
          sub: r.error?.slice(0, 80)
        })
      }
    } catch (e: any) {
      toast({
        kind: 'error',
        key: 'wegame',
        title: 'WeGame 启动失败',
        sub: String(e?.message ?? e).slice(0, 80)
      })
    } finally {
      launching.value = false
    }
  }

  const pickPath = async () => {
    const p = await ipc.call<string | null>(CLIENT_INSTALLATION_MAIN_NAMESPACE, 'pickWeGamePath')
    if (p) wegameCustomPath.value = p
    return p
  }

  const detectPath = () =>
    ipc.call<string | null>(
      CLIENT_INSTALLATION_MAIN_NAMESPACE,
      'resolveWeGamePath',
      wegameCustomPath.value || null
    )

  /** 1.6.46：强制重新扫描客户端和 WeGame（平时启动只校验缓存） */
  const rescanning = ref(false)
  const rescan = async () => {
    if (rescanning.value) return null
    rescanning.value = true
    try {
      const r = await ipc.call<{
        tencentInstallationPath: string | null
        leagueClientCount: number
        wegame: string | null
      }>(CLIENT_INSTALLATION_MAIN_NAMESPACE, 'rescanInstallations')
      toast({
        kind: 'success',
        key: 'rescan',
        title: '重新扫描完成',
        sub: `英雄联盟：${r.tencentInstallationPath ? '已找到' : '未找到'}　WeGame：${r.wegame ? '已找到' : '未找到'}`
      })
      return r
    } catch (e: any) {
      toast({
        kind: 'error',
        key: 'rescan',
        title: '重新扫描失败',
        sub: String(e?.message ?? e).slice(0, 80)
      })
      return null
    } finally {
      rescanning.value = false
    }
  }

  return { launch, launching, pickPath, detectPath, rescan, rescanning }
}
