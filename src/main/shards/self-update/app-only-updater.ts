import cp from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

/**
 * 1.6.62：小更新包（只含 resources 目录）的应用脚本。
 *
 * akari-updater.exe 的 apply 会用压缩包内容整体替换安装目录，没法只换一部分，
 * 所以小更新包由这段 PowerShell 在程序退出后执行：
 *   1. 等主进程及安装目录下的所有进程退出
 *   2. 用系统自带的 tar.exe（Windows 10 1803+）解压到安装目录下的临时目录
 *   3. 把 resources 改名为备份，再把新的 resources 改名过去（同盘改名，近似原子）
 *   4. 失败就恢复旧的 resources，并写失败标记，下次这个版本改走完整 7z 包
 *   5. 无论成败都重新启动程序
 *
 * 1.6.66：程序刚退出时杀毒软件 / 索引服务常会短暂占着 app.asar，改名直接失败。
 * 现在改名最多重试 30 次（每次间隔 1 秒），每一步都写日志，失败原因下次启动时显示给用户。
 *
 * 1.6.70：主进程 15 秒没退出就强制结束（之前退出卡住时整个更新会卡死）；安装目录下残留进程 5 秒后强制结束；
 * 程序还开着时已把更新包预解压到临时目录（.ready 里写版本号），脚本直接改名。
 *
 * 脚本只用 ASCII，避免 PowerShell 5.1 按系统代码页读取时乱码。
 */
export const APP_ONLY_UPDATE_SCRIPT = String.raw`param(
  [Parameter(Mandatory = $true)][string]$Archive,
  [Parameter(Mandatory = $true)][string]$Target,
  [Parameter(Mandatory = $true)][int]$WaitPid,
  [Parameter(Mandatory = $true)][string]$Exe,
  [Parameter(Mandatory = $true)][string]$FailFlag,
  [Parameter(Mandatory = $true)][string]$Version,
  [Parameter(Mandatory = $true)][string]$LogFile
)

$ErrorActionPreference = 'Stop'

function Write-Log([string]$Message) {
  try {
    Add-Content -LiteralPath $LogFile -Value ('[{0}] {1}' -f (Get-Date -Format o), $Message) -Encoding UTF8
  } catch {}
}

function Move-WithRetry([string]$From, [string]$To, [string]$What) {
  for ($n = 1; $n -le 30; $n++) {
    try {
      Move-Item -LiteralPath $From -Destination $To -ErrorAction Stop
      if ($n -gt 1) { Write-Log "$What moved after $n tries" }
      return
    } catch {
      if ($n -eq 30) { throw ("move $What failed (files in use?): " + $_) }
      Start-Sleep -Seconds 1
    }
  }
}

$resources = Join-Path $Target 'resources'
$staging = Join-Path $Target '.haru-update-staging'
$old = Join-Path $Target '.haru-update-old-resources'
$exePath = Join-Path $Target $Exe
$swapped = $false

try {
  Write-Log "app-only update to $Version started"

  try { Wait-Process -Id $WaitPid -Timeout 15 -ErrorAction SilentlyContinue } catch {}
  if (Get-Process -Id $WaitPid -ErrorAction SilentlyContinue) {
    Write-Log 'main process did not exit in 15s, killing it'
    try { Stop-Process -Id $WaitPid -Force -ErrorAction SilentlyContinue } catch {}
  }

  $prefix = $Target.TrimEnd('\') + '\'
  for ($i = 0; $i -lt 20; $i++) {
    $busy = Get-Process -ErrorAction SilentlyContinue | Where-Object {
      $_.Path -and $_.Path.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase)
    }
    if (-not $busy) { break }
    if ($i -eq 10) {
      Write-Log ('killing leftovers: ' + (($busy | ForEach-Object { $_.ProcessName }) -join ','))
      $busy | ForEach-Object { try { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue } catch {} }
    }
    Start-Sleep -Milliseconds 500
  }
  Write-Log 'processes exited'

  if (Test-Path -LiteralPath $old) { Remove-Item -LiteralPath $old -Recurse -Force }
  $ready = Join-Path $staging '.ready'
  $preExtracted = (Test-Path -LiteralPath $ready) -and ((Get-Content -LiteralPath $ready -Raw).Trim() -eq $Version) -and (Test-Path -LiteralPath (Join-Path $staging 'resources\app.asar'))
  if ($preExtracted) {
    Write-Log 'using pre-extracted package'
  } else {
    if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Recurse -Force }
    New-Item -ItemType Directory -Path $staging | Out-Null

    $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
    if (-not (Test-Path -LiteralPath $tar)) { throw 'tar.exe not found' }
    & $tar -xzf $Archive -C $staging
    if ($LASTEXITCODE -ne 0) { throw "tar exited with code $LASTEXITCODE" }
    Write-Log 'package extracted'
  }

  $newResources = Join-Path $staging 'resources'
  if (-not (Test-Path -LiteralPath (Join-Path $newResources 'app.asar'))) {
    throw 'app.asar not found in update package'
  }

  Move-WithRetry $resources $old 'old resources'
  $swapped = $true
  Move-WithRetry $newResources $resources 'new resources'
  $swapped = $false

  Remove-Item -LiteralPath $old -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $Archive -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $FailFlag -Force -ErrorAction SilentlyContinue
  Write-Log 'app-only update applied'
} catch {
  Write-Log ('app-only update failed: ' + $_)
  if ($swapped -and (Test-Path -LiteralPath $old) -and -not (Test-Path -LiteralPath $resources)) {
    try {
      Move-WithRetry $old $resources 'restore'
      Write-Log 'old resources restored'
    } catch {
      Write-Log ('failed to restore old resources: ' + $_)
    }
  }
  try { Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue } catch {}
  try { Set-Content -LiteralPath $FailFlag -Value $Version -Encoding ASCII } catch {}
}

try { Start-Process -FilePath $exePath } catch { Write-Log ('failed to launch: ' + $_) }
`

