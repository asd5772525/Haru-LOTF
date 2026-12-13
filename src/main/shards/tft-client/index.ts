import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import {
  type LocalApiCredential,
  TFT_CLIENT_NAMESPACE,
  type TftClientStatus,
  acceptPathFor,
  collectApiPaths,
  dedupeCredentials,
  interestingPaths,
  isInGamePhase,
  isPendingReadyCheck,
  parseCommandLineCredentials,
  parseLockfile,
  phaseFromEvent,
  pickReadyCheckPaths
} from '@shared/haru/tft-client'
import axios, { type AxiosInstance } from 'axios'
import cp from 'node:child_process'
import { readFile } from 'node:fs/promises'
import https from 'node:https'
import path from 'node:path'
import util from 'node:util'
import WebSocket from 'ws'

import { AutoGameflowMain } from '../auto-gameflow'
import { AkariIpcMain } from '../ipc'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'
import { WindowManagerMain } from '../window-manager'

const execFileAsync = util.promisify(cp.execFile)

const SCAN_INTERVAL = 10_000
const POLL_INTERVAL = 1_000
const ACCEPT_COOLDOWN = 8_000

interface ApiConn {
  cred: LocalApiCredential
  http: AxiosInstance
  ws: WebSocket | null
  paths: string[]
  readyState: string[]
  alive: boolean
}

/**
 * 云顶独立客户端（18.6 起云顶不在英雄联盟客户端里了）：
 * 找到云顶客户端 / Riot Client 的本机接口，订阅事件，认出确认框就接受；认出开局就打开小窗。
 * 接口没有公开文档，路径都是从 /help 和事件里动态认出来的，认到了什么都会写进日志（诊断导出能看到）。
 */
@Shard(TftClientMain.id)
export class TftClientMain implements IAkariShardInitDispose {
  static id = TFT_CLIENT_NAMESPACE

  private readonly _logger: AkariLogger
  private readonly _conns = new Map<string, ApiConn>()
  private _scanTimer: NodeJS.Timeout | null = null
  private _pollTimer: NodeJS.Timeout | null = null
  private _scanning = false
  private _polling = false
  private _lastAcceptAt = 0
  private _acceptTimer: NodeJS.Timeout | null = null
  private readonly _seenUris = new Set<string>()
  private readonly _status: TftClientStatus = {
    apis: [],
    readyCheckPaths: [],
    recentEventUris: [],
    phase: null,
    lastReadyCheckAt: null,
    lastAcceptAt: null,
    lastAcceptResult: null
  }

  constructor(
    private readonly _ipc: AkariIpcMain,
    loggerFactory: LoggerFactoryMain,
    private readonly _autoGameflow: AutoGameflowMain,
    private readonly _windowManager: WindowManagerMain
  ) {
    this._logger = loggerFactory.create(TftClientMain.id)
  }

  async onInit() {
    this._ipc.onCall(TftClientMain.id, 'getStatus', () => this.getStatus())
    this._ipc.onCall(TftClientMain.id, 'rescan', () => this._scan())

    if (process.platform !== 'win32') return
    void this._scan()
    this._scanTimer = setInterval(() => void this._scan(), SCAN_INTERVAL)
    this._pollTimer = setInterval(() => void this._poll(), POLL_INTERVAL)
  }

  async onDispose() {
    if (this._scanTimer) clearInterval(this._scanTimer)
    if (this._pollTimer) clearInterval(this._pollTimer)
    if (this._acceptTimer) clearTimeout(this._acceptTimer)
    for (const c of this._conns.values()) c.ws?.close()
    this._conns.clear()
  }

  getStatus(): TftClientStatus {
    return {
      ...this._status,
      apis: [...this._conns.values()].map((c) => ({
        source: c.cred.source,
        port: c.cred.port,
        connected: c.alive,
        paths: c.paths.length
      })),
      readyCheckPaths: [...new Set([...this._conns.values()].flatMap((c) => c.readyState))],
      recentEventUris: [...this._seenUris].slice(-40)
    }
  }

  // -------------------------------------------------------------------------
  // 找接口

