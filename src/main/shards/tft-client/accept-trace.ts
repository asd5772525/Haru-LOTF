/**
 * 云顶自动接受的最近记录：认出的日志行、状态、POST 结果。
 * 诊断导出会单独列出这一段（不受日志尾部 512 KB 截断影响）。不记录令牌。
 */
const MAX = 300
/** 1.6.43：单条最长字符数（画面识别的 detail 可能很长），总量 ≤ 300 × 1000 字符 */
export const TFT_TRACE_LINE_MAX = 1000
const trace: string[] = []

function stamp(d = new Date()) {
  const p = (n: number, w = 2) => String(n).padStart(w, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`
}

export function pushTftAcceptTrace(msg: string) {
  let line = `[${stamp()}] ${msg.replace(/Bearer\s+\S+/gi, 'Bearer ***')}`
  if (line.length > TFT_TRACE_LINE_MAX) line = `${line.slice(0, TFT_TRACE_LINE_MAX)} …(截断 ${line.length - TFT_TRACE_LINE_MAX} 字)`
  trace.push(line)
  if (trace.length > MAX) trace.splice(0, trace.length - MAX)
}

export function getTftAcceptTrace(): string[] {
  return [...trace]
}
