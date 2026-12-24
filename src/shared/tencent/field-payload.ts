/**
 * 掌盟 odp_proxy 响应：data._fieldValues 是 { R12345: "<JSON 字符串>" , ... }，字段名（R 编号）会变，
 * 而且可能不止一个字段。按「解析后包含期望键」找对应字段，都没有才退回第一个（1.6.42 代码审查 3）。
 */
export function pickFieldPayload(raw: any, expectedKey: string): Record<string, any> | null {
  const values = raw?.data?._fieldValues
  if (!values || typeof values !== 'object') return null
  let first: Record<string, any> | null = null
  for (const v of Object.values(values)) {
    let parsed: unknown = v
    if (typeof v === 'string') {
      try {
        parsed = JSON.parse(v)
      } catch {
        continue
      }
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue
    const obj = parsed as Record<string, any>
    if (expectedKey in obj) return obj
    if (!first) first = obj
  }
  return first
}
