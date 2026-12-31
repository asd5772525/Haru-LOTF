<template>
  <Transition name="la-fade">
    <div v-if="step !== 'done'" class="gate">
      <!-- 只有顶部一条可拖动窗口；整层设为拖动区域会让 Windows 上的输入框（尤其中文输入法）无法输入 -->
      <div class="gate-drag" aria-hidden="true"></div>
      <Transition name="la-slide" mode="out-in">
        <div v-if="step === 'disclaimer'" key="d" class="gate-card la-card">
          <div class="gate-title">免责声明</div>
          <div class="gate-body">
            <p>Haru-LOTF 是个人自用的第三方辅助工具，与腾讯、Riot Games 无关，未获得其认可。</p>
            <p>
              本软件通过英雄联盟客户端本地接口和公开数据工作，不读取游戏内存、不修改游戏文件。但任何第三方工具都可能违反游戏服务条款，存在账号被警告、限制或封禁的风险。
            </p>
            <p>
              阵容、海克斯、出装等数据来自腾讯资料库、掌上英雄联盟和
              OP.GG，仅供参考，不保证准确与及时。
            </p>
            <p>使用本软件产生的一切后果由使用者自行承担。</p>
          </div>
          <div class="gate-admin" :class="{ warn: !appCommonStore.isElevated }">
            <span v-if="appCommonStore.isElevated">已以管理员身份运行。</span>
            <span v-else>
              请以<b>管理员身份</b>运行本软件：连接客户端、全局快捷键等功能需要管理员权限。
            </span>
            <NButton
              v-if="!appCommonStore.isElevated"
              size="tiny"
              secondary
              type="warning"
              @click="relaunchAsAdmin"
              >以管理员身份重新启动</NButton
            >
          </div>
          <div class="gate-tip">
            请在下方输入「<b class="gate-copyable">{{ AGREE }}</b
            >」以继续
            <NButton text size="tiny" class="gate-copy" @click="copy(AGREE)">复制</NButton>
          </div>
          <NInput
            ref="agreeInput"
            v-model:value="input"
            :placeholder="AGREE"
            size="large"
            :status="input && !agreeOk ? 'warning' : undefined"
            @keyup.enter="next"
          />
          <div class="gate-actions">
            <NButton quaternary @click="quit">不同意并退出</NButton>
            <NButton type="primary" :disabled="!agreeOk" @click="next">继续</NButton>
          </div>
        </div>

        <div v-else key="p" class="gate-card la-card">
          <div class="gate-title">最后一步</div>
          <div class="gate-body center">解锁全部功能，请输入：</div>
          <div class="gate-phrase gate-copyable">{{ PRAISE }}</div>
          <div class="gate-copy-row">
            <NButton text size="tiny" class="gate-copy" @click="copy(PRAISE)">复制这句</NButton>
          </div>
          <NInput
            ref="praiseInput"
            v-model:value="input"
            :placeholder="PRAISE"
            size="large"
            :status="input && !praiseOk ? 'warning' : undefined"
            @keyup.enter="finish"
          />
          <div class="gate-actions">
            <NButton quaternary @click="back">返回</NButton>
            <NButton type="primary" :disabled="!praiseOk" @click="finish">开始使用</NButton>
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { NButton, NInput, useMessage } from 'naive-ui'
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import { CONSENT_STORAGE_KEY, consentPhraseMatches, markConsentDone } from './first-run-gate'

const AGREE = '我同意并知悉风险'
const PRAISE = '我觉得Haru真帅'

const loadStep = (): 'disclaimer' | 'praise' | 'done' => {
  try {
    const v = JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY) || 'null')
    if (v?.agreed && v?.praised) return 'done'
    if (v?.agreed) return 'praise'
  } catch {
    // ignore
  }
  return 'disclaimer'
}

const step = ref(loadStep())
const input = ref('')
const message = useMessage()
const app = useInstance(AppCommonRenderer)
const appCommonStore = useAppCommonStore()
const relaunchAsAdmin = () => app.relaunchAsAdministrator()

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    message.success('已复制，粘贴到输入框即可')
  } catch {
    message.warning('复制失败，请手动选中文字复制')
  }
}

const agreeOk = computed(() => consentPhraseMatches(input.value, AGREE))
const praiseOk = computed(() => consentPhraseMatches(input.value, PRAISE))

const save = (v: Record<string, unknown>) =>
  localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({ ...v, at: new Date().toISOString() }))

const next = () => {
  if (!agreeOk.value) return
  save({ agreed: true })
  input.value = ''
  step.value = 'praise'
}

const back = () => {
  input.value = ''
  step.value = 'disclaimer'
}

const finish = () => {
  if (!praiseOk.value) return
  save({ agreed: true, praised: true })
  // 首次门已经包含免责声明，Akari 原来的声明弹窗不再需要
  app.setShowFreeSoftwareDeclaration(false)
  markConsentDone()
  input.value = ''
  step.value = 'done'
  message.success('Haru 也觉得你很有眼光')
}

const quit = () => app.exit()

// 自动聚焦输入框（切换步骤后同样聚焦）
const agreeInput = ref<InstanceType<typeof NInput> | null>(null)
const praiseInput = ref<InstanceType<typeof NInput> | null>(null)
const focusInput = async () => {
  await nextTick()
  // 等过渡动画结束再聚焦
  setTimeout(() => {
    ;(step.value === 'disclaimer' ? agreeInput : praiseInput).value?.focus()
  }, 260)
}
onMounted(focusInput)
watch(step, (s) => s !== 'done' && focusInput())
</script>

<style scoped>
.gate {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(800px 500px at 50% 0%, rgba(200, 170, 110, 0.12), transparent 70%),
    rgba(6, 6, 8, 0.96);
}
.gate-drag {
  position: absolute;
  top: 0;
  left: 0;
  right: 140px; /* 留出右上角窗口按钮 */
  height: 32px;
  -webkit-app-region: drag;
}
.gate-card {
  width: 520px;
  max-width: 90vw;
  padding: 28px 28px 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow:
    0 20px 60px rgba(0, 0, 0, 0.6),
    0 0 40px rgba(200, 170, 110, 0.08);
}
.gate-title {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 2px;
  background: linear-gradient(135deg, #f7e3a3, var(--la-gold, #c8aa6e) 60%, #a8842a);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.gate-body {
  font-size: 13px;
  line-height: 1.8;
  color: rgba(255, 255, 255, 0.75);
  max-height: 40vh;
  overflow: auto;
}
.gate-body p {
  margin: 0 0 6px;
}
.gate-body.center {
  text-align: center;
}
.gate-admin {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  padding: 8px 10px;
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.65);
  background: rgba(255, 255, 255, 0.04);
}
.gate-admin.warn {
  color: #f3d58a;
  background: rgba(200, 170, 110, 0.1);
  border: 1px solid rgba(200, 170, 110, 0.3);
}
.gate-tip {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.6);
}
.gate-tip b {
  color: var(--la-gold-1);
}
.gate-phrase {
  text-align: center;
  font-size: 26px;
  font-weight: 700;
  color: var(--la-gold-1);
  text-shadow: 0 0 18px rgba(200, 170, 110, 0.4);
  letter-spacing: 2px;
}
.gate-copyable {
  user-select: text;
  cursor: text;
}
.gate-copy {
  margin-left: 6px;
  color: var(--la-gold-1);
}
.gate-copy-row {
  display: flex;
  justify-content: center;
  margin-top: -6px;
}
.gate-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