  private async _findCredentials(): Promise<LocalApiCredential[]> {
    const out: LocalApiCredential[] = []

    // 1) Riot Client 的 lockfile（云顶客户端用的就是 Riot Client 的本机接口）
    const local = process.env.LOCALAPPDATA
    if (local) {
      for (const p of [
        path.join(local, 'Riot Games', 'Riot Client', 'Config', 'lockfile'),
        path.join(local, 'Riot Games', 'Riot Client', 'lockfile')
      ]) {
        try {
          const c = parseLockfile(await readFile(p, 'utf-8'), 'RiotClient')
          if (c) out.push(c)
        } catch {
          // 没有这个文件
        }
      }
    }

    // 2) 所有带本机接口令牌的进程（云顶客户端进程名未知，按命令行参数找）
    try {
      const ps =
        "Get-CimInstance Win32_Process -Filter \"CommandLine like '%auth-token%'\" | Select-Object Name,ProcessId,CommandLine | ConvertTo-Json -Compress"
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', ps],
        { windowsHide: true, timeout: 8000, maxBuffer: 4 * 1024 * 1024 }
      )
      const raw = stdout.trim() ? JSON.parse(stdout) : []
      for (const p of Array.isArray(raw) ? raw : [raw]) {
        if (!p?.CommandLine) continue
        for (const c of parseCommandLineCredentials(String(p.Name), String(p.CommandLine), p.ProcessId)) {
          // 英雄联盟客户端自己的接口由原有逻辑处理，这里只要它带出来的 Riot Client 接口
          if (/LeagueClientUx/i.test(c.source) && !/RiotClient/.test(c.source)) continue
          out.push(c)
        }
      }
    } catch (e: any) {
      this._logger.debug?.('Process scan failed', e?.message)
    }

