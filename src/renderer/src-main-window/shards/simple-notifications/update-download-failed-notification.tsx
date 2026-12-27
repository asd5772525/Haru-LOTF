import { SelfUpdateRenderer } from '@renderer-shared/shards/self-update'
import { useTranslation } from 'i18next-vue'
import { NButton, useNotification } from 'naive-ui'

import { useDownloadPage } from '@main-window/composables/useDownloadPage'

import { type SimpleNotificationsRendererContext } from './context'
import { useSimpleNotificationsStore } from './store'

export function watchUpdateDownloadFailed(context: SimpleNotificationsRendererContext) {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'notifications.simple.updateDownloadFailed'
  })

  const notification = useNotification()
  const { url: downloadPageUrl } = useDownloadPage()

  context.ipc.onEventVue(SelfUpdateRenderer.id, 'error-download-update', (error) => {
    const no = notification.warning({
      title: () => t('title'),
      content: () => (
        <div>
          {t('content', { error: error.message })}
          {/* 1.6.74：直接给下载页链接 */}
          <div class="mt-1">
            <a href={downloadPageUrl.value} target="_blank" style="color: var(--la-gold-1)">
              点这里下载最新安装包
            </a>
          </div>
          <div class="flex justify-end gap-2">
            <NButton
              size="tiny"
              onClick={() => {
                no.destroy()
              }}
            >
              {t('negativeText')}
            </NButton>
            <NButton
              type="primary"
              size="tiny"
              onClick={() => {
                showNewReleaseModal()
                no.destroy()
              }}
            >
              {t('positiveText')}
            </NButton>
          </div>
        </div>
      )
    })
  })
}

function showNewReleaseModal() {
  const simpleNotificationsStore = useSimpleNotificationsStore()
  simpleNotificationsStore.showNewReleaseModal = true
}
