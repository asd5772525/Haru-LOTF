<template>
  <!-- 1.6.81 B12 普通弹窗：金线框 + 标题（图标 / 版本胶囊）+ 版本说明框 + 下载进度 + 主按钮金色实心 -->
  <NModal
    transform-origin="center"
    size="small"
    preset="card"
    :auto-focus="false"
    v-model:show="show"
    :class="[$style['update-modal'], 'hx-modal']"
  >
    <template #header>
      <span class="um-head">
        <i class="um-head__ic" aria-hidden="true" />
        <span class="um-head__t">{{ headTitle }}</span>
        <span v-if="release" class="um-chip">v{{ release.version }}</span>
      </span>
    </template>
    <div v-if="release">
      <div v-if="release.isNew" class="um-para" :title="paraText">{{ paraText }}</div>

      <!-- 下载中 / 待重启：进度块（B12 进度弹窗） -->
      <div v-if="progress" class="um-prog">
        <div class="um-prog__r1">
          <span class="um-prog__lb">{{ progress.label }}</span>
          <b class="um-prog__pct">{{ progress.pct }}<small>%</small></b>
        </div>
        <div class="um-bar" :class="{ 'is-failed': progress.failed }">
          <i :style="{ width: `${progress.pct}%` }" />
        </div>
        <div v-if="progress.stats.length" class="um-prog__stats">
          <span v-for="x in progress.stats" :key="x.k"
            ><b>{{ x.v }}</b><small>{{ x.k }}</small></span
          >
        </div>
      </div>

      <div class="um-notes">
        <div class="um-notes__t">版本说明</div>
        <NScrollbar class="um-notes__scroll" trigger="none">
          <div class="markdown-container markdown-body" v-html="markdownHtmlText"></div>
        </NScrollbar>
      </div>

      <div class="button-group">
        <ExternalLink
          class="small-link"
          :class="{ 'dl-failed': updateProgressInfo?.phase === 'download-failed' }"
          :href="downloadPageUrl"
        >
          {{
            updateProgressInfo?.phase === 'download-failed'
              ? '更新失败？前往下载页'
              : '前往下载页'
          }}
        </ExternalLink>
        <NCheckbox
          v-if="release.isNew && release.isUpdateSupported"
          @update:checked="(val) => emits('ignoreVersion', release!.version, val)"
          :disabled="isUpdating"
          :checked="props.release?.version === props.ignoreVersion"
          size="small"
        >
          {{ t('notifications.updateModal.ignoreThisVersion') }}
        </NCheckbox>
        <span class="button-group__sp" />
        <NButton class="um-btn" secondary @click="show = false">{{
          release.isNew ? '稍后再说' : '关闭'
        }}</NButton>
        <NButton
          v-if="release.isNew && release.isUpdateSupported"
          class="um-btn"
          data-enter-confirm
          :loading="isUpdating"
          :disabled="isUpdating"
          type="primary"
          @click="emits('startDownload')"
        >
          {{ updateButtonText }}
        </NButton>
      </div>
    </div>
  </NModal>
</template>

<script setup lang="ts">
import ExternalLink from '@renderer-shared/components/ExternalLink.vue'
import { useDownloadPage } from '@main-window/composables/useDownloadPage'
import { markdownIt } from '@renderer-shared/utils/markdown'
import type { SelfUpdateReleaseInfo, UpdateProgressInfo } from '@shared/shards/self-update'
import { useTranslation } from 'i18next-vue'
import { NButton, NCheckbox, NModal, NScrollbar } from 'naive-ui'
import { computed } from 'vue'

const { url: downloadPageUrl } = useDownloadPage()
const props = defineProps<{
  release: SelfUpdateReleaseInfo | null
  ignoreVersion: string | null
  updateProgressInfo: UpdateProgressInfo | null
}>()

const emits = defineEmits<{
  ignoreVersion: [version: string, ignore: boolean]
  startDownload: []
}>()

const { t } = useTranslation()

const markdownHtmlText = computed(() => {
  return markdownIt.render(props.release?.description || t('notifications.updateModal.noUpdateMd'))
})

// 1.6.63：下载失败时按钮可再点，用来重试
const isUpdating = computed(
  () => props.updateProgressInfo !== null && props.updateProgressInfo.phase !== 'download-failed'
)

const updateButtonText = computed(() => {
  if (!props.updateProgressInfo) {
    return t('notifications.updateModal.startUpdate')
  }

  switch (props.updateProgressInfo.phase) {
    case 'downloading':
      return t('notifications.updateModal.downloading', {
        progress: (props.updateProgressInfo.downloadingProgress * 100).toFixed(0)
      })
    case 'waiting-for-restart':
      return t('notifications.updateModal.waitingForRestart')
    case 'download-failed':
      return t('notifications.updateModal.downloadFailed')
    default:
      return t('notifications.updateModal.startUpdate')
  }
})


const show = defineModel<boolean>('show', { default: false })

