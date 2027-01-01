import { execFileHelper, stopAllHelpers } from '@main/utils/helper-proc'
import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import { TftAcceptController, normalizeSession } from '@shared/haru/tft-accept'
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
  pickReadyCheckPaths
} from '@shared/haru/tft-client'
import {
  type TftCreateLobbyResult,
  gameModeBody,
  maxPartySizeOf,
  pickTftParty,
  sgpErrorText,
  tftPartyPaths
} from '@shared/haru/tft-party'
import { TFT_PROCESS_NAMES, runningProcessNames, tasklistCsv } from '@main/utils/procs'
import axios, { type AxiosInstance } from 'axios'
import { readFile, readdir, stat } from 'node:fs/promises'
import https from 'node:https'
import path from 'node:path'
import WebSocket from 'ws'

import { AutoGameflowMain } from '../auto-gameflow'
import { AkariIpcMain } from '../ipc'
import { LeagueClientMain } from '../league-client'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'
import { WindowManagerMain } from '../window-manager'
import { getTftAcceptTrace, pushTftAcceptTrace } from './accept-trace'
import { TftLogTailer } from './log-tailer'

// 1.6.59：辅助命令走 execFileHelper（工作目录 = 临时目录，退出时统一结束），避免占用安装目录导致更新失败
const execFileAsync = execFileHelper

const SCAN_INTERVAL = 10_000
const PROC_CHECK_IDLE_MS = 2_500
const PROC_CHECK_RUNNING_MS = 10_000
const POLL_INTERVAL = 1_000
/** 1.6.97：事件 WS 在线时确认框轮询只做兜底，放慢到 4 秒 */
const POLL_INTERVAL_WS_ALIVE = 4_000
/** 1.6.97：云顶日志在写、native 没认出进程名时，最多每分钟用 tasklist 认一次新名字 */
const PROC_NAME_LEARN_MS = 60_000
/** 1.6.97：状态有变化时推给渲染进程；日志写入时间按 5 秒取整，免得云顶在写日志时每秒都推 */
const STATUS_PUSH_CHECK_MS = 1_000
const ACCEPT_COOLDOWN = 8_000
const LOG_POLL_INTERVAL = 300
/** 日志多久没写就当客户端没开（云顶客户端在大厅时也会不停写日志） */
const LOG_IDLE_MS = 10 * 60_000

interface ApiConn {
  cred: LocalApiCredential
  http: AxiosInstance
  agent: https.Agent
  /** 1.6.97：从进程命令行（CIM 扫描）找到的，不是 lockfile */
  fromCim: boolean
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
  private _lastPollAt = 0
  private _statusPushTimer: NodeJS.Timeout | null = null
  private _lastPushed = ''
  /** 1.6.97：/help 接口清单按 port:token 缓存，重连不重拉 */
  private readonly _helpCache = new Map<string, string[]>()
  /** Riot Client 本机接口那条（旧）路径自己的计时器，和云顶日志路径互不影响 */
  private _apiLastAcceptAt = 0
  private _apiAcceptTimer: NodeJS.Timeout | null = null
  private _apiAcceptGen = 0
  private readonly _seenUris = new Set<string>()
  private readonly _status: TftClientStatus = {
    apis: [],
    readyCheckPaths: [],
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
    this._accept = new TftAcceptController({
      isEnabled: () => !!this._autoGameflow.settings.autoAcceptEnabled,
      fetchSession: () => this._fetchSession(),
      post: async (url, body, headers) => {
        const res = await axios.post(url, body, {
          timeout: 3000,
          proxy: false,
          validateStatus: () => true,
          headers
        })
        return { status: res.status, data: res.data }
      },
      log: (msg) => this._trace(msg),
      onResult: (r) => {
        if (r.ok)
          this._ipc.sendEvent(TftClientMain.id, 'tft-accepted', { via: 'api', at: Date.now() })
      }
    })
    // 1.6.60：移除「画面点击兜底（云顶）」（读取画面 + 模拟点击），只保留本机接口接受
  }

  /** 云顶独立客户端接受对局（日志 AFK_CHECK → SGP indicateAfkReadiness） */
  private readonly _accept: TftAcceptController

  private _trace(msg: string) {
    this._logger.info(msg)
    pushTftAcceptTrace(msg)
  }

