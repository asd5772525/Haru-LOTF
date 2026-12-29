/**
 * 1.6.83：场景物件用的展示数据（Hub.vue 从客户端数据整理好再传进来，物件组件不碰 store，
 * 这样截图样稿也能直接渲染）。
 */
export interface StageSkin {
  id: number
  name: string
  /** 品质 / 状态（史诗、传说……） */
  tier: string
  /** 加载图（竖版 308×560） */
  art: string
  on: boolean
}
export interface StageChamp {
  id: number
  name: string
  /** 胜率文字（54.8%） */
  wr: string
  icon: string
}
export interface StageFriend {
  id: string
  name: string
  status: string
  tone: 'ok' | 'warn' | 'off'
  icon: string
}
export interface StageRecord {
  wins: number
  total: number
  kda: string
  /** 最近的在前；true = 胜 */
  games: boolean[]
  /** 连胜 / 连败 / 上把赢 */
  streak: string
  /** 没数据时的一句话（有数据时为空） */
  empty: string
}
export interface StageData {
  champName: string
  skins: StageSkin[]
  skinTotal: number
  /** 选人中，点皮肤能直接换上 */
  canApply: boolean
  record: StageRecord
  top5: StageChamp[]
  log: string[]
  friends: StageFriend[]
  /** 本城邦物件素材：record、record-win/loss、top5、skin-frame、friend、link、bullet、seal */
  obj: Record<string, string>
}

const CN = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
/** 0–20 → 中文数字（挂轴、碑文用） */
export function cnNum(n: number): string {
  if (!Number.isFinite(n) || n < 0) return String(n)
  n = Math.round(n)
  if (n <= 10) return CN[n]
  if (n < 20) return `十${CN[n - 10]}`
  if (n < 100) return `${CN[Math.floor(n / 10)]}十${n % 10 ? CN[n % 10] : ''}`
  return String(n)
}
/** KDA 5.0 → 五点〇 */
export function cnDecimal(s: string): string {
  return s
    .split('')
    .map((c) => (c === '.' ? '点' : /\d/.test(c) ? CN[+c] : c))
    .join('')
}
export const ROMAN = ['I', 'II', 'III', 'IV', 'V']
