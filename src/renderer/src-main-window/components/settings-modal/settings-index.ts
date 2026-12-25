/**
 * 设置页索引（1.6.35：9 个页签精简成 6 个 + 搜索）。
 *
 * 每条设置只在一个地方出现；这里登记它在哪个页签、哪一组、是否在「高级」里、是否和顶栏开关是同一个值。
 * 搜索、页签上的数量、旧页签 id 的跳转都从这里算。设置行在模板里用 data-sid 对应这里的 id。
 */

export type SettingsTabKey = 'general' | 'aram' | 'tft' | 'automation' | 'windows' | 'about'

export const SETTINGS_TABS: { key: SettingsTabKey; label: string; desc: string }[] = [
  { key: 'general', label: '通用', desc: '窗口、语言、外观、客户端连接和隐私。' },
  { key: 'aram', label: '大乱斗', desc: '选人、自动选人、符文与技能、战绩与对局。只在大乱斗里生效。' },
  { key: 'tft', label: '云顶', desc: '阵容列表和对局中的置顶小窗。' },
  {
    key: 'automation',
    label: '自动化',
    desc: '大乱斗和云顶都生效的自动操作。大乱斗专属的选人、符文在「大乱斗」页签。'
  },
  { key: 'windows', label: '小窗与快捷键', desc: '大厅助手、对局叠加窗口，以及所有快捷键。' },
  { key: 'about', label: '关于与更新', desc: '版本、更新、数据导入导出；不常用的放在「高级」里。' }
]

export interface SettingsEntry {
  id: string
  tab: SettingsTabKey
  /** 组名（页签里的小标题） */
  section: string
  label: string
  /** 搜索用的别名 / 旧名字 */
  keywords?: string[]
  /** 在哪个「高级」折叠组里（组 id） */
  advanced?: string
  /** 顶栏上有同一个开关 */
  topbar?: boolean
}

