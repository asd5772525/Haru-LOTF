/**
 * 1.6.81：城邦徽记（美术包 A 类，144px 彩色 / 48px 单色白版）。
 * 显示 ≥ 30px 用彩色，≤ 24px 用单色。主窗口、指挥台、对局提示卡共用。
 */
const COLOR = import.meta.glob('../../assets/hub/emblems/*.webp', {
  eager: true,
  import: 'default'
}) as Record<string, string>

/** 旧模式令牌里的城邦名 → 徽记文件名 */
const ALIAS: Record<string, string> = { piltoverzaun: 'piltover', bandlecity: 'bandle' }

export function regionEmblem(key: string | null | undefined, mono = false): string {
  const k = ALIAS[key ?? ''] ?? key ?? 'runeterra'
  const f = (n: string) => COLOR[`../../assets/hub/emblems/${n}${mono ? '-mono' : ''}.webp`]
  return f(k) ?? f('runeterra') ?? ''
}
