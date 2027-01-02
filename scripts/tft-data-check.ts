/**
 * 校验腾讯云顶数据还能被 src/shared/tft/tencent-data.ts 正确解析（CI 定时任务用）
 *
 * 用法：
 *   esbuild scripts/tft-data-check.ts --bundle --platform=node --outfile=out/tft-data-check.cjs
 *   node out/tft-data-check.cjs <目录> [--state <上次通过.json>] [--baseline <基线.json>]
 * 目录里放 chess.js race.js job.js equip.js hex.js lineup_total.json（curl 下载的原始文件）
 *   下载在 .github/workflows/tft-data-check.yml 的 dl()：curl --retry 5 --retry-all-errors --retry-delay 5，
 *   外层 3 轮指数退避（20s → 40s）；本地手动下载请同样带 --retry 3 --retry-all-errors --retry-delay 5。
 * 有致命问题时退出码为 1
 *
 * 1.6.43 阵容数量检查：
 * - 低于 TFT_LINEUP_MIN（19，按 2026-12-18 实测 32 套的约 60% 定）→ 错误；
 * - 低于「上次通过时数量」的 70% → ::warning::（不失败）。
 *   上次通过的数量存在 --state 文件里（CI 用 actions/cache 在几次运行之间保存），
 *   没有时用 --baseline（仓库里的 scripts/tft-data-baseline.json，手动维护的参考值）。
 *   通过后把这次的数量写回 --state。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import {
  TFT_LINEUP_MIN,
  type TftDataFileKey,
  parseLooseJson,
  validateTftData
} from '../src/shared/tft/tencent-data'

const args = process.argv.slice(2)
const flag = (name: string) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const dir = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) || '.'
const statePath = flag('--state')
const baselinePath = flag('--baseline')

function readLineupCount(p: string | undefined): { lineups: number; source: string } | null {
  if (!p || !existsSync(p)) return null
  try {
    const n = Number(JSON.parse(readFileSync(p, 'utf-8'))?.lineups)
    return Number.isFinite(n) && n > 0 ? { lineups: n, source: p } : null
  } catch {
    return null
  }
}
const previous = readLineupCount(statePath) ?? readLineupCount(baselinePath)
const files: Record<TftDataFileKey, string> = {
  chess: 'chess.js',
  race: 'race.js',
  job: 'job.js',
  equip: 'equip.js',
  hex: 'hex.js',
  lineups: 'lineup_total.json'
}

const raw: Partial<Record<TftDataFileKey, any>> = {}
const loadErrors: string[] = []
for (const [key, name] of Object.entries(files) as [TftDataFileKey, string][]) {
  const p = join(dir, name)
  if (!existsSync(p)) {
    loadErrors.push(`缺少文件 ${name}`)
    continue
  }
  try {
    raw[key] = parseLooseJson(readFileSync(p, 'utf-8'))
  } catch (e: any) {
    loadErrors.push(`${name} 不是合法 JSON：${e?.message ?? e}`)
  }
}

const report = validateTftData(raw, {
  minLineups: TFT_LINEUP_MIN,
  previousLineups: previous?.lineups ?? null
})
report.errors.unshift(...loadErrors)

console.log(`数据版本：${report.meta.version} ${report.meta.season} ${report.meta.time}`)
console.log('数量：', JSON.stringify(report.counts))
console.log(
  `阵容数量：${report.counts.lineups}（下限 ${TFT_LINEUP_MIN}；上次通过 ${previous ? `${previous.lineups}，来自 ${previous.source}` : '无记录'}）`
)
for (const w of report.warnings) console.log(`::warning::${w}`)
for (const e of report.errors) console.log(`::error::${e}`)

if (report.errors.length) {
  console.log(`解析校验失败（${report.errors.length} 项）`)
  process.exit(1)
}
if (statePath) {
  mkdirSync(dirname(statePath), { recursive: true })
  writeFileSync(
    statePath,
    JSON.stringify(
      { lineups: report.counts.lineups, version: report.meta.version, checkedAt: new Date().toISOString() },
      null,
      2
    ) + '\n'
  )
}
console.log('解析校验通过')