export const SETTINGS_ENTRIES: SettingsEntry[] = [
  // 通用
  { id: 'general.closeAction', tab: 'general', section: '窗口与语言', label: '主窗口关闭策略', keywords: ['托盘', '退出', '关闭'] },
  { id: 'general.locale', tab: 'general', section: '窗口与语言', label: '语言 / Language', keywords: ['中文', 'english'] },
  { id: 'general.background', tab: 'general', section: '外观', label: '背景', keywords: ['皮肤', '原画', 'mica', '云母', '主界面'] },
  { id: 'general.autoConnect', tab: 'general', section: '客户端连接', label: '自动连接客户端', keywords: ['lcu', '连接'] },
  { id: 'general.connectSound', tab: 'general', section: '客户端连接', label: '语音提示 · 连接成功', keywords: ['声音', '提示音', '音效', '音量', '语音', '语音提示', '系统上线', '连接成功', 'sound'] },
  { id: 'general.acceptSound', tab: 'general', section: '客户端连接', label: '语音提示 · 自动接受成功', keywords: ['声音', '提示音', '音效', '语音', '语音提示', '接受成功', '自动接受', '云顶自动接受', '祝好运', 'sound'] },
  { id: 'general.updateSound', tab: 'general', section: '客户端连接', label: '语音提示 · 新版本可用', keywords: ['声音', '提示音', '音效', '语音', '语音提示', '新版本', '更新', 'update', 'sound'] },
  { id: 'general.praiseSound', tab: 'general', section: '客户端连接', label: '语音提示 · 启动问候', keywords: ['问候', '欢迎', '声音', '提示音', '音效', '语音', '语音提示', '哈鲁哥真帅', '启动', '打开', '彩蛋', 'sound'] },
  { id: 'general.wegamePath', tab: 'general', section: '客户端连接', label: 'WeGame 路径', keywords: ['wegame', '启动', 'wegame.exe', '腾讯', '图标'] },
  { id: 'general.respawnTimer', tab: 'general', section: '对局中', label: '复活倒计时', keywords: ['重生'], topbar: true },
  { id: 'general.streamerMode', tab: 'general', section: '隐私', label: '直播模式（隐藏敏感信息）', keywords: ['主播', '隐私', '名字'] },
  { id: 'general.streamerStyledName', tab: 'general', section: '隐私', label: '使用风格化的名字', keywords: ['直播'] },
  { id: 'general.contentProtection', tab: 'general', section: '隐私', label: '内容保护', keywords: ['录屏', '截图'] },

  // 大乱斗
  { id: 'aram.autoJump', tab: 'aram', section: '选人', label: '选人时自动跳转到大乱斗页', keywords: ['选人', '跳转'] },
  { id: 'aram.flashTaskbar', tab: 'aram', section: '选人', label: '选人时不弹出主窗口，只闪烁任务栏', keywords: ['任务栏', '弹出'] },
  { id: 'aram.teamSide', tab: 'aram', section: '选人', label: '告知队友红蓝方', keywords: ['地图位置', '红方', '蓝方'] },
  { id: 'aram.autoSelect', tab: 'aram', section: '自动选人', label: '自动选人 / 禁用', keywords: ['意向英雄', '替补席', '自动选择'], topbar: true },
  { id: 'aram.autoLoadout', tab: 'aram', section: '符文与技能', label: '英雄确定后自动换符文和召唤师技能', keywords: ['符文', '技能', 'haru 页', '自动应用'] },
  { id: 'aram.flashPosition', tab: 'aram', section: '符文与技能', label: '闪现放在 D / F', keywords: ['闪现'] },
  { id: 'aram.autoItems', tab: 'aram', section: '符文与技能', label: '自动注入推荐出装', keywords: ['装备页', '出装', '选人时自动写入装备页', '注入', 'item set'] },
  { id: 'aram.itemSetLimit', tab: 'aram', section: '符文与技能', label: '每个英雄最多写入 N 套', keywords: ['装备页', '出装', '流派', '多套', 'AP', 'AD', '无限火力', 'item set'] },
  { id: 'aram.augmentOverlay', tab: 'aram', section: '符文与技能', label: '对局中置顶显示推荐海克斯', keywords: ['海克斯', '强化', '小窗', '置顶', '叠加', 'augment'] },
  { id: 'aram.champOverride', tab: 'aram', section: '符文与技能', label: '按英雄自定义（覆盖推荐）', keywords: ['自动英雄配置', '英雄配置', '预设'] },
  { id: 'aram.legacyOpgg', tab: 'aram', section: '符文与技能', label: '旧版 OP.GG 方式写入符文 / 技能', keywords: ['op.gg'], advanced: 'aram-loadout-adv' },
  { id: 'aram.refreshAfterGame', tab: 'aram', section: '战绩与对局', label: '对局结束后刷新战绩', keywords: ['战绩页面'] },
  { id: 'aram.loadCount', tab: 'aram', section: '战绩与对局', label: '战绩加载数量', keywords: ['战绩页面'] },
  { id: 'aram.ogEnabled', tab: 'aram', section: '战绩与对局', label: '对局分析', keywords: ['对局', '当前对局'] },
  { id: 'aram.ogAutoRoute', tab: 'aram', section: '战绩与对局', label: '对局开始时自动切到对局页', keywords: ['对局'] },
  { id: 'aram.ogMatchCount', tab: 'aram', section: '战绩与对局', label: '对局战绩分析数量', keywords: ['对局'] },
  { id: 'aram.ogLobby', tab: 'aram', section: '战绩与对局', label: '在房间阶段生效', keywords: ['对局'] },
  { id: 'aram.ogPremade', tab: 'aram', section: '战绩与对局', label: '预组队推测对局数阈值', keywords: ['开黑', '组队'] },
  { id: 'aram.ogChampUsage', tab: 'aram', section: '战绩与对局', label: '显示英雄使用情况', keywords: ['玩家卡片', '熟练度'] },
  { id: 'aram.ogTags', tab: 'aram', section: '战绩与对局', label: '玩家卡片标签', keywords: ['连胜', '连败', '标签'] },
  { id: 'aram.ogConcurrency', tab: 'aram', section: '战绩与对局', label: '并发请求数量', advanced: 'aram-og-adv' },
  { id: 'aram.ogDetails', tab: 'aram', section: '战绩与对局', label: '对局详情加载数量', advanced: 'aram-og-adv' },
  { id: 'aram.ogTagPref', tab: 'aram', section: '战绩与对局', label: '队列筛选偏好', advanced: 'aram-og-adv' },

  // 云顶
  { id: 'tft.density', tab: 'tft', section: '阵容', label: '列表密度', keywords: ['紧凑', '舒适', '头像大小'] },
  { id: 'tft.lineupAge', tab: 'tft', section: '阵容', label: '公众号文章只收近几天', keywords: ['7 天', '14 天', '过期', '阵容'] },
  { id: 'tft.collapseSameCode', tab: 'tft', section: '阵容', label: '相同阵容码自动折叠', keywords: ['重复', '阵容码', '合并'] },
  { id: 'tft.overlayAutoShow', tab: 'tft', section: '置顶小窗', label: '云顶对局自动弹出小窗', keywords: ['自动小窗', '置顶'], topbar: true },
  { id: 'tft.overlayOpacity', tab: 'tft', section: '置顶小窗', label: '小窗不透明度', keywords: ['透明'] },
  { id: 'tft.overlayClickThrough', tab: 'tft', section: '置顶小窗', label: '鼠标穿透', keywords: ['点击穿透'] },
  { id: 'tft.overlayReset', tab: 'tft', section: '置顶小窗', label: '重置小窗位置', keywords: ['位置'] },

  // 自动化
  { id: 'auto.accept', tab: 'automation', section: '匹配与接受', label: '自动接受对局', keywords: ['接受', '确认'], topbar: true },
  { id: 'auto.acceptDelay', tab: 'automation', section: '匹配与接受', label: '接受延时', keywords: ['延迟'] },
  { id: 'auto.tftScreenClick', tab: 'automation', section: '匹配与接受', label: '画面点击兜底（云顶）', keywords: ['云顶自动接受', '画面', '点击', '模拟点击', '截图', '确认框', '接受按钮', '兜底'] },
  { id: 'auto.tftScreenClickFrames', tab: 'automation', section: '匹配与接受', label: '保存未识别的画面（诊断）', keywords: ['截图', '隐私', '诊断', '保存画面', '画面点击兜底'] },
  { id: 'auto.reconnect', tab: 'automation', section: '匹配与接受', label: '断线自动重连', keywords: ['重新连接'] },
  { id: 'auto.honor', tab: 'automation', section: '对局结束', label: '自动点赞', keywords: ['荣誉'] },
  { id: 'auto.playAgain', tab: 'automation', section: '对局结束', label: '自动返回房间', keywords: ['再来一局'] },
  { id: 'auto.matchmaking', tab: 'automation', section: '组队与社交', label: '自动匹配', advanced: 'auto-social' },
  { id: 'auto.leader', tab: 'automation', section: '组队与社交', label: '房主转交（不当房主）', advanced: 'auto-social' },
  { id: 'auto.invitations', tab: 'automation', section: '组队与社交', label: '自动处理房间邀请', advanced: 'auto-social' },
  { id: 'auto.reply', tab: 'automation', section: '组队与社交', label: '自动回复', advanced: 'auto-social' },
  { id: 'auto.inviteFriends', tab: 'automation', section: '组队与社交', label: '邀请好友进入房间', advanced: 'auto-social' },

  // 小窗与快捷键
  { id: 'win.auxEnabled', tab: 'windows', section: '大厅助手', label: '启用大厅助手小窗', keywords: ['小窗口', '辅助窗口'] },
  { id: 'win.auxAutoShow', tab: 'windows', section: '大厅助手', label: '自动弹出和关闭', keywords: ['小窗口'] },
  { id: 'win.auxOpacity', tab: 'windows', section: '大厅助手', label: '大厅助手不透明度', keywords: ['透明'] },
  { id: 'win.auxSkin', tab: 'windows', section: '大厅助手', label: '皮肤设置器', keywords: ['皮肤'] },
  { id: 'win.auxReset', tab: 'windows', section: '大厅助手', label: '重置大厅助手位置', keywords: ['位置'] },
  { id: 'win.ogWindow', tab: 'windows', section: '对局叠加窗口', label: '启用对局叠加窗口', keywords: ['叠加', '游戏内'] },
  { id: 'win.keyOverlay', tab: 'windows', section: '快捷键', label: '开关云顶小窗', keywords: ['alt+shift+t', '快捷键'] },
  { id: 'win.keyPrev', tab: 'windows', section: '快捷键', label: '小窗上一个阵容', keywords: ['快捷键'] },
  { id: 'win.keyNext', tab: 'windows', section: '快捷键', label: '小窗下一个阵容', keywords: ['快捷键'] },
  { id: 'win.keyOgWindow', tab: 'windows', section: '快捷键', label: '显示对局叠加窗口', keywords: ['快捷键'] },
  { id: 'win.cdEnabled', tab: 'windows', section: '技能计时器窗口', label: '启用技能计时器窗口', keywords: ['计时器', '召唤师技能'], advanced: 'win-cdtimer' },
  { id: 'win.cdKey', tab: 'windows', section: '技能计时器窗口', label: '计时器窗口快捷键', keywords: ['快捷键'], advanced: 'win-cdtimer' },
  { id: 'win.cdReset', tab: 'windows', section: '技能计时器窗口', label: '重置计时器窗口位置', advanced: 'win-cdtimer' },
  { id: 'win.cdType', tab: 'windows', section: '技能计时器窗口', label: '计时器类型', advanced: 'win-cdtimer' },
  { id: 'win.cdReverse', tab: 'windows', section: '技能计时器窗口', label: '反转时间调整方向', advanced: 'win-cdtimer' },

  // 关于与更新
  { id: 'about.version', tab: 'about', section: '关于', label: '版本与许可', keywords: ['关于', 'mit'] },
  { id: 'about.autoCheck', tab: 'about', section: '更新', label: '自动检查更新' },
  { id: 'about.autoDownload', tab: 'about', section: '更新', label: '自动下载更新' },
  { id: 'about.whatsNew', tab: 'about', section: '更新', label: '更新内容', keywords: ['changelog', '更新日志'] },
  { id: 'about.checkUpdates', tab: 'about', section: '更新', label: '检查更新', keywords: ['新版本', '下载'] },
  { id: 'about.tagged', tab: 'about', section: '数据', label: '管理标记的玩家', keywords: ['标记', '存储'] },
  { id: 'about.export', tab: 'about', section: '数据', label: '导出设置', keywords: ['备份'] },
  { id: 'about.import', tab: 'about', section: '数据', label: '导入设置', keywords: ['恢复'] },
  { id: 'about.lolSource', tab: 'about', section: '高级', label: '首选数据源', keywords: ['sgp', 'lcu'], advanced: 'about-adv' },
  { id: 'about.wmi', tab: 'about', section: '高级', label: '使用 WMI 查询命令行', advanced: 'about-adv' },
  { id: 'about.rebuildWmi', tab: 'about', section: '高级', label: '重建 WMI', advanced: 'about-adv' },
  { id: 'about.logLevel', tab: 'about', section: '高级', label: '日志级别', keywords: ['log'], advanced: 'about-adv' },
  { id: 'about.proxy', tab: 'about', section: '高级', label: 'HTTP 代理', keywords: ['proxy', '代理主机', '端口'], advanced: 'about-adv' },
  { id: 'about.hwAccel', tab: 'about', section: '高级', label: '禁用硬件加速', keywords: ['gpu'], advanced: 'about-adv' },
  { id: 'about.dev', tab: 'about', section: '高级', label: '开发者（日志 / 数据目录、LCU 事件、运行信息）', keywords: ['调试', 'debug', '目录'], advanced: 'about-adv' },
  { id: 'about.uninstall', tab: 'about', section: '卸载', label: '卸载应用' }
]

