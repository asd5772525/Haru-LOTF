/**
 * 1.6.38 新增的本机偏好（只在主窗口用，存 localStorage，跟随设置导出无关）。
 */
import { useLocalStorage } from '@vueuse/core'

/** 连接成功音效（英雄联盟客户端 / 云顶客户端连上时），默认开 */
export const connectSoundEnabled = useLocalStorage('haru-connect-sound-v1', true)
/** 音效音量 0–1 */
export const connectSoundVolume = useLocalStorage('haru-connect-sound-volume-v1', 0.6)
/** 云顶自动接受成功时也播放同一个音效，默认关 */
export const tftAcceptSoundEnabled = useLocalStorage('haru-tft-accept-sound-v1', false)
/** 手动选择的 WeGame 路径（wegame.exe）；空 = 自动查找 */
export const wegameCustomPath = useLocalStorage('haru-wegame-path-v1', '')
/** 大乱斗选人后自动把推荐出装写进客户端装备页，默认开 */
export const aramAutoItemSetEnabled = useLocalStorage('haru-aram-auto-itemset-v1', true)
/** 大乱斗对局中在置顶小窗显示推荐海克斯，默认开 */
export const aramAugmentOverlayEnabled = useLocalStorage('haru-aram-augment-overlay-v1', true)
/** 1.6.40：自动注入 / 导入装备页时每个英雄最多写入几套（1–5，默认 3） */
export const itemSetsPerChampion = useLocalStorage('haru-itemset-limit-v1', 3)