  async onInit() {
    this._ipc.onCall(TftClientMain.id, 'getStatus', () => this.getStatus())
    // 1.6.97：诊断用的大字段单独取（只在诊断 / 状态弹窗打开时要）
    this._ipc.onCall(TftClientMain.id, 'getDiagnostics', () => this.getDiagnostics())
    // 1.6.97：指挥台核心「接受对局」（云顶确认框时，用户自己点）
    this._ipc.onCall(TftClientMain.id, 'acceptNow', () => this._accept.acceptNow())
    this._ipc.onCall(TftClientMain.id, 'createLobby', (_, queueId: number) =>
      this.createLobby(queueId)
    )
    this._ipc.onCall(TftClientMain.id, 'rescan', async () => {
      await this._checkTftProcess()
      return this._scan()
    })

    if (process.platform !== 'win32') return
    void this._scan()
    this._scanTimer = setInterval(() => void this._scan(), SCAN_INTERVAL)
    this._pollTimer = setInterval(() => void this._poll(), POLL_INTERVAL)
    this._logTimer = setInterval(() => void this._pollLog(), LOG_POLL_INTERVAL)
    void this._checkTftProcess()
    this._scheduleProcCheck()
    this._statusPushTimer = setInterval(() => this._pushStatusIfChanged(), STATUS_PUSH_CHECK_MS)
  }

  /** 1.6.97：主进程比较状态，有变化才推 'status' 事件（渲染进程不再 1.5 秒轮询） */
  private _pushStatusIfChanged() {
    const st = this.getStatus()
    const key = JSON.stringify(st)
    if (key === this._lastPushed) return
    this._lastPushed = key
    this._ipc.sendEvent(TftClientMain.id, 'status', st)
  }

  // 1.6.55：云顶进程单独快查——没开时每 2.5 秒一次（原来跟 10 秒的完整扫描走，首页「扫描中」要等十几秒），
  // 开着时每 10 秒确认一次；刚发现开了立刻做一次完整扫描接上本地 API
  private _procTimer: NodeJS.Timeout | null = null
  private _scheduleProcCheck() {
    const running = !!this._windowManager.state.tftClientRunning
    this._procTimer = setTimeout(
      async () => {
        const was = !!this._windowManager.state.tftClientRunning
        await this._checkTftProcess()
        if (!was && this._windowManager.state.tftClientRunning) void this._scan()
        this._scheduleProcCheck()
      },
      running ? PROC_CHECK_RUNNING_MS : PROC_CHECK_IDLE_MS
    )
  }