export interface AppOnlyUpdaterArgumentsOptions {
  scriptPath: string
  archivePath: string
  targetPath: string
  waitPid: number
  executable: string
  failFlagPath: string
  version: string
  logFilePath: string
}

export function createAppOnlyUpdaterArguments(o: AppOnlyUpdaterArgumentsOptions) {
  return [
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-WindowStyle',
    'Hidden',
    '-File',
    o.scriptPath,
    '-Archive',
    o.archivePath,
    '-Target',
    o.targetPath,
    '-WaitPid',
    String(o.waitPid),
    '-Exe',
    o.executable,
    '-FailFlag',
    o.failFlagPath,
    '-Version',
    o.version,
    '-LogFile',
    o.logFilePath
  ]
}

/** 失败标记里记录的版本号和要更新的版本一致时，不再用小更新包 */
export function isAppOnlyUpdateBlocked(flagContent: string | null, version: string) {
  return flagContent !== null && flagContent.trim() === version
}

/**
 * 1.6.66：从 app-only-update.log 里找这次更新的结果，给用户一个看得懂的原因。
 * 只看最后一次「to <version> started」之后的行。
 */
export function explainAppOnlyUpdateLog(log: string | null, version: string): string | null {
  if (!log) return '更新程序没有运行（可能被安全软件拦截）'
  const lines = log.split(/\r?\n/)
  let start = -1
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].includes(`app-only update to ${version} started`)) {
      start = i
      break
    }
  }
  if (start < 0) return '更新程序没有运行（可能被安全软件拦截）'
  const tail = lines.slice(start)
  if (tail.some((l) => l.includes('app-only update applied'))) return null
  const failed = tail.find((l) => l.includes('app-only update failed:'))
  if (!failed) return '更新中途被中断'
  if (/files in use|being used|denied|拒绝|占用/i.test(failed))
    return '文件被占用（多半是杀毒软件在扫描），没能替换'
  if (/tar/i.test(failed)) return '解压更新包失败'
  if (/app\.asar not found/.test(failed)) return '更新包内容不完整'
  return failed.replace(/^\[[^\]]*\]\s*app-only update failed:\s*/, '').slice(0, 120)
}

export const APP_ONLY_STAGING_DIR = '.haru-update-staging'

/**
 * 1.6.70：程序还开着时预解压小更新包到安装目录下的临时目录，退出后脚本只做改名。
 * 失败不报错（脚本会自己再解压一次）。
 */
export async function preExtractAppOnlyPackage(
  archivePath: string,
  appDir: string,
  logger: { info: (...a: unknown[]) => void; warn: (...a: unknown[]) => void },
  version?: string
) {
  if (process.platform !== 'win32') return false
  const staging = path.join(appDir, APP_ONLY_STAGING_DIR)
  const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
  try {
    await fs.promises.rm(staging, { recursive: true, force: true })
    await fs.promises.mkdir(staging, { recursive: true })
    await new Promise<void>((resolve, reject) => {
      cp.execFile(
        tar,
        ['-xzf', archivePath, '-C', staging],
        { windowsHide: true, timeout: 120_000 },
        (err) => (err ? reject(err) : resolve())
      )
    })
    await fs.promises.access(path.join(staging, 'resources', 'app.asar'))
    if (version) await fs.promises.writeFile(path.join(staging, '.ready'), version, 'ascii')
    logger.info('App-only package pre-extracted', staging)
    return true
  } catch (error) {
    logger.warn('Pre-extract app-only package failed, script will extract after quit', error)
    await fs.promises.rm(staging, { recursive: true, force: true }).catch(() => {})
    return false
  }
}
