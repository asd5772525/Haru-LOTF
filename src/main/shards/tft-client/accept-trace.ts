/**
 * 云顶自动接受的最近记录：认出的日志行、状态、POST 结果。
 * 诊断导出会单独列出这一段（不受日志尾部 512 KB 截断影响）。不记录令牌。
 */
const MAX = 300
const trace: string[] = []

function stamp(d = new Date()) {
  const p = (n: number, w = 2) => String(n).padStart(w, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`
}

export function pushTftAcceptTrace(msg: string) {
  trace.push(`[${stamp()}] ${msg.replace(/Bearer\s+\S+/gi, 'Bearer ***')}`)
  if (trace.length > MAX) trace.splice(0, trace.length - MAX)
}

export function getTftAcceptTrace(): string[] {
  return [...trace]
}
