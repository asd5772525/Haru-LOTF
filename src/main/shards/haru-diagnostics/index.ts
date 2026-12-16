import { IAkariShardInitDispose, Shard, SharedGlobalShard } from '@shared/akari-shard'
import {
  HARU_DIAGNOSTICS_NAMESPACE,
  type SelfCheckItem,
  type SelfCheckReport,
  redactSensitive
} from '@shared/shards/haru-diagnostics'
import { TENCENT_TFT_URLS } from '@shared/tft/tencent-data'
import axios from 'axios'
import { app, dialog } from 'electron'
import { open, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { AkariApiMain } from '../akari-api'
import { isUpdateRepoConfigured, latestReleasePageUrl } from '../akari-api/github-release'
import { AkariIpcMain } from '../ipc'
import { LeagueClientMain } from '../league-client'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'
import { TencentDataMain } from '../tencent-data'
import { getTftAcceptTrace } from '../tft-client/accept-trace'

const LOG_TAIL_BYTES = 512 * 1024
const PROBE_TIMEOUT = 8000

/**
 * 自检与诊断导出：真机出问题时，一键看到哪一环坏了，并导出不含账号令牌的诊断文件。
 */
@Shard(HaruDiagnosticsMain.id)
export class HaruDiagnosticsMain implements IAkariShardInitDispose {
  static id = HARU_DIAGNOSTICS_NAMESPACE

  private readonly _logger: AkariLogger
  private _last: SelfCheckReport | null = null

  constructor(
    private readonly _shared: SharedGlobalShard,
    private readonly _ipc: AkariIpcMain,
    private readonly _loggerFactory: LoggerFactoryMain,
    private readonly _leagueClient: LeagueClientMain,
    private readonly _akariApi: AkariApiMain,
    private readonly _tencentData: TencentDataMain
  ) {
    this._logger = _loggerFactory.create(HaruDiagnosticsMain.id)
  }

  async onInit() {
    this._ipc.onCall(HaruDiagnosticsMain.id, 'runSelfCheck', () => this.runSelfCheck())
    this._ipc.onCall(HaruDiagnosticsMain.id, 'exportDiagnostics', () => this.exportDiagnostics())
  }

  private async _probe(url: string) {
    const started = Date.now()
    try {
      const res = await axios.get(url, {
        timeout: PROBE_TIMEOUT,
        responseType: 'text',
        validateStatus: () => true,
        // 只需要知道能否连上
        maxContentLength: 4 * 1024 * 1024
      })
      return {
        ok: res.status >= 200 && res.status < 400,
        status: res.status,
        ms: Date.now() - started
      }
    } catch (e: any) {
      return { ok: false, status: 0, ms: Date.now() - started, error: e?.code || e?.message }
    }
  }

  async runSelfCheck(): Promise<SelfCheckReport> {
    const items: SelfCheckItem[] = []
    const lc = this._leagueClient.state

    items.push(
      lc.isConnected
        ? {
            key: 'lcu',
            name: '游戏客户端',
            status: 'ok',
            detail: `已连接（${lc.auth?.rsoPlatformId || lc.auth?.region || '未知大区'}）`
          }
        : {
            key: 'lcu',
            name: '游戏客户端',
            status: 'warn',
            detail: '未连接',
            hint: '先打开英雄联盟客户端并登录；如果已打开仍未连接，尝试以管理员身份运行本软件'
          }
    )

    const [tft, aram, opgg, release] = await Promise.all([
      this._probe(TENCENT_TFT_URLS.chess),
      this._tencentData.getAramHeroRank().catch(() => null),
      // 用很小的版本列表接口探测（原先的英雄元数据接口有 4.6 MB，超过下载上限必然报失败）
      this._probe('https://lol-api-champion.op.gg/api/global/champions/aram/versions'),
      // 探测发布页而不是 GitHub API：API 未登录每小时只有 60 次，自检不应消耗它
      isUpdateRepoConfigured() ? this._probe(latestReleasePageUrl()) : Promise.resolve(null)
    ])

    items.push({
      key: 'tencent-tft',
      name: '腾讯云顶资料库',
      status: tft.ok ? 'ok' : 'fail',
      detail: tft.ok ? `正常（${tft.ms} ms）` : `连接失败（${tft.status || (tft as any).error}）`,
      hint: tft.ok ? undefined : '云顶阵容会改用本地缓存；检查网络或代理设置'
    })

    items.push({
      key: 'tencent-aram',
      name: '掌盟海斗数据',
      status: aram && !aram.stale ? 'ok' : aram ? 'warn' : 'fail',
      detail: aram
        ? `${aram.stale ? '接口不可用，使用离线缓存' : '正常'}（统计日 ${aram.statDate}）`
        : '获取失败且没有缓存',
      hint: aram && !aram.stale ? undefined : '海斗「荐/慎」与强化符文排行会暂时缺失，稍后重试'
    })

    items.push({
      key: 'opgg',
      name: 'OP.GG 英雄数据',
      status: opgg.ok ? 'ok' : 'warn',
      detail: opgg.ok
        ? `正常（${opgg.ms} ms）`
        : `连接失败（${opgg.status || (opgg as any).error}）`,
      hint: opgg.ok ? undefined : '英雄出装/符文来自 OP.GG，国内网络可能需要在设置里配置代理'
    })

    items.push(
      release === null
        ? {
            key: 'update',
            name: '在线更新源',
            status: 'warn',
            detail: '未配置仓库（本地构建）',
            hint: '通过 GitHub Actions 构建的版本会自动配置'
          }
        : {
            key: 'update',
            name: '在线更新源',
            status: release.ok ? 'ok' : 'warn',
            detail: release.ok
              ? `正常（${release.ms} ms）`
              : `无法访问 GitHub Releases（${release.status || (release as any).error}）`,
            hint: release.ok ? undefined : '仓库需为公开，或稍后再试'
          }
    )

    const servers = this._akariApi.state.leagueServers
    items.push({
      key: 'config',
      name: '服务器配置',
      status: servers ? 'ok' : 'warn',
      detail: servers ? `已加载（更新于 ${(servers as any).updatedAt ?? '内置'}）` : '未加载'
    })

    this._last = { at: Date.now(), items }
    this._logger.info('Self check', items.map((i) => `${i.key}:${i.status}`).join(' '))
    return this._last
  }

  private async _readLogTail() {
    const file = this._loggerFactory.logFilePath
    try {
      const { size } = await stat(file)
      const start = Math.max(0, size - LOG_TAIL_BYTES)
      const fh = await open(file, 'r')
      try {
        const buf = Buffer.alloc(size - start)
        await fh.read(buf, 0, buf.length, start)
        return buf.toString('utf-8')
      } finally {
        await fh.close()
      }
    } catch (e: any) {
      return `（读取日志失败：${e?.message ?? e}）`
    }
  }

  async exportDiagnostics() {
    const report = this._last ?? (await this.runSelfCheck())
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: '导出诊断信息',
      defaultPath: path.join(app.getPath('desktop'), `Haru-LOTF-诊断-${stamp}.txt`),
      filters: [{ name: '文本', extensions: ['txt'] }]
    })
    if (canceled || !filePath) return { saved: false as const }

    const lines = [
      `Haru-LOTF 诊断信息`,
      `生成时间：${new Date().toISOString()}`,
      `版本：${this._shared.global.version}`,
      `系统：${os.type()} ${os.release()} ${os.arch()}，内存 ${(os.totalmem() / 1024 ** 3).toFixed(1)} GB`,
      `Electron ${process.versions.electron} / Chrome ${process.versions.chrome}`,
      `客户端：${this._leagueClient.state.isConnected ? '已连接' : '未连接'}`,
      '',
      '== 自检 ==',
      ...report.items.map(
        (i) => `[${i.status}] ${i.name}：${i.detail}${i.hint ? `（${i.hint}）` : ''}`
      ),
      '',
      '== 云顶自动接受记录（认出的 TFT.log 行 / 会话 / POST 结果）==',
      ...(() => {
        const t = getTftAcceptTrace()
        return t.length ? t : ['（还没有记录：没读到云顶日志，或还没开过云顶）']
      })(),
      '',
      `== 最近日志（最多 ${LOG_TAIL_BYTES / 1024} KB）==`,
      await this._readLogTail()
    ]
    await writeFile(filePath, redactSensitive(lines.join('\n')), 'utf-8')
    this._logger.info(`Diagnostics exported to ${filePath}`)
    return { saved: true as const, filePath }
  }
}