  async onDispose() {
    stopAllHelpers()
    if (this._scanTimer) clearInterval(this._scanTimer)
    if (this._procTimer) clearTimeout(this._procTimer)
    if (this._pollTimer) clearInterval(this._pollTimer)
    if (this._apiAcceptTimer) clearTimeout(this._apiAcceptTimer)
    this._accept.cancel('app exit')
    if (this._logTimer) clearInterval(this._logTimer)
    if (this._statusPushTimer) clearInterval(this._statusPushTimer)
    for (const [k, c] of [...this._conns]) this._dropConn(k, c)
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
      logFile: this._tail.file,
      // 进程在运行就算开着（大厅挂机时日志可能很久不写）；进程名没认出来时再看日志
      clientActive:
        this._windowManager.state.tftClientRunning ||
        (this._log.active && Date.now() - this._log.lastWriteAt < LOG_IDLE_MS),
      lobbyState: this._log.lobbyState,
      // 接受时会现取会话；LCU 连着或有备用会话就算备好
      sessionReady: this._lcuConnected() || this._accept.fallbackSessionFresh,
      lcuConnected: this._lcuConnected(),
      // 1.6.97：按 5 秒取整，状态推送不会因为日志一直在写而每秒都推
      logWriteAt: this._log.lastWriteAt ? Math.floor(this._log.lastWriteAt / 5000) * 5000 : null,
      sessionAt: this._accept.fallbackSessionAt,
      processRunning: !!this._windowManager.state.tftClientRunning,
      lastReadyCheckAt: this._accept.lastReadyCheckAt ?? this._status.lastReadyCheckAt,
      lastAcceptAt: this._accept.lastAcceptAt ?? this._status.lastAcceptAt,
      lastAcceptResult: this._accept.lastAcceptResult ?? this._status.lastAcceptResult
    }
  }

  /** 1.6.97：诊断用（接受记录 60 行 + 最近事件路径 40 条），从 getStatus 拆出来 */
  getDiagnostics() {
    return {
      acceptTrace: getTftAcceptTrace().slice(-60),
      recentEventUris: [...this._seenUris].slice(-40)
    }
  }

  // -------------------------------------------------------------------------
  // 接受云顶对局要的「大区服务地址 + 会话令牌」：提前备好，确认框只有约 10 秒，别临时去取

  private _lcuConnected() {
    try {
      return !!this._leagueClient.http
    } catch {
      return false
    }
  }

  /**
   * 1.6.92：云顶独立客户端建房（选模式）：大区服务的小队接口，不走 /lol-lobby。
   * 只记接口名和状态码，不记令牌、puuid、小队编号。
   */
  async createLobby(queueId: number): Promise<TftCreateLobbyResult> {
    if (!Number.isInteger(queueId) || queueId <= 0) return { ok: false, reason: '队列编号不对' }
    let http
    try {
      http = this._leagueClient.http
    } catch {
      return { ok: false, reason: '英雄联盟客户端没开（云顶建房要用它的登录会话）' }
    }
    try {
      const [sess, me, queue] = await Promise.all([
        this._fetchSession(),
        http.get('/lol-summoner/v1/current-summoner', { timeout: 2500 }).then((r) => r.data),
        http
          .get(`/lol-game-queues/v1/queues/${queueId}`, { timeout: 2500 })
          .then((r) => r.data)
          .catch(() => null)
      ])
      const puuid = (me as { puuid?: string } | null)?.puuid
      if (!puuid) return { ok: false, reason: '读不到当前账号' }
      const sgp = (method: 'GET' | 'PUT', p: string, data?: unknown) =>
        axios.request({
          method,
          url: sess.edge + p,
          data,
          timeout: 6000,
          proxy: false,
          validateStatus: () => true,
          headers: { Authorization: `Bearer ${sess.token}`, Accept: 'application/json' }
        })
      const players = await sgp('GET', tftPartyPaths.players(puuid))
      if (players.status < 200 || players.status >= 300) {
        this._logger.warn(`云顶建房：players ${players.status}`)
        return {
          ok: false,
          reason: `读不到云顶小队（${sgpErrorText(players.status, players.data)}）`
        }
      }
      const party = pickTftParty(players.data)
      if (!party) return { ok: false, reason: '没找到云顶小队，确认云顶客户端已经登录' }
      const res = await sgp(
        'PUT',
        tftPartyPaths.gameMode(party.partyId),
        gameModeBody(queueId, maxPartySizeOf(queue))
      )
      this._logger.info(`云顶建房：gamemode ${queueId} → ${res.status}`)
      if (res.status < 200 || res.status >= 300) {
        return { ok: false, reason: sgpErrorText(res.status, res.data) }
      }
      return { ok: true }
    } catch (e) {
      const msg = axios.isAxiosError(e) ? (e.code ?? e.message) : (e as Error)?.message || String(e)
      this._logger.warn(`云顶建房失败：${msg}`)
      return { ok: false, reason: String(msg).slice(0, 160) }
    }
  }

  /** 现从英雄联盟客户端取「大区服务地址 + 会话令牌」（令牌是 10 分钟有效的 JWT，LCU 自己续期，每次现取） */
  private async _fetchSession() {
    let http
    try {
      http = this._leagueClient.http
    } catch {
      throw new Error('英雄联盟客户端未连接（接受云顶对局要用它的会话）')
    }
    const [edge, token] = await Promise.all([
      http
        .get('/lol-client-config/v3/client-config/lol.client_settings.league_edge.url', {
          timeout: 2500
        })
        .then((r) => r.data),
      http.get('/lol-league-session/v1/league-session-token', { timeout: 2500 }).then((r) => r.data)
    ])
    const sess = normalizeSession(edge, token)
    if (!sess) {
      throw new Error(
        `读不到大区服务地址或会话令牌（edge=${typeof edge === 'string' ? edge : typeof edge}, 令牌=${
          typeof token === 'string' && token ? 'ok' : typeof token
        }）`
      )
    }
    return sess
  }

  // -------------------------------------------------------------------------
  // 云顶独立客户端日志：认出「对局已找到」(AFK_CHECK) 和大厅状态

  private _logTimer: NodeJS.Timeout | null = null
  private readonly _tail = new TftLogTailer({
    findFile: () => this._findLogFile(),
    onLine: (line, initial) => this._onLogLine(line, initial),
    trace: (msg) => this._trace(msg)
  })
  /** 从日志里认出的状态 */
  private readonly _log = {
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
    await this._tail.poll()
    this._log.lastWriteAt = this._tail.lastWriteAt
  }

  private _onLogLine(line: string, initial: boolean) {
    const ev = parseTftLogLine(line)
    if (!ev) return
    const log = this._log
    if (!initial) {
      // 认出的每一行都记下来（诊断导出能看到），方便对照真机日志
      this._trace(
        `TFT.log line [${ev.kind}${ev.kind === 'party' ? ` ${ev.name}` : ev.kind === 'lobby' ? ` ${ev.state}` : ''}] (lobby=${log.lobbyState ?? '-'}): ${line.trim().slice(0, 240)}`
      )
      // 接受逻辑：AFK_CHECK 一定接受（不看大厅状态）；只有客户端退出 / 已在连游戏服务器才取消
      this._accept.onEvent(ev)
    }
    if (ev.kind === 'exit') {
      log.active = false
      log.lobbyState = null
      if (!initial) this._onPhase('None', 'TFT.log')
      return
    }
    log.active = true
    if (ev.kind === 'lobby') {
      if (ev.state === log.lobbyState) return
      log.lobbyState = ev.state
      if (!initial) {
        this._onPhase(phaseOfTftLobbyState(ev.state), 'TFT.log')
      } else {
        this._status.phase = phaseOfTftLobbyState(ev.state)
      }
    }
  }

  // -------------------------------------------------------------------------
  // 找接口

  /** 1) Riot Client 的 lockfile（读一个小文件，很便宜） */
  private async _lockfileCredentials(): Promise<LocalApiCredential[]> {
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
    return dedupeCredentials(out)
  }

  /**
   * 2) 所有带本机接口令牌的进程（按命令行参数找，要起 PowerShell + WMI，单次几百毫秒 CPU）。
   * 1.6.97：只在云顶进程在跑、又没能从 lockfile 接上时才跑。
   */
  private async _cimCredentials(): Promise<LocalApiCredential[]> {
    const out: LocalApiCredential[] = []
    try {
      const ps =
        'Get-CimInstance Win32_Process -Filter "CommandLine like \'%auth-token%\'" | Select-Object Name,ProcessId,CommandLine | ConvertTo-Json -Compress'
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', ps],
        { windowsHide: true, timeout: 8000, maxBuffer: 4 * 1024 * 1024 }
      )
      const raw = stdout.trim() ? JSON.parse(stdout) : []
      for (const p of Array.isArray(raw) ? raw : [raw]) {
        if (!p?.CommandLine) continue
        for (const c of parseCommandLineCredentials(
          String(p.Name),
          String(p.CommandLine),
          p.ProcessId
        )) {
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
      // 进程检查由 _scheduleProcCheck 单独跑（1.6.55）
      // 云顶开着、自动接受开着：备一份会话（只在开火时现取失败才用）
      if (
        this._autoGameflow.settings.autoAcceptEnabled &&
        this._windowManager.state.tftClientRunning &&
        Date.now() - (this._accept.fallbackSessionAt ?? 0) > 60_000
      ) {
        void this._accept.prefetch()
      }
      const tftRunning = !!this._windowManager.state.tftClientRunning
      const lock = await this._lockfileCredentials()
      const lockKeys = new Set(lock.map((c) => `${c.port}:${c.token}`))

      // 关掉已经不存在 / 断开的：lockfile 那条以 lockfile 为准；命令行扫出来的在云顶关掉后一起丢掉
      for (const [k, c] of [...this._conns]) {
        const gone = c.fromCim ? !tftRunning : !lockKeys.has(k)
        if (gone || !c.alive) this._dropConn(k, c)
      }
      for (const cred of lock) {
        const k = `${cred.port}:${cred.token}`
        if (!this._conns.has(k)) await this._connect(cred, false)
      }

      // 云顶开着、却没有任何一条活着的接口：才去扫进程命令行
      const anyAlive = [...this._conns.values()].some((c) => c.alive)
      if (tftRunning && !anyAlive) {
        const cim = await this._cimCredentials()
        for (const cred of cim) {
          const k = `${cred.port}:${cred.token}`
          if (!this._conns.has(k)) await this._connect(cred, true)
        }
      }
    } finally {
      this._scanning = false
    }
  }

  /** 1.6.97：删连接时顺手关 WS、销毁 keep-alive 连接池（原来 Riot Client 换端口后 socket 一直挂着） */
  private _dropConn(key: string, c: ApiConn) {
    try {
      c.ws?.close()
    } catch {
      // 已关
    }
    c.agent.destroy()
    this._conns.delete(key)
  }

  private _lastTftProcNames = ''
  /** native 认不出、靠 tasklist 认出来的额外进程名（国服可能另有名字） */
  private readonly _extraTftNames = new Set<string>()
  private _lastNameLearnAt = 0

  /** 云顶独立客户端进程（TFT.exe / TFT-Win64-Shipping.exe）是否在运行 */
  private async _checkTftProcess() {
    try {
      // 1.6.97：native 查进程快照，不再每 2.5 秒起一次 tasklist
      let names = await runningProcessNames([...TFT_PROCESS_NAMES, ...this._extraTftNames])
      const logFresh = this._log.active && Date.now() - this._log.lastWriteAt < 120_000
      const learn =
        names !== null &&
        !names.length &&
        logFresh &&
        Date.now() - this._lastNameLearnAt > PROC_NAME_LEARN_MS
      if (names === null || learn) {
        // native 不可用，或日志在写但进程名没认出来：用 tasklist 看一眼（后者最多每分钟一次）
        this._lastNameLearnAt = Date.now()
        const csv = await tasklistCsv()
        // 虚幻引擎打包后可能叫 TFT.exe 或 TFT-Win64-Shipping.exe
        names = [...csv.matchAll(/^"(TFT[\w-]*\.exe)"/gim)].map((m) => m[1])
        for (const n of names) if (!TFT_PROCESS_NAMES.includes(n)) this._extraTftNames.add(n)
      }
      // 进程名没对上时，云顶日志 2 分钟内还在写也算开着
      const running = names.length > 0 || logFresh
      if (names.length && names.join() !== this._lastTftProcNames) {
        this._lastTftProcNames = names.join()
        this._logger.info(`TFT processes: ${this._lastTftProcNames}`)
      }
      if (running !== this._windowManager.state.tftClientRunning) {
        this._logger.info(`TFT.exe running: ${running}`)
        this._windowManager.state.setTftClientRunning(running)
      }
    } catch {
      // 查不了进程时保持原状
    }
  }

  private async _connect(cred: LocalApiCredential, fromCim: boolean) {
    const auth = Buffer.from(`riot:${cred.token}`).toString('base64')
    const agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true, maxSockets: 8 })
    const http = axios.create({
      baseURL: `https://127.0.0.1:${cred.port}`,
      timeout: 4000,
      httpsAgent: agent,
      headers: { Authorization: `Basic ${auth}` }
    })
    const conn: ApiConn = {
      cred,
      http,
      agent,
      fromCim,
      ws: null,
      paths: [],
      readyState: [],
      alive: true
    }
    const key = `${cred.port}:${cred.token}`

    // 接口清单（1.6.97：同一 port:token 只拉一次，WS 断了重连不再重拉大 JSON）
    const cached = this._helpCache.get(key)
    if (cached) conn.paths = cached
    else {
      for (const p of ['/help?format=Full', '/help']) {
        try {
          const { data } = await http.get(p)
          conn.paths = collectApiPaths(data)
          if (conn.paths.length) break
        } catch {
          // 有的接口不开放 /help
        }
      }
      if (conn.paths.length) {
        this._helpCache.set(key, conn.paths)
        if (this._helpCache.size > 8) this._helpCache.delete(this._helpCache.keys().next().value!)
      }
    }
    if (!conn.paths.length) {
      // 连 /help 都打不开，再试一个通用接口确认能连
      try {
        await http.get('/riotclient/region-locale')
      } catch (e: any) {
        if (!e?.response) {
          this._logger.info(`Local API ${cred.source}:${cred.port} not reachable`)
          agent.destroy()
          return
        }
      }
    }
    conn.readyState = pickReadyCheckPaths(conn.paths).state
    this._conns.set(key, conn)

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
    // 1.6.97：云顶没开不轮询；WS 在线时只做 4 秒一次的兜底
    if (this._polling || !this._autoGameflow.settings.autoAcceptEnabled) return
    if (!this._windowManager.state.tftClientRunning) return
    const wsAlive = [...this._conns.values()].some((c) => c.alive && c.ws?.readyState === WebSocket.OPEN)
    if (wsAlive && Date.now() - this._lastPollAt < POLL_INTERVAL_WS_ALIVE) return
    this._lastPollAt = Date.now()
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
    if (this._apiAcceptTimer || Date.now() - this._apiLastAcceptAt < ACCEPT_COOLDOWN) return

    const delay = Math.max(0, this._autoGameflow.settings.autoAcceptDelaySeconds * 1000)
    this._logger.info(`TFT ready check found (${statePath}), accepting in ${delay} ms`)
    const gen = ++this._apiAcceptGen
    this._apiAcceptTimer = setTimeout(async () => {
      this._apiAcceptTimer = null
      if (!this._autoGameflow.settings.autoAcceptEnabled || gen !== this._apiAcceptGen) return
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
      this._apiLastAcceptAt = Date.now()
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
          this._logger.warn(
            `TFT accept failed (attempt ${attempt + 1}): ${this._status.lastAcceptResult}`
          )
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
