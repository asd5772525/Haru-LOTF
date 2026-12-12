// 计算运行时真正需要的 node_modules，返回给 electron-builder 用的排除规则。
// 原理：从 package.json 的 dependencies 出发，按 Node 的查找规则沿 dependencies /
// optionalDependencies 走一遍依赖树；没走到的包（以及下面列出的只在编译/命令行用到的包）
// 都不打进安装包。
const fs = require('node:fs')
const path = require('node:path')

// 只在编译原生模块或命令行工具里用到，运行时不会 require
const BUILD_ONLY = new Set([
  'prebuild-install', // better-sqlite3 安装时下载预编译文件
  'node-gyp',
  'node-addon-api', // league-akari-native-win32 编译用，.node 已预编译
  'yargs' // typeorm 命令行工具
])

function findPackage(name, fromDir, rootDir) {
  let dir = fromDir
  for (;;) {
    const p = path.join(dir, 'node_modules', name)
    if (fs.existsSync(path.join(p, 'package.json'))) return p
    if (dir === rootDir) return null
    const up = path.dirname(dir)
    if (up === dir) return null
    dir = up
  }
}

function runtimePackageDirs(rootDir) {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'))
  const seen = new Set()
  const visit = (name, fromDir) => {
    if (BUILD_ONLY.has(name)) return
    const p = findPackage(name, fromDir, rootDir)
    if (!p || seen.has(p)) return
    seen.add(p)
    const j = JSON.parse(fs.readFileSync(path.join(p, 'package.json'), 'utf8'))
    for (const dep of Object.keys({ ...j.dependencies, ...j.optionalDependencies })) {
      visit(dep, p)
    }
  }
  for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) {
    visit(dep, rootDir)
  }
  return seen
}

function allPackageDirs(nodeModulesDir) {
  const out = []
  if (!fs.existsSync(nodeModulesDir)) return out
  for (const name of fs.readdirSync(nodeModulesDir)) {
    if (name.startsWith('.')) continue
    const full = path.join(nodeModulesDir, name)
    if (name.startsWith('@')) {
      for (const sub of fs.readdirSync(full)) {
        const p = path.join(full, sub)
        if (fs.existsSync(path.join(p, 'package.json'))) {
          out.push(p, ...allPackageDirs(path.join(p, 'node_modules')))
        }
      }
    } else if (fs.existsSync(path.join(full, 'package.json'))) {
      out.push(full, ...allPackageDirs(path.join(full, 'node_modules')))
    }
  }
  return out
}

const pkgName = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).name

/**
 * 运行时完全用不到的包名。
 * 按包名而不是按路径判断：electron-builder 打包时会重新整理 node_modules 的层级
 * （比如把 typeorm/node_modules/dayjs 提到顶层），按路径排除会误删运行时需要的包。
 * 所以只要任何一个运行时包用到某个名字，这个名字的所有副本都保留。
 */
function unusedPackageNames(rootDir) {
  const keepNames = new Set([...runtimePackageDirs(rootDir)].map(pkgName))
  const names = new Set(allPackageDirs(path.join(rootDir, 'node_modules')).map(pkgName))
  return [...names].filter((n) => n && !keepNames.has(n) && n !== 'electron').sort()
}

function excludePatterns(rootDir) {
  return unusedPackageNames(rootDir).flatMap((n) => [
    `!node_modules/${n}{,/**}`,
    `!node_modules/**/node_modules/${n}{,/**}`
  ])
}

module.exports = { BUILD_ONLY, runtimePackageDirs, unusedPackageNames, excludePatterns }
