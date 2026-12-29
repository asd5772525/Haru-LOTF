/**
 * 1.6.80：防止 IPC 函数重复注册（1.6.75 / 1.6.76 启动报
 * 「Function "resetPosition" in namespace "window-manager-main/game-hint-window" already exists」）。
 *
 * 不需要 Electron：静态扫描 src/main/shards 下所有 onCall(命名空间, '函数名') 调用，
 * 按命名空间分组（窗口 = 基类 BaseAkariWindow 注册的 + 子类自己注册的），同一组里重名就失败。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const SHARDS = join(__dirname, '..')
const BASE_WINDOW = join(SHARDS, 'window-manager', 'base-akari-window.ts')

/** 一个文件里的 onCall 调用：[命名空间表达式, 函数名] */
export function collectOnCalls(src: string): { ns: string; name: string }[] {
  const out: { ns: string; name: string }[] = []
  const re = /\.onCall\(\s*([^,()]+?)\s*,\s*['"`]([^'"`]+)['"`]/g
  let m: RegExpExecArray | null
  while ((m = re.exec(src))) out.push({ ns: m[1].replace(/\s+/g, ''), name: m[2] })
  return out
}

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) return walk(p)
    return p.endsWith('.ts') && !p.endsWith('.test.ts') ? [p] : []
  })

/**
 * 分组：窗口目录（window-manager/<窗口>/）一组，并带上基类注册的函数；
 * 其它 shard 目录一组（一个 shard 一个命名空间）。
 */
export function groupRegistrations(files: { path: string; src: string }[], baseSrc: string) {
  const base = collectOnCalls(baseSrc).filter((c) => c.ns.endsWith('_namespace'))
  const groups = new Map<string, { name: string; from: string }[]>()
  const add = (g: string, name: string, from: string) => {
    if (!groups.has(g)) groups.set(g, [])
    groups.get(g)!.push({ name, from })
  }
  for (const f of files) {
    const parts = f.path.split('/')
    const isWindowDir = parts[0] === 'window-manager' && parts.length >= 3
    const calls = collectOnCalls(f.src)
    if (isWindowDir) {
      const g = `window-manager/${parts[1]}`
      // 一个文件里可能有多个窗口类（cd-timer），按类分开
      const classes = f.src.split(/\nexport class /).slice(1)
      if (classes.length > 1) {
        for (const c of classes) {
          const cls = c.slice(0, c.search(/[\s<]/))
          if (/extends\s+BaseAkariWindow/.test(c.slice(0, 200)))
            base.forEach((b) => add(`${g}#${cls}`, b.name, 'BaseAkariWindow'))
          collectOnCalls(c).forEach((x) => add(`${g}#${cls}`, x.name, f.path))
        }
        continue
      }
      if (/extends\s+BaseAkariWindow/.test(f.src))
        base.forEach((b) => add(g, b.name, 'BaseAkariWindow'))
      calls.forEach((x) => add(g, x.name, f.path))
    } else if (f.path !== 'window-manager/base-akari-window.ts') {
      // 同一个 shard 里不同命名空间表达式也可能是同一个命名空间，宁可误报也按一组算
      calls.forEach((x) => add(parts.length > 1 ? parts[0] : f.path, `${x.name}`, f.path))
    }
  }
  return groups
}

export function duplicates(groups: Map<string, { name: string; from: string }[]>) {
  const dup: string[] = []
  for (const [g, list] of groups) {
    const seen = new Map<string, string>()
    for (const { name, from } of list) {
      if (seen.has(name)) dup.push(`${g}: "${name}"（${seen.get(name)} 和 ${from}）`)
      else seen.set(name, from)
    }
  }
  return dup
}

const load = () =>
  walk(SHARDS).map((p) => ({
    path: relative(SHARDS, p).split(sep).join('/'),
    src: readFileSync(p, 'utf8')
  }))

describe('1.6.80 IPC 不重复注册', () => {
  it('扫描器认得出各种写法', () => {
    const src = `
      this._ipc.onCall(this._namespace, 'a', () => 1)
      this._context.ipc.onCall(
        this._namespace,
        'b',
        async () => {}
      )
      ipc.onCall(namespace, "c", () => {})
      this._ipc.onCall(TencentDataMain.id, 'd', () => {})`
    expect(collectOnCalls(src).map((c) => c.name)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('能抓到 1.6.76 那种「子类又注册了一次 resetPosition」', () => {
    const base = `this._context.ipc.onCall(this._namespace, 'resetPosition', () => {})`
    const win = `export class AkariGameHintWindow extends BaseAkariWindow<A, B> {
      x() { this._ipc.onCall(this._namespace, 'resetPosition', () => {}) }
    }`
    const d = duplicates(
      groupRegistrations([{ path: 'window-manager/game-hint-window/window.ts', src: win }], base)
    )
    expect(d).toHaveLength(1)
    expect(d[0]).toContain('resetPosition')
  })

  it('当前代码里每个命名空间的函数名都唯一（含窗口基类 + 子类）', () => {
    const files = load()
    const groups = groupRegistrations(files, readFileSync(BASE_WINDOW, 'utf8'))
    // 扫到了东西（防止路径写错导致空跑）
    expect(groups.get('window-manager/game-hint-window')?.length ?? 0).toBeGreaterThan(15)
    expect(groups.size).toBeGreaterThan(15)
    expect(duplicates(groups)).toEqual([])
  })
})
