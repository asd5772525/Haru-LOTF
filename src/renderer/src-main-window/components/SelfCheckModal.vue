<template>
  <NModal
    :show="show"
    preset="card"
    title="自检与诊断"
    :bordered="false"
    style="width: 560px; max-width: 92vw"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <div class="mb-3 text-xs opacity-60">
      检查客户端连接和各个数据源是否正常。真机出问题时，导出诊断文件发给我即可定位（会自动去掉账号令牌等敏感信息）。
    </div>
    <div v-if="loading && !report" class="py-6 text-center"><NSpin size="small" /></div>
    <TransitionGroup v-else name="la-list" tag="div" class="flex flex-col gap-2">
      <div
        v-for="item in report?.items ?? []"
        :key="item.key"
        class="la-card flex items-start gap-3 p-3"
      >
        <span class="dot mt-1.5" :class="`is-${item.status}`" />
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span class="text-sm font-bold">{{ item.name }}</span>
            <span class="text-xs opacity-70">{{ item.detail }}</span>
          </div>
          <div v-if="item.hint" class="mt-0.5 text-xs text-[var(--la-gold-1)] opacity-80">
            {{ item.hint }}
          </div>
        </div>
      </div>
    </TransitionGroup>
    <template #footer>
      <div class="flex items-center justify-end gap-2">
        <span v-if="report" class="mr-auto text-xs opacity-50">
          {{ new Date(report.at).toLocaleTimeString() }}
        </span>
        <NButton size="small" secondary :loading="loading" @click="run">重新检查</NButton>
        <NButton size="small" type="primary" :loading="exporting" @click="exportFile"
          >导出诊断文件</NButton
        >
      </div>
    </template>
  </NModal>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { HARU_DIAGNOSTICS_NAMESPACE, type SelfCheckReport } from '@shared/shards/haru-diagnostics'
import { NButton, NModal, NSpin, useMessage } from 'naive-ui'
import { ref, shallowRef, watch } from 'vue'

const props = defineProps<{ show: boolean }>()
const emit = defineEmits<{ 'update:show': [boolean] }>()

const ipc = useInstance(AkariIpcRenderer)
const message = useMessage()
const report = shallowRef<SelfCheckReport | null>(null)
const loading = ref(false)
const exporting = ref(false)

const run = async () => {
  loading.value = true
  try {
    report.value = await ipc.call<SelfCheckReport>(HARU_DIAGNOSTICS_NAMESPACE, 'runSelfCheck')
  } catch (e: any) {
    message.warning(`自检失败：${e?.message ?? e}`)
  } finally {
    loading.value = false
  }
}

const exportFile = async () => {
  exporting.value = true
  try {
    const r = await ipc.call<{ saved: boolean; filePath?: string }>(
      HARU_DIAGNOSTICS_NAMESPACE,
      'exportDiagnostics'
    )
    if (r.saved) message.success(`已导出到 ${r.filePath}`)
  } catch (e: any) {
    message.warning(`导出失败：${e?.message ?? e}`)
  } finally {
    exporting.value = false
  }
}

watch(
  () => props.show,
  (v) => v && run()
)
</script>

<style scoped>
.dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  flex-shrink: 0;
}
.dot.is-ok {
  background: #3ecf8e;
  box-shadow: 0 0 8px rgba(62, 207, 142, 0.6);
}
.dot.is-warn {
  background: var(--la-gold-2);
  box-shadow: 0 0 8px var(--la-gold-glow);
}
.dot.is-fail {
  background: #f05252;
  box-shadow: 0 0 8px rgba(240, 82, 82, 0.6);
}
</style>
