/**
 * 日志轮转与清理（1.6.43）。
 *
 * 1.6.42 及以前：每次启动新建一个 LA_<时间>.log，单个文件到 128 MB 才切，没有 maxFiles，
 * 也从不删以前启动留下的日志 —— 长期挂着用，logs 目录会一直变大。
 * 现在：单次启动内 5 MB × 最多 5 个文件（tailable：当前文件名里永远是最新的日志，诊断导出读它）；
 * 启动时再清掉以前启动留下的旧日志，只留最近的若干个、总大小有上限。
 */

/** 单个日志文件上限 */
export const LOG_MAX_SIZE = 5 * 1024 * 1024
/** 单次启动最多几个日志文件（含当前） */
export const LOG_MAX_FILES = 5
/** 以前启动留下的日志：最多留几个文件 */
export const OLD_LOGS_MAX_FILES = 20
/** 以前启动留下的日志：总大小上限 */
export const OLD_LOGS_MAX_BYTES = 50 * 1024 * 1024

/** 本软件写的日志文件名：LA_YYYYMMDD_HHmmssSSS.log，轮转出来的加数字后缀 LA_..._1.log / LA_...1.log */
export const APP_LOG_RE = /^LA_\d{8}_\d{9}\d*\.log$/

export interface LogFileInfo {
  name: string
  size: number
  mtimeMs: number
}

/**
 * 选出要删的旧日志：不动本次启动的文件（同一前缀），其余按修改时间从新到旧保留，
 * 超过 maxFiles 个或累计超过 maxBytes 时，从那个开始更旧的全删。不是本软件日志命名的文件一律不动。
 */
export function pickLogsToPrune(
  files: LogFileInfo[],
  currentFilename: string,
  maxFiles = OLD_LOGS_MAX_FILES,
  maxBytes = OLD_LOGS_MAX_BYTES
): string[] {
  const currentStem = currentFilename.replace(/\.log$/, '')
  const old = files
    .filter((f) => APP_LOG_RE.test(f.name) && !f.name.startsWith(currentStem))
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
  const remove: string[] = []
  let kept = 0
  let bytes = 0
  let full = false
  for (const f of old) {
    if (!full && kept < maxFiles && bytes + f.size <= maxBytes) {
      kept++
      bytes += f.size
    } else {
      // 一旦超限，更旧的全部删掉（只留最新的一段）
      full = true
      remove.push(f.name)
    }
  }
  return remove
}
