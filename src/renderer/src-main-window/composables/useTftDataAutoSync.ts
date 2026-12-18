import { toast } from '@renderer-shared/components/haru-hints/toast'
import { hasLineupChanges, lineupRefreshMessage } from '@shared/tft/lineup-diff'
import { onBeforeUnmount } from 'vue'

import { startTftDataAutoSync, useTftData } from '@main-window/views/tft/use-tft-data'
import { startTftMetaAutoSync } from '@main-window/views/tft/use-tft-meta'

/**
 * 主窗口启动即开始后台同步腾讯云顶数据（启动 / 每 30 分钟 / 窗口回到前台），
 * 数据确实变化时在右下角轻提示一次
 */
export function useTftDataAutoSync() {
  const { meta, remoteUpdatedAt } = useTftData()

  const stop = startTftDataAutoSync((r) => {
    // 首次加载（之前没有任何数据）不提示
    if (!r.hadData) return
    const t = remoteUpdatedAt.value
      ? new Date(remoteUpdatedAt.value).toLocaleString(undefined, {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        })
      : (meta.value?.time ?? '')
    toast({
      kind: 'info',
      key: 'tft-data',
      title: `云顶数据已更新到 ${meta.value?.version ?? ''}`.trim(),
      sub:
        r.lineupDiff && hasLineupChanges(r.lineupDiff)
          ? `阵容${lineupRefreshMessage(r.lineupDiff)}`
          : t
            ? `数据时间 ${t}，阵容已刷新`
            : '阵容已刷新'
    })
  })

  // 1.6.42 高分段阵容：主进程启动 + 每 6 小时拉取，这里只订阅推送、检查版本键
  startTftMetaAutoSync()

  onBeforeUnmount(stop)
}