    return dedupeCredentials(out)
  }

  private async _scan() {
    if (this._scanning) return
    this._scanning = true
    try {
      const creds = await this._findCredentials()
      const keys = new Set(creds.map((c) => `${c.port}:${c.token}`))

      // 关掉已经不存在的
      for (const [k, c] of this._conns) {
        if (!keys.has(k) || !c.alive) {
          c.ws?.close()
          this._conns.delete(k)
        }
      }
      for (const cred of creds) {
        const k = `${cred.port}:${cred.token}`
        if (!this._conns.has(k)) await this._connect(cred)
      }
    } finally {
      this._scanning = false
    }
  }

  private async _connect(cred: LocalApiCredential) {
    const auth = Buffer.from(`riot:${cred.token}`).toString('base64')
    const http = axios.create({
      baseURL: `https://127.0.0.1:${cred.port}`,
      timeout: 4000,
      httpsAgent: new https.Agent({ rejectUnauthorized: false, keepAlive: true, maxSockets: 8 }),
      headers: { Authorization: `Basic ${auth}` }
    })
    const conn: ApiConn = { cred, http, ws: null, paths: [], readyState: [], alive: true }

    // 接口清单
    for (const p of ['/help?format=Full', '/help']) {
      try {
        const { data } = await http.get(p)
        conn.paths = collectApiPaths(data)
        if (conn.paths.length) break
      } catch {
        // 有的接口不开放 /help
      }
    }
    if (!conn.paths.length) {
      // 连 /help 都打不开，再试一个通用接口确认能连
      try {
        await http.get('/riotclient/region-locale')
      } catch (e: any) {
        if (!e?.response) {
          this._logger.info(`Local API ${cred.source}:${cred.port} not reachable`)
          return
        }
      }
    }
    conn.readyState = pickReadyCheckPaths(conn.paths).state
    this._conns.set(`${cred.port}:${cred.token}`, conn)

    const interesting = interestingPaths(conn.paths)
    this._logger.info(
      `Local API ${cred.source}:${cred.port} connected, ${conn.paths.length} paths; ready-check: ${
        conn.readyState.join(', ') || '无'
      }; interesting: ${interesting.slice(0, 60).join(', ') || '无'}`
    )

    // 事件
    try {
      const ws = new WebSocket(`wss://127.0.0.1:${cred.port}`, {
        headers: { Authorization: `Basic ${auth}` },
        rejectUnauthorized: false
      })
      conn.ws = ws
      ws.on('open', () => ws.send(JSON.stringify([5, 'OnJsonApiEvent'])))
      ws.on('message', (buf) => this._onMessage(conn, buf.toString()))
      ws.on('close', () => {
        conn.alive = false
        conn.ws = null
      })
      ws.on('error', (e) => this._logger.debug?.(`WS ${cred.source} error`, e?.message))
    } catch (e: any) {
      this._logger.warn(`WS connect failed ${cred.source}`, e?.message)
    }
  }

  // -------------------------------------------------------------------------
  // 事件 / 轮询

  private _onMessage(conn: ApiConn, text: string) {
    if (!text) return
    let msg: any
    try {
      msg = JSON.parse(text)
    } catch {
      return
    }
    if (!Array.isArray(msg) || msg[0] !== 8 || !msg[2]) return
    const { uri, data, eventType } = msg[2] as { uri?: string; data?: unknown; eventType?: string }
    if (!uri) return

    if (/match|ready|queue|gameflow|phase|lobby/i.test(uri) && !this._seenUris.has(uri)) {
      this._seenUris.add(uri)
      if (this._seenUris.size > 200) this._seenUris.delete(this._seenUris.values().next().value!)
      this._logger.info(
        `TFT/Riot event ${conn.cred.source} ${eventType ?? ''} ${uri}: ${JSON.stringify(data)?.slice(0, 300)}`
      )
    }

    if (/ready[-_]?check/i.test(uri)) {
      if (!conn.readyState.includes(uri) && !/\/(accept|decline)$/i.test(uri)) {
        conn.readyState.push(uri)
      }
      if (isPendingReadyCheck(data)) this._onPendingReadyCheck(conn, uri)
    }

    const phase = phaseFromEvent(uri, data)
    if (phase && phase !== this._status.phase) this._onPhase(phase, conn.cred.source)
  }

  private async _poll() {
    if (this._polling || !this._autoGameflow.settings.autoAcceptEnabled) return
    this._polling = true
    try {
      for (const conn of this._conns.values()) {
        if (!conn.alive) continue
        for (const p of conn.readyState) {
          try {
            const { data } = await conn.http.get(p)
            if (isPendingReadyCheck(data)) this._onPendingReadyCheck(conn, p)
          } catch {
            // 不在匹配里时通常是 404
          }
        }
      }
    } finally {
      this._polling = false
    }
  }

  private _onPendingReadyCheck(conn: ApiConn, statePath: string) {
    this._status.lastReadyCheckAt = Date.now()
    if (!this._autoGameflow.settings.autoAcceptEnabled) return
    if (this._acceptTimer || Date.now() - this._lastAcceptAt < ACCEPT_COOLDOWN) return

    const delay = Math.max(0, this._autoGameflow.settings.autoAcceptDelaySeconds * 1000)
    this._logger.info(`TFT ready check found (${statePath}), accepting in ${delay} ms`)
    this._acceptTimer = setTimeout(async () => {
      this._acceptTimer = null
      this._lastAcceptAt = Date.now()
      this._status.lastAcceptAt = Date.now()
      const target = acceptPathFor(statePath, conn.paths)
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await conn.http.post(target)
          this._status.lastAcceptResult = `ok ${res.status} ${target}`
          this._logger.info(`TFT ready check accepted: POST ${target} -> ${res.status}`)
          return
        } catch (e: any) {
          this._status.lastAcceptResult = `fail ${e?.response?.status ?? e?.code ?? e?.message} ${target}`
          this._logger.warn(`TFT accept failed (attempt ${attempt + 1}): ${this._status.lastAcceptResult}`)
          await new Promise((r) => setTimeout(r, 400))
        }
      }
    }, delay)
  }

  private _onPhase(phase: string, source: string) {
    const prev = this._status.phase
    this._status.phase = phase
    this._logger.info(`TFT phase ${prev} -> ${phase} (${source})`)
    const overlay = this._windowManager.tftOverlayWindow
    if (!overlay.settings.autoShowInTft) return
    if (isInGamePhase(phase)) overlay.open()
    else if (isInGamePhase(prev)) overlay.hide()
  }
}
