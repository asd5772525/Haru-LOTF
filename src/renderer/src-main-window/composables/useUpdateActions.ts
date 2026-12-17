import { useInstance } from '@renderer-shared/shards'
import { SelfUpdateRenderer } from '@renderer-shared/shards/self-update'
import { useTranslation } from 'i18next-vue'
import { useMessage } from 'naive-ui'

/** 检查更新（设置 → 关于与更新、Haru 菜单共用同一套逻辑和提示） */
export function useUpdateActions() {
  const su = useInstance(SelfUpdateRenderer)
  const message = useMessage()
  const { t } = useTranslation()

  const checkUpdates = async () => {
    const { result, reason } = await su.checkUpdates()
    switch (result) {
      case 'no-updates':
        message.success(() => t('settings.app.selfUpdate.checkUpdatesResult.no-updates'))
        break
      case 'new-updates':
        message.success(() => t('settings.app.selfUpdate.checkUpdatesResult.new-updates'))
        break
      case 'failed':
        message.warning(() => t('settings.app.selfUpdate.checkUpdatesResult.failed', { reason }))
        break
    }
    return result
  }

  return { checkUpdates }
}