/** 旧页签 id（1.6.34 及以前）→ 新页签；带锚点的会滚到对应那一行 */
const LEGACY_TABS: Record<string, { tab: SettingsTabKey; anchor?: string }> = {
  basic: { tab: 'general' },
  app: { tab: 'general' },
  misc: { tab: 'general', anchor: 'general.streamerMode' },
  'ongoing-game': { tab: 'aram', anchor: 'aram.ogEnabled' },
  'player-tabs': { tab: 'aram', anchor: 'aram.refreshAfterGame' },
  'multi-window': { tab: 'windows' },
  storage: { tab: 'about', anchor: 'about.tagged' },
  debug: { tab: 'about', anchor: 'about.dev' },
  about: { tab: 'about' },
  automation: { tab: 'automation' }
}

/** 打开设置时的目标：新页签 id、旧页签 id、或某条设置的 id（如 'auto.accept'） */
export function resolveSettingsTarget(name: string | null | undefined): {
  tab: SettingsTabKey
  anchor?: string
} {
  if (!name) return { tab: 'general' }
  if (SETTINGS_TABS.some((t) => t.key === name)) return { tab: name as SettingsTabKey }
  if (LEGACY_TABS[name]) return LEGACY_TABS[name]
  const entry = SETTINGS_ENTRIES.find((e) => e.id === name)
  if (entry) return { tab: entry.tab, anchor: entry.id }
  return { tab: 'general' }
}

