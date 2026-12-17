import type { AkariLeagueServerEndpoint } from '@shared/shards/akari-api'

export function getSgpServerId(region: string, rsoPlatformId?: string) {
  const r = (region || '').toUpperCase()
  const p = (rsoPlatformId || '').toUpperCase()

  if (!r) {
    return ''
  }

  if (r === 'TENCENT') {
    // `p` is already `(rsoPlatformId || '').toUpperCase()`, so no extra fallback is needed.
    return `TENCENT_${p}`.toUpperCase()
  }

  // Normalize known LCU region codes into SGP config IDs.
  // Built-in SGP config uses IDs like NA1/BR1/OC1/LA1/LA2, while some clients emit NA/BR/OCE/LAN/LAS.
  const aliases: Record<string, string> = {
    NA: 'NA1',
    BR: 'BR1',
    TR: 'TR1',
    LAN: 'LA1',
    LAS: 'LA2',
    OCE: 'OC1',
    EUW1: 'EUW',
    JP1: 'JP'
  }

  return (aliases[r] || r).toUpperCase()
}

/**
 * 国服新大区兜底：配置里没有的 TENCENT_XXX，按国服 SGP 的常见域名规则推测地址
 * （xxx-sgp.lol.qq.com:21019）。仓库 config/league-servers.json 里写了的以配置为准。
 */
export function guessTencentSgpServer(sgpServerId: string): AkariLeagueServerEndpoint | null {
  const m = /^TENCENT_([A-Z0-9]+)$/.exec((sgpServerId || '').toUpperCase())
  if (!m) {
    return null
  }
  const url = `https://${m[1].toLowerCase()}-sgp.lol.qq.com:21019`
  return { matchHistory: url, common: url, isTencent: true }
}
