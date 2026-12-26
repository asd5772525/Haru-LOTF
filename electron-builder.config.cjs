// electron-builder 配置。用 JS 是为了在打包时自动算出运行时用不到的依赖并排除掉。
const { excludePatterns } = require('./scripts/runtime-deps.cjs')

/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: 'local.haru-lotf',
  productName: 'Haru-LOTF',
  directories: { buildResources: 'build' },
  files: [
    '!**/.vscode/*',
    '!src{,/**}',
    '!electron.vite.config.{js,ts,mjs,cjs}',
    '!electron-builder.config.cjs',
    '!scripts{,/**}',
    '!{.eslintignore,.eslintrc.cjs,.prettierignore,.prettierrc.yaml,dev-app-update.yml,CHANGELOG.md,README.md,README-en.md,FAQ.md}',
    '!{.env,.env.*,.npmrc,pnpm-lock.yaml,yarn.lock}',
    '!{tsconfig.json,tsconfig.node.json,tsconfig.web.json,tsconfig.*.tsbuildinfo,vitest.config.ts}',
    '!{AGENTS.md,CLAUDE.md,PR_REQUIREMENTS.md}',
    '!{.agents,.agents/**,.claude,.claude/**,.codex,.codex/**,.mcp.json,opencode.json}',
    '!.playwright-mcp{,/**}',
    '!.storybook{,/**}',
    '!bench-results{,/**}',
    '!examples',
    '!docs',
    '!pictures',
    '!release{,/**}',
    '!rabi-*',
    '!feedback-platform{,/**}',
    '!native{,/**}',
    '!**/.venv/**',
    '!node_modules/electron{,/**}',
    '!node_modules/@electron-internal{,/**}',
    '!node_modules/@electron/get{,/**}',
    // 运行时用不到的依赖（编译工具、命令行、开发依赖），自动计算
    ...excludePatterns(__dirname),
    // 依赖包里的类型声明、源码映射、TS 源码和说明文档
    '!node_modules/**/*.map',
    '!node_modules/**/*.{d.ts,d.cts,d.mts}',
    '!node_modules/**/*.{md,markdown}',
    '!node_modules/zod/src{,/**}',
    '!node_modules/typeorm/browser{,/**}', // 浏览器/React Native 版，Electron 主进程走 index.js
    '!node_modules/better-sqlite3/{deps,src}{,/**}',
    '!node_modules/better-sqlite3/{binding.gyp,*.gypi}',
    '!node_modules/better-sqlite3/build/Release/{.forge-meta,obj}{,/**}',
    '!node_modules/league-akari-native-win32/{build,lib,scripts,node_modules}{,/**}',
    '!node_modules/league-akari-native-win32/{binding.gyp,tsconfig.json,*.tsbuildinfo}'
  ],
  electronLanguages: ['zh-CN', 'zh-TW', 'en-US'],
  afterPack: './scripts/trim-packaged-app.cjs',
  asarUnpack: ['resources/**'],
  win: {
    target: [
      // 安装包（首次安装用）
      'nsis',
      // 压缩包（软件内在线更新用，akari-updater 解压覆盖）
      '7z'
    ],
    executableName: 'Haru-LOTF',
    icon: 'resources/HARU_ICON.ico',
    // 连接客户端、全局快捷键需要管理员权限，启动时自动请求
    requestedExecutionLevel: 'requireAdministrator'
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowElevation: true,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: 'always',
    createStartMenuShortcut: true,
    shortcutName: 'Haru-LOTF',
    uninstallDisplayName: 'Haru-LOTF',
    installerIcon: 'resources/HARU_ICON.ico',
    uninstallerIcon: 'resources/HARU_ICON.ico',
    // 1.6.56：安装/卸载向导左侧 Haru 侧栏图（164×314 BMP）
    installerSidebar: 'build/installerSidebar.bmp',
    uninstallerSidebar: 'build/installerSidebar.bmp',
    installerLanguages: ['zh_CN'],
    language: '2052',
    deleteAppDataOnUninstall: false,
    // 程序需要管理员权限，安装器以普通权限直接启动会失败，所以装完不自动运行
    runAfterFinish: false,
    artifactName: 'haru-lotf-setup-${version}.${ext}'
  },
  asar: true,
  // 1.6.62：关闭 asar 完整性校验。开着时 exe 里记录了 app.asar 的哈希，只替换 app.asar 的小更新包
  // 会让程序启动即崩溃。本程序没有代码签名，能改 app.asar 的人同样能换掉 exe，这项校验实际防护有限。
  electronFuses: { enableEmbeddedAsarIntegrityValidation: false },
  // 1.6.62：安装包和 7z 用最高压缩（打包慢一些，下载小一些）
  compression: 'maximum',
  npmRebuild: false,
  publish: null
}
