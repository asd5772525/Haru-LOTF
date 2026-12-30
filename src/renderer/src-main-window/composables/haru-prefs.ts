/**
 * 1.6.38 新增的本机偏好（只在主窗口用，存 localStorage，跟随设置导出无关）。
 */
import { useLocalStorage } from '@vueuse/core'

/** 连接成功音效（英雄联盟客户端 / 云顶客户端连上时），默认开 */
export const connectSoundEnabled = useLocalStorage('haru-connect-sound-v1', true)
/** 音效音量 0–1 */
export const connectSoundVolume = useLocalStorage('haru-connect-sound-volume-v1', 0.6)
/** 1.6.45 语音提示：自动接受成功（英雄联盟 + 云顶）播「已接受，祝好运」，默认开（替代 1.6.38 云顶接受复用连接音效） */
export const acceptSoundEnabled = useLocalStorage('haru-accept-sound-v1', true)
/** 1.6.45 语音提示：Haru 有新版本可用，默认开 */
export const updateSoundEnabled = useLocalStorage('haru-update-sound-v1', true)
/** 1.6.45 语音提示：每次打开 Haru（含升级后第一次打开）播「哈鲁哥真帅」，默认开 */
export const praiseSoundEnabled = useLocalStorage('haru-praise-sound-v1', true)
/** 上次运行的版本（判断是否刚升级） */
export const lastRunVersion = useLocalStorage<string | null>('haru-last-run-version-v1', null)
/** 已经语音提示过的新版本号 */
export const announcedUpdateVersion = useLocalStorage<string | null>(
  'haru-announced-update-v1',
  null
)
/** 手动选择的 WeGame 路径（wegame.exe）；空 = 自动查找 */
export const wegameCustomPath = useLocalStorage('haru-wegame-path-v1', '')
/** 大乱斗选人后自动把推荐出装写进客户端装备页，默认开 */
export const aramAutoItemSetEnabled = useLocalStorage('haru-aram-auto-itemset-v1', true)
/** 大乱斗对局中在置顶小窗显示推荐海克斯，默认开 */
export const aramAugmentOverlayEnabled = useLocalStorage('haru-aram-augment-overlay-v1', true)
/** 1.6.40：自动注入 / 导入装备页时每个英雄最多写入几套（1–5，默认 3） */
export const itemSetsPerChampion = useLocalStorage('haru-itemset-limit-v1', 3)
/** 1.6.65：语音话多程度（安静 / 适中 / 话多），默认适中 */
export const voiceLevel = useLocalStorage<'quiet' | 'normal' | 'chatty'>(
  'haru-voice-level-v1',
  'normal'
)
/** 1.6.69：指挥台城邦主题（'auto' = 跟随英雄出身）与上次显示的城邦 */
export const hubRegionPref = useLocalStorage<string>('haru-hub-region-v1', 'auto')
/** 1.6.91：手动选城邦时拿着的英雄（0 = 没英雄）；拿到别的英雄 = 手动失效 */
export const hubRegionPinChamp = useLocalStorage<number>('haru-hub-region-pin-champ-v1', 0)
export const hubRegionLast = useLocalStorage<string | null>('haru-hub-region-last-v1', null)
