const fs = require('node:fs')
const path = require('node:path')

const PACKAGED_APP_REMOVALS = [
  path.join('resources', 'app.asar.unpacked', 'node_modules', 'league-akari-native-win32', 'src'),
  path.join(
    'resources',
    'app.asar.unpacked',
    'node_modules',
    'league-akari-native-win32',
    'dist',
    'tsconfig.tsbuildinfo'
  )
]

// Electron 自带、但本程序用不到的文件：WebGPU 着色器编译器（不用 WebGPU）
const ELECTRON_UNUSED_FILES = ['dxcompiler.dll', 'dxil.dll']

const brandUpdater = require('./brand-updater.cjs')

module.exports = async function trimPackagedApp(context) {
  await brandUpdater(context)
  if (context.electronPlatformName === 'win32') {
    for (const name of ELECTRON_UNUSED_FILES) {
      fs.rmSync(path.join(context.appOutDir, name), { force: true })
    }
  }
  for (const relativePath of PACKAGED_APP_REMOVALS) {
    fs.rmSync(path.join(context.appOutDir, relativePath), {
      force: true,
      recursive: true
    })
  }
}