const headTitle = computed(() =>
  !props.release ? '没有更新' : props.release.isNew ? '发现新版本' : '版本更新内容'
)
const paraText = computed(() =>
  props.release ? `新版本 ${props.release.version} 已发布，当前 ${props.release.currentVersion}。更新后重启生效。` : ''
)
const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`
const timeLeft = (s: number) => {
  if (!Number.isFinite(s) || s <= 0) return '—'
  const m = Math.floor(s / 60)
  const ss = Math.round(s % 60)
  return m ? `${m} 分 ${ss} 秒` : `${ss} 秒`
}
/** 下载进度块：下载中显示速度 / 已下载 / 剩余；待重启 100%；失败红条 */
const progress = computed(() => {
  const p = props.updateProgressInfo
  if (!p) return null
  const pct = Math.max(0, Math.min(100, Math.round(p.downloadingProgress * 100)))
  if (p.phase === 'waiting-for-restart')
    return { label: '更新已下载，关闭软件后自动安装', pct: 100, failed: false, stats: [] }
  if (p.phase === 'download-failed')
    return { label: '下载失败，可重试或前往下载页', pct, failed: true, stats: [] }
  const stats = [
    { k: '下载速度', v: p.averageDownloadSpeed > 0 ? `${mb(p.averageDownloadSpeed)}/s` : '—' },
    { k: '已下载 / 总大小', v: p.fileSize > 0 ? `${mb(p.fileSize * p.downloadingProgress)} / ${mb(p.fileSize)}` : '—' },
    { k: '剩余时间', v: timeLeft(p.downloadTimeLeft) }
  ]
  return { label: '正在下载更新文件…', pct, failed: false, stats }
})
</script>

<style scoped>
.um-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  white-space: nowrap;
}
.um-head__ic {
  width: 10px;
  height: 10px;
  flex-shrink: 0;
  transform: rotate(45deg);
  border: 1px solid #e8c77e;
  background: radial-gradient(circle, rgba(10, 200, 185, 0.9) 0 30%, transparent 35%);
}
.um-head__t {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 16px;
  font-weight: 700;
  color: #f3e3b8;
}
.um-chip {
  flex-shrink: 0;
  padding: 0 7px;
  border-radius: 3px;
  font-size: 11px;
  line-height: 18px;
  color: #ecd8a8;
  background: rgba(200, 170, 110, 0.12);
  border: 1px solid rgba(200, 170, 110, 0.35);
  font-variant-numeric: tabular-nums;
}
.um-para {
  font-size: 13px;
  color: var(--la-text-2, #b3ad98);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.um-notes {
  margin: 12px 0;
  border: 1px solid rgba(200, 170, 110, 0.22);
  border-radius: 4px;
  background: linear-gradient(180deg, rgba(200, 170, 110, 0.04), rgba(0, 0, 0, 0.15));
}
.um-notes__t {
  padding: 8px 12px 6px;
  font-size: 12px;
  font-weight: 600;
  color: #ecd8a8;
  border-bottom: 1px solid rgba(200, 170, 110, 0.14);
}
.um-notes__scroll {
  max-height: min(46vh, 420px);
}
.um-prog {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid rgba(200, 170, 110, 0.22);
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.18);
}
.um-prog__r1 {
  display: flex;
  align-items: baseline;
  gap: 8px;
  white-space: nowrap;
}
.um-prog__lb {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  color: #d8ccb0;
}
.um-prog__pct {
  font-size: 26px;
  font-weight: 700;
  color: #f0d590;
  font-variant-numeric: tabular-nums;
}
.um-prog__pct small {
  font-size: 13px;
  margin-left: 1px;
}
.um-bar {
  height: 12px;
  margin-top: 6px;
  padding: 2px;
  border-radius: 2px;
  border: 1px solid rgba(200, 170, 110, 0.5);
  background: #070b14;
}
.um-bar i {
  display: block;
  height: 100%;
  border-radius: 1px;
  background: linear-gradient(90deg, #8a6a2e, #e8c77e 70%, #fff1c8);
  transition: width 0.3s;
}
.um-bar.is-failed i {
  background: linear-gradient(90deg, #7a2a2a, #d9534f);
}
.um-prog__stats {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
}
.um-prog__stats span {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  white-space: nowrap;
}
.um-prog__stats b {
  font-size: 13px;
  color: #ece6d6;
  font-variant-numeric: tabular-nums;
}
.um-prog__stats small {
  font-size: 11px;
  color: var(--la-text-3, #8c8778);
}
.small-link {
  font-size: 13px;
  white-space: nowrap;
}
.small-link.dl-failed {
  color: var(--haru-warn, #f0b232);
  font-weight: 600;
}
.markdown-container {
  user-select: text;
  padding: 8px 12px;
  font-size: 13px;
  color: #d8d0bb;
  background: transparent;
}
.markdown-container :deep(h1),
.markdown-container :deep(h2),
.markdown-container :deep(h3) {
  margin: 4px 0 6px;
  padding: 0;
  border: 0;
  font-size: 14px;
  color: #f3e3b8;
}
.markdown-container :deep(li),
.markdown-container :deep(p) {
  color: #d8d0bb;
}
.markdown-container :deep(li::marker) {
  color: var(--la-gold, #c8aa6e);
}
.button-group {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}
.button-group__sp {
  flex: 1;
}
.um-btn {
  min-width: 96px;
}
</style>

<style module>
.update-modal {
  width: min(640px, 92vw);
}
</style>
