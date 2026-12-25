import { createRequire } from 'node:module'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const { runtimePackageDirs, unusedPackageNames, BUILD_ONLY } = require('./runtime-deps.cjs')
const root = path.resolve(__dirname, '..')
const pkg = require('../package.json')

describe('runtime-deps', () => {
  it('keeps every runtime dependency', () => {
    const keep: Set<string> = runtimePackageDirs(root)
    for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) {
      if (BUILD_ONLY.has(dep)) continue
      expect(keep.has(path.join(root, 'node_modules', dep)), dep).toBe(true)
    }
  })

  it('never excludes a package name that runtime code needs', () => {
    const unused: string[] = unusedPackageNames(root)
    for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) {
      expect(unused).not.toContain(dep)
    }
    // typeorm 依赖 dayjs，而项目根目录的 dayjs 是开发依赖：按名字判断必须保留
    expect(unused).not.toContain('dayjs')
    expect(unused).not.toContain('league-akari-native-win32')
  }, 30_000) // 1.6.60：要扫一遍 node_modules，磁盘慢时 5 秒默认超时不够
})
