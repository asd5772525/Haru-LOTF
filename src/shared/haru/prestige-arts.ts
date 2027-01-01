/**
 * 1.6.67：指挥台背景「臻彩轮换」。
 *
 * 数据来自国服官方「臻彩藏品」活动页用的 CMS 列表（腾讯 CDN，公开静态文件）：
 *   https://lol.qq.com/act/AutoCMS/publish/LOLAct/ColorfulSkin20230106/ColorfulSkin20230106.js
 * 每条有 heroId / itemName / instanceId；横版原画是
 *   https://game.gtimg.cn/images/lol/act/a20230715chromahub/skin/site3-<instanceId>.jpg
 * 只保留女英雄（LCU 没有性别字段，下面是手维护的英雄 ID 表）。
 */

export const PRESTIGE_LIST_URL =
  'https://lol.qq.com/act/AutoCMS/publish/LOLAct/ColorfulSkin20230106/ColorfulSkin20230106.js'

export const prestigeArtUrl = (instanceId: string) =>
  `https://game.gtimg.cn/images/lol/act/a20230715chromahub/skin/site3-${instanceId}.jpg`

/** 女英雄 championId（截至 2026-12；新英雄上线时补） */
export const FEMALE_CHAMPION_IDS: ReadonlySet<number> = new Set([
  1, // 安妮
  7, // 乐芙兰
  10, // 凯尔
  15, // 希维尔
  16, // 索拉卡
  18, // 崔丝塔娜
  21, // 厄运小姐
  22, // 艾希
  25, // 莫甘娜
  28, // 伊芙琳
  34, // 艾尼维亚
  37, // 娑娜
  39, // 艾瑞莉娅
  40, // 迦娜
  43, // 卡尔玛
  51, // 凯特琳
  55, // 卡特琳娜
  60, // 伊莉丝
  61, // 奥莉安娜
  67, // 薇恩
  69, // 卡西奥佩娅
  76, // 奈德丽
  78, // 波比
  84, // 阿卡丽
  89, // 蕾欧娜
  92, // 锐雯
  99, // 拉克丝
  102, // 希瓦娜
  103, // 阿狸
  113, // 瑟庄妮
  114, // 菲奥娜
  117, // 璐璐
  127, // 丽桑卓
  131, // 黛安娜
  133, // 奎因
  134, // 辛德拉
  142, // 佐伊
  143, // 婕拉
  145, // 卡莎
  147, // 萨勒芬妮
  163, // 塔莉垭
  164, // 卡蜜尔
  200, // 卑尔维斯
  221, // 泽丽
  222, // 金克丝
  233, // 贝蕾亚
  235, // 赛娜
  246, // 奇亚娜
  254, // 蔚
  267, // 娜美
  350, // 悠米
  360, // 莎弥拉
  420, // 俄洛伊
  421, // 雷克塞
  429, // 卡莉丝塔
  498, // 霞
  518, // 妮蔻
  526, // 芮尔
  711, // 薇古丝
  799, // 安蓓萨
  800, // 梅尔
  804, // 芸阿娜
  876, // 莉莉娅
  887, // 格温
  888, // 烈娜塔
  893, // 阿萝拉
  895, // 尼菈
  950 // 纳亚菲利
])

export interface PrestigeArt {
  heroId: number
  /** 1.6.99：臻彩本身的皮肤 id（首页轮播用作缓存文件名） */
  skinId: number
  name: string
  url: string
}

/** 解析官方 CMS 脚本（`...factory(){return {...};}`）→ 女英雄臻彩横版原画，去重 */
export function parsePrestigeList(script: string | null | undefined): PrestigeArt[] {
  if (!script) return []
  const start = script.indexOf('return {')
  const end = script.lastIndexOf('};')
  if (start < 0 || end <= start) return []
  let obj: Record<
    string,
    { heroId?: number | string; skinId?: number | string; itemName?: string; instanceId?: string }
  >
  try {
    obj = JSON.parse(script.slice(start + 7, end + 1))
  } catch {
    return []
  }
  const seen = new Set<string>()
  const out: PrestigeArt[] = []
  for (const v of Object.values(obj ?? {})) {
    const heroId = Number(v?.heroId)
    const id = String(v?.instanceId ?? '')
    if (!FEMALE_CHAMPION_IDS.has(heroId) || !/^[0-9a-f-]{36}$/i.test(id) || seen.has(id)) continue
    seen.add(id)
    out.push({
      heroId,
      skinId: Number(v?.skinId) || 0,
      name: String(v?.itemName ?? '').trim(),
      url: prestigeArtUrl(id)
    })
  }
  return out
}

/** 轮换：洗牌后的顺序（seed 固定时结果固定，方便测试） */
export function shuffleArts<T>(list: T[], seed = Date.now()): T[] {
  const a = [...list]
  let x = seed >>> 0 || 1
  for (let i = a.length - 1; i > 0; i--) {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    const j = (x >>> 0) % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