/** 页签上显示的数量：「9」或「6 + 高级」 */
export function tabCountLabel(tab: SettingsTabKey, entries = SETTINGS_ENTRIES): string {
  const list = entries.filter((e) => e.tab === tab)
  const normal = list.filter((e) => !e.advanced).length
  return list.some((e) => e.advanced) ? `${normal} + 高级` : String(normal)
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * 搜索设置：空格分开的每个词都要命中（名称 / 组名 / 页签名 / 别名）。
 * 排序：名称开头命中 > 名称包含 > 只命中组名或别名；同分保持登记顺序。
 */
export function searchSettings(query: string, entries = SETTINGS_ENTRIES): SettingsEntry[] {
  const words = norm(query).split(' ').filter(Boolean)
  if (!words.length) return []
  const tabLabel = (k: SettingsTabKey) => SETTINGS_TABS.find((t) => t.key === k)?.label ?? ''
  return entries
    .map((e, i) => {
      const label = norm(e.label)
      const hay = norm([e.label, e.section, tabLabel(e.tab), ...(e.keywords ?? [])].join(' '))
      if (!words.every((w) => hay.includes(w))) return null
      const w0 = words[0]
      const score = label.startsWith(w0) ? 0 : words.every((w) => label.includes(w)) ? 1 : 2
      return { e, i, score }
    })
    .filter((x): x is { e: SettingsEntry; i: number; score: number } => !!x)
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .map((x) => x.e)
}
