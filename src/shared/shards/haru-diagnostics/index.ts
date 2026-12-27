export const HARU_DIAGNOSTICS_NAMESPACE = 'haru-diagnostics-main'

export type SelfCheckStatus = 'ok' | 'warn' | 'fail'

export interface SelfCheckItem {
  key: string
  name: string
  status: SelfCheckStatus
  detail: string
  /** 出问题时给用户的建议 */
  hint?: string
}

export interface SelfCheckReport {
  at: number
  items: SelfCheckItem[]
}

/** 导出诊断信息时去掉可能的敏感字段（令牌、密码、Cookie 等） */
export function redactSensitive(text: string) {
  return text
    .replace(/((?:Basic|Bearer)\s+)[A-Za-z0-9+/=._-]{8,}/g, '$1***')
    .replace(/(--remoting-auth-token=)\S+/gi, '$1***')
    .replace(
      /("?(?:password|passwd|token|cookie|riotClientAuthToken|remotingAuthToken|access_token|refresh_token)"?\s*[:=]\s*)("[^"]*"|[^\s,}]+)/gi,
      '$1"***"'
    )
}
