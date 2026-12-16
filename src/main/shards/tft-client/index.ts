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
  parseTftLogLine,
  phaseFromEvent,
  phaseOfTftLobbyState,
  TFT_AFK_READY_BODY,
  pickReadyCheckPaths
} from '@shared/haru/tft-client'
import { shouldCancelTftAccept } from '@shared/haru/accept-guard'
import axios, { type AxiosInstance } from 'axios'
import cp from 'node:child_process'
import { open, readFile, readdir, stat } from 'node:fs/promises'
import https from 'node:https'
import path from 'node:path'
import util from 'node:util'
import WebSocket from 'ws'

import { AutoGameflowMain } from '../auto-gameflow'
import { AkariIpcMain } from '../ipc'
import { LeagueClientMain } from '../league-client'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'
import { WindowManagerMain } from '../window-manager'

const execFileAsync = util.promisify(cp.execFile)

const SCAN_INTERVAL = 10_000
const POLL_INTERVAL = 1_000
const ACCEPT_COOLDOWN = 8_000
const LOG_POLL_INTERVAL = 300
/** 日志多久没写就当客户端没开（云顶客户端在大厅时也会不停写日志） */
const LOG_IDLE_MS = 10 * 60_000
/** 会话多久算旧：超过就先刷新再用 */
const SESSION_MAX_AGE = 5 * 60_000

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
    private readonly _windowManager: WindowManagerMain,
    private readonly _leagueClient: LeagueClientMain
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
    this._logTimer = setInterval(() => void this._pollLog(), LOG_POLL_INTERVAL)
  }

  async onDispose() {
    if (this._scanTimer) clearInterval(this._scanTimer)
    if (this._pollTimer) clearInterval(this._pollTimer)
    if (this._acceptTimer) clearTimeout(this._acceptTimer)
    if (this._logTimer) clearInterval(this._logTimer)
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
      recentEventUris: [...this._seenUris].slice(-40),
      logFile: this._log.file,
      // 进程在运行就算开着（大厅挂机时日志可能很久不写）；进程名没认出来时再看日志
      clientActive:
        this._windowManager.state.tftClientRunning ||
        (this._log.active && Date.now() - this._log.lastWriteAt < LOG_IDLE_MS),
      lobbyState: this._log.lobbyState,
      sessionReady: !!this._session && Date.now() - this._session.at < SESSION_MAX_AGE,
      lcuConnected: this._lcuConnected(),
      logWriteAt: this._log.lastWriteAt || null,
      sessionAt: this._session?.at ?? null,
      processRunning: !!this._windowManager.state.tftClientRunning
    }
  }

  // -------------------------------------------------------------------------
  // 接受云顶对局要的「大区服务地址 + 会话令牌」：提前备好，确认框只有约 10 秒，别临时去取

  private _session: { edge: string; token: string; at: number } | null = null
  private _sessionBusy: Promise<void> | null = null

  private _lcuConnected() {
    try {
      return !!this._leagueClient.http
    } catch {
      return false
    }
  }

  /** 刷新会话：取不到时保留上一次的（令牌一般能用几十分钟） */
  private _refreshSession(): Promise<void> {
    if (this._sessionBusy) return this._sessionBusy
    this._sessionBusy = (async () => {
      try {
        const http = this._leagueClient.http
        const [edge, token] = await Promise.all([
          http
            .get('/lol-client-config/v3/client-config/lol.client_settings.league_edge.url')
            .then((r) => r.data),
          http.get('/lol-league-session/v1/league-session-token').then((r) => r.data)
        ])
        if (typeof edge === 'string' && /^https:\/\//.test(edge) && typeof token === 'string' && token) {
          this._session = { edge: edge.replace(/\/+$/, ''), token, at: Date.now() }
        }
      } catch (e: any) {
        this._logger.debug?.('TFT session refresh failed', e?.message)
      } finally {
        this._sessionBusy = null
      }
    })()
    return this._sessionBusy
  }

  // -------------------------------------------------------------------------
  // 云顶独立客户端日志：认出「对局已找到」(AFK_CHECK) 和大厅状态

  private _logTimer: NodeJS.Timeout | null = null
  private _logBusy = false
  private _logSearchAt = 0
  private readonly _log = {
    file: null as string | null,
    ino: null as number | bigint | null,
    offset: 0,
    carry: Buffer.alloc(0),
    lobbyState: null as string | null,
    active: false,
    lastWriteAt: 0
  }

  /** 找日志文件：%LOCALAPPDATA%/TFT/Saved/Logs/TFT.log，找不到再看名字带 TFT 的目录 */
  private async _findLogFile(): Promise<string | null> {
    const local = process.env.LOCALAPPDATA
    if (!local) return null
    const candidates = [path.join(local, 'TFT', 'Saved', 'Logs', 'TFT.log')]
    try {
      for (const d of await readdir(local)) {
        if (/tft|teamfight/i.test(d) && d !== 'TFT') {
          const logs = path.join(local, d, 'Saved', 'Logs')
          try {
            for (const f of await readdir(logs)) {
              if (/\.log$/i.test(f) && !/backup/i.test(f)) candidates.push(path.join(logs, f))
            }
          } catch {
            // 没有这个目录
          }
        }
      }
    } catch {
      // 读不了 LOCALAPPDATA
    }
    let best: { file: string; mtime: number } | null = null
    for (const f of candidates) {
      try {
        const st = await stat(f)
        if (!best || st.mtimeMs > best.mtime) best = { file: f, mtime: st.mtimeMs }
      } catch {
        // 不存在
      }
    }
    return best?.file ?? null
  }

  private async _pollLog() {
    if (this._logBusy) return
    this._logBusy = true
    try {
      const log = this._log
      if (!log.file) {
        if (Date.now() - this._logSearchAt < 15_000) return
        this._logSearchAt = Date.now()
        log.file = await this._findLogFile()
        if (!log.file) return
        this._logger.info(`TFT log file: ${log.file}`)
        log.ino = null
      }

      let st
      try {
        st = await stat(log.file, { bigint: false })
      } catch {
        log.file = null
        return
      }
      // 客户端每次启动会把旧日志改名再新建：文件 ID 变了或变小了就从头读
      const rotated = log.ino !== null && (st.ino !== log.ino || st.size < log.offset)
      const initial = log.ino === null
      if (rotated) {
        this._logger.info('TFT log rotated (client restarted)')
        log.offset = 0
        log.carry = Buffer.alloc(0)
      }
      log.ino = st.ino
      if (st.size === log.offset) return
      log.lastWriteAt = st.mtimeMs

      // 第一次打开只看最后 2 MB 用来建立当前状态，不触发接受
      if (initial) log.offset = Math.max(0, st.size - 2 * 1024 * 1024)
      const fh = await open(log.file, 'r')
      let chunk: Buffer
      try {
        const len = Math.min(st.size - log.offset, 4 * 1024 * 1024)
        chunk = Buffer.alloc(len)
        await fh.read(chunk, 0, len, log.offset)
        log.offset += len
      } finally {
        await fh.close()
      }
      const data = Buffer.concat([log.carry, chunk])
      const lastNl = data.lastIndexOf(0x0a)
      if (lastNl === -1) {
        log.carry = data
        return
      }
      log.carry = data.subarray(lastNl + 1)
      const lines = data.subarray(0, lastNl).toString('utf-8').split('\n')
      for (const line of lines) this._onLogLine(line, initial)
    } catch (e: any) {
      this._logger.debug?.('TFT log read failed', e?.message)
    } finally {
      this._logBusy = false
    }
  }

  private _onLogLine(line: string, initial: boolean) {
    const ev = parseTftLogLine(line)
    if (!ev) return
    const log = this._log
    // 等待接受的这几秒里玩家拒绝了 / 退出匹配 / 客户端关了：不再接受
    if (!initial && shouldCancelTftAccept(ev)) {
      this._cancelPendingAccept(`log: ${ev.kind === 'party' ? ev.name : ev.kind === 'lobby' ? ev.state : ev.kind}`)
    }
    if (ev.kind === 'exit') {
      log.active = false
      log.lobbyState = null
      if (!initial) this._logger.info('TFT client exited')
      if (!initial) this._onPhase('None', 'TFT.log')
      return
    }
    log.active = true
    if (ev.kind === 'lobby') {
      if (ev.state === log.lobbyState) return
      log.lobbyState = ev.state
      // 开始匹配就把会话备好
      if (ev.state === 'Matchmaking') void this._refreshSession()
      if (!initial) {
        this._logger.info(`TFT lobby state: ${ev.state}`)
        this._onPhase(phaseOfTftLobbyState(ev.state), 'TFT.log')
      } else {
        this._status.phase = phaseOfTftLobbyState(ev.state)
      }
      return
    }
    if (ev.kind === 'party' && !initial) {
      this._logger.info(`TFT party event: ${ev.name}`)
      if (ev.name === 'AFK_CHECK') this._onAfkCheck()
    }
  }

  private _cancelPendingAccept(reason: string) {
    // 也让正在重试的那次接受停下
    this._acceptGen++
    if (!this._acceptTimer) return
    clearTimeout(this._acceptTimer)
    this._acceptTimer = null
    this._logger.info(`TFT auto-accept cancelled (${reason})`)
  }

  /** 每次取消 / 新的确认框加一，正在重试的旧接受看到变化就停 */
  private _acceptGen = 0

  /** 对局已找到：按 LCU 给的大区服务地址和会话令牌接受（云顶客户端自己点「接受」也是这个请求） */
  private _onAfkCheck() {
    this._status.lastReadyCheckAt = Date.now()
    if (!this._autoGameflow.settings.autoAcceptEnabled) return
    if (this._acceptTimer) return
    // 同一个确认框日志里可能写好几行，8 秒内只接受一次
    if (Date.now() - this._lastAcceptAt < ACCEPT_COOLDOWN) return
    // 云顶确认只有约 10 秒，延迟最多 6 秒
    const delay = Math.min(6000, Math.max(0, this._autoGameflow.settings.autoAcceptDelaySeconds * 1000))
    this._logger.info(`TFT match found (AFK_CHECK), accepting in ${delay} ms`)
    const gen = ++this._acceptGen
    this._acceptTimer = setTimeout(async () => {
      this._acceptTimer = null
      // 等待期间关掉了自动接受：不接
      if (!this._autoGameflow.settings.autoAcceptEnabled) return
      this._lastAcceptAt = Date.now()
      this._status.lastAcceptAt = Date.now()
      for (let attempt = 0; attempt < 3; attempt++) {
        if (gen !== this._acceptGen) return
        try {
          const status = await this._sgpAccept(attempt > 0)
          this._status.lastAcceptResult = `ok ${status} indicateAfkReadiness`
          this._logger.info(`TFT match accepted: indicateAfkReadiness -> ${status}`)
          return
        } catch (e: any) {
          this._status.lastAcceptResult = `fail ${e?.message ?? e}`
          this._logger.warn(`TFT accept failed (attempt ${attempt + 1}): ${this._status.lastAcceptResult}`)
          await new Promise((r) => setTimeout(r, 500))
        }
      }
    }, delay)
  }

  private async _sgpAccept(fresh: boolean): Promise<number> {
    // 第一次用备好的会话（最快）；失败重试时再去英雄联盟客户端取新的
    if (fresh || !this._session || Date.now() - this._session.at > SESSION_MAX_AGE) {
      await this._refreshSession()
    }
    const sess = this._session
    if (!sess) {
      throw new Error(
        this._lcuConnected() ? '读不到大区服务地址或会话令牌' : '英雄联盟客户端未连接（接受云顶对局要用它的会话）'
      )
    }
    const { edge, token } = sess
    const res = await axios.post(
      `${edge}/team-builder-ledge/v3/indicateAfkReadiness`,
      TFT_AFK_READY_BODY,
      {
        timeout: 5000,
        proxy: false,
        validateStatus: () => true,
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
      }
    )
    if (res.status < 200 || res.status >= 300) {
      const d = res.data as any
      throw new Error(`HTTP ${res.status} ${[d?.errorCode, d?.message].filter(Boolean).join(' ')}`)
    }
    return res.status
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
      void this._checkTftProcess()
      // 云顶开着、自动接受开着：会话快过期就提前换新
      if (
        this._autoGameflow.settings.autoAcceptEnabled &&
        this._windowManager.state.tftClientRunning &&
        (!this._session || Date.now() - this._session.at > SESSION_MAX_AGE - 60_000)
      ) {
        void this._refreshSession()
      }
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

  private _lastTftProcNames = ''

  /** 云顶独立客户端进程（TFT.exe / TFT-Win64-Shipping.exe）是否在运行 */
  private async _checkTftProcess() {
    try {
      const { stdout } = await execFileAsync(
        'tasklist.exe',
        ['/FO', 'CSV', '/NH'],
        { windowsHide: true, timeout: 5000, maxBuffer: 4 * 1024 * 1024 }
      )
      // 虚幻引擎打包后可能叫 TFT.exe 或 TFT-Win64-Shipping.exe
      const names = [...stdout.matchAll(/^"(TFT[\w-]*\.exe)"/gim)].map((m) => m[1])
      // 进程名没对上时，云顶日志 2 分钟内还在写也算开着
      const running =
        names.length > 0 || (this._log.active && Date.now() - this._log.lastWriteAt < 120_000)
      if (names.length && names.join() !== this._lastTftProcNames) {
        this._lastTftProcNames = names.join()
        this._logger.info(`TFT processes: ${this._lastTftProcNames}`)
      }
      if (running !== this._windowManager.state.tftClientRunning) {
        this._logger.info(`TFT.exe running: ${running}`)
        this._windowManager.state.setTftClientRunning(running)
      }
    } catch {
      // tasklist 不可用时保持原状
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
    const gen = ++this._acceptGen
    this._acceptTimer = setTimeout(async () => {
      this._acceptTimer = null
      if (!this._autoGameflow.settings.autoAcceptEnabled || gen !== this._acceptGen) return
      // 接受前再确认一次：玩家可能已经自己接受 / 拒绝了
      try {
        const { data } = await conn.http.get(statePath)
        if (!isPendingReadyCheck(data)) {
          this._logger.info('TFT ready check no longer pending, skip accept')
          return
        }
      } catch {
        // 读不到就照常接受（老行为）
      }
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
