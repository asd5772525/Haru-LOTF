// 1.6.56：在线更新程序 akari-updater.exe 是原作者预编译的（Rust），自带旧图标。
// 窗口里的「League Akari」文字已在仓库里等长替换成「Haru-LOTF」；这里在 Windows 打包时用
// electron-builder 自带的 rcedit 把它的图标和文件描述换成 Haru。失败只告警，不影响打包。
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

function findFile(dir, name, depth = 0) {
  if (depth > 6 || !fs.existsSync(dir)) return null
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isFile() && e.name === name) return p
    if (e.isDirectory()) {
      const r = findFile(p, name, depth + 1)
      if (r) return r
    }
  }
  return null
}

module.exports = async function brandUpdater(context) {
  if (context.electronPlatformName !== 'win32') return
  const exe = findFile(path.join(context.appOutDir, 'resources'), 'akari-updater.exe')
  if (!exe) return console.warn('[brand-updater] 没找到 akari-updater.exe，跳过')
  try {
    const { getRceditBundle } = require('app-builder-lib/out/toolsets/windows')
    const winCodeSign = context.packager?.config?.toolsets?.winCodeSign
    const bundle = await getRceditBundle(winCodeSign)
    const rcedit = process.platform === 'win32' ? bundle.x64 : null
    if (!rcedit || !fs.existsSync(rcedit)) return console.warn('[brand-updater] 不是 Windows 或找不到 rcedit，跳过图标替换')
    const icon = path.join(__dirname, '..', 'resources', 'HARU_ICON.ico')
    execFileSync(rcedit, [
      exe,
      '--set-icon',
      icon,
      '--set-version-string',
      'FileDescription',
      'Haru-LOTF 更新程序',
      '--set-version-string',
      'ProductName',
      'Haru-LOTF'
    ])
    console.log('[brand-updater] 已替换更新程序图标')
  } catch (e) {
    console.warn('[brand-updater] 替换图标失败（不影响打包）：', e && e.message)
  }
}
