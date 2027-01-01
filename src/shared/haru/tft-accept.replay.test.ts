import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  TFT_ACCEPT_PATH,
  TftAcceptController,
  type TftHttpResult,
  normalizeSession
} from './tft-accept'
import { TFT_AFK_READY_BODY, parseTftLogLine } from './tft-client'

const EDGE = 'https://hn1-k8s-sgp.lol.qq.com:21019'
const fixture = readFileSync(path.join(__dirname, '__fixtures__', 'tft-log-one-match.txt'), 'utf-8')
  .split(/\r?\n/)
  .filter(Boolean)

interface Harness {
  ctl: TftAcceptController
  posts: { url: string; body: unknown; headers: Record<string, string> }[]
  logs: string[]
  feed: (lines: string[]) => void
  setEnabled: (v: boolean) => void
}

function make(
  opts: {
    delay?: number
    responses?: (TftHttpResult | Error)[]
    session?: () => Promise<{ edge: string; token: string }>
  } = {}
): Harness {
  const posts: Harness['posts'] = []
  const logs: string[] = []
  let enabled = true
  const responses = [...(opts.responses ?? [])]
  let tokenN = 0
  const ctl = new TftAcceptController({
    isEnabled: () => enabled,
    delaySeconds: () => opts.delay ?? 1,
    fetchSession: opts.session ?? (async () => ({ edge: EDGE, token: `tok${++tokenN}` })),
    post: async (url, body, headers) => {
      posts.push({ url, body, headers })
      const r = responses.shift() ?? { status: 204, data: '' }
      if (r instanceof Error) throw r
      return r
    },
    log: (m) => logs.push(m)
  })
  return {
    ctl,
    posts,
    logs,
    setEnabled: (v) => (enabled = v),
    feed: (lines) => {
      for (const l of lines) {
        const ev = parseTftLogLine(l)
        if (ev) ctl.onEvent(ev)
      }
    }
  }
}

const L = {
  solo: 'LogTFT: Entering LobbyState[ETFTLobbyState::SoloMode]',
  front: 'LogTFT: Entering LobbyState[ETFTLobbyState::Frontend]',
  mm: 'LogTFT: Entering LobbyState[ETFTLobbyState::Matchmaking]',
  afk: 'LogTFTParties: TFTPartiesService_0: Event[AFK_CHECK] received',
  declined: 'LogTFTParties: TFTPartiesService_0: Event[AFK_CHECK_DECLINED] received',
  left: 'LogTFTParties: TFTPartiesService_0: Event[PARTY_MEMBER_LEFT] received',
  join: 'LogTFTNet: Joining game server at Host[1.2.3.4:7000]',
  ingame: 'LogTFT: Entering LobbyState[ETFTLobbyState::InGame]',
  exit: 'LogExit: Exiting.'
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('云顶自动接受：日志回放', () => {
  it('完整一局：大厅 → 匹配 → AFK_CHECK →（客户端切回 Frontend）→ 接受一次 → 对局', async () => {
    const h = make({ delay: 2 })
    // 回放到 AFK_CHECK 后 0.55 秒那行 Frontend（1.6.32 会在这里把接受取消）
    const idx = fixture.findIndex((l) => l.includes('Event[CHAMPION_SELECT]'))
    h.feed(fixture.slice(0, idx))
    expect(h.posts).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(2000)
    expect(h.posts).toHaveLength(1)
    const p = h.posts[0]
    expect(p.url).toBe(`${EDGE}${TFT_ACCEPT_PATH}`)
    expect(p.url).toBe(
      'https://hn1-k8s-sgp.lol.qq.com:21019/team-builder-ledge/v3/indicateAfkReadiness'
    )
    expect(p.body).toEqual(TFT_AFK_READY_BODY)
    expect(p.headers.Authorization).toMatch(/^Bearer tok\d+$/)
    h.feed(fixture.slice(idx))
    await vi.advanceTimersByTimeAsync(10_000)
    expect(h.posts).toHaveLength(1)
    expect(h.ctl.lastAcceptResult).toMatch(/^ok 204/)
  })

  it('开火时现取令牌，不用开始匹配时备的旧令牌', async () => {
    const h = make({ delay: 1 })
    h.feed([L.solo, L.mm])
    await vi.advanceTimersByTimeAsync(100) // 预取 → tok1
    h.feed([L.afk])
    await vi.advanceTimersByTimeAsync(1000)
    expect(h.posts).toHaveLength(1)
    expect(h.posts[0].headers.Authorization).toBe('Bearer tok2')
  })

  it('没看到任何大厅状态也接受（只有 AFK_CHECK）', async () => {
    const h = make({ delay: 0 })
    h.feed([L.afk])
    await vi.advanceTimersByTimeAsync(0)
    expect(h.posts).toHaveLength(1)
  })

  it('延迟期间出现 SoloMode / Frontend / 各种事件名都不取消', async () => {
    const h = make({ delay: 3 })
    h.feed([L.mm, L.afk, L.front, L.solo, L.left, L.declined])
    await vi.advanceTimersByTimeAsync(3000)
    expect(h.posts).toHaveLength(1)
  })

  it('同一个确认框写了好几行 AFK_CHECK：只 POST 一次', async () => {
    const h = make({ delay: 1 })
    h.feed([L.mm, L.afk, L.afk])
    await vi.advanceTimersByTimeAsync(1000)
    h.feed([L.afk]) // 刚接受完又来一行（同一个框）
    await vi.advanceTimersByTimeAsync(5000)
    expect(h.posts).toHaveLength(1)
  })

  it('连续两局：每个 AFK_CHECK 各 POST 一次', async () => {
    const h = make({ delay: 1 })
    h.feed([L.solo, L.mm, L.afk])
    await vi.advanceTimersByTimeAsync(1000)
    h.feed([L.front, L.join, L.ingame])
    await vi.advanceTimersByTimeAsync(60_000)
    h.feed([
      'LogTFT: Entering LobbyState[ETFTLobbyState::EndOfGameInterstitial]',
      'LogTFT: Entering LobbyState[ETFTLobbyState::EndOfGameSummary]',
      L.solo,
      L.mm,
      L.afk
    ])
    await vi.advanceTimersByTimeAsync(1000)
    expect(h.posts).toHaveLength(2)
  })

  it('有人没接受 → 回到匹配 → 几秒后第二个 AFK_CHECK 也接受（不被 8 秒冷却吞掉）', async () => {
    const h = make({ delay: 0 })
    h.feed([L.mm, L.afk])
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(3000)
    h.feed([L.mm, L.afk])
    await vi.advanceTimersByTimeAsync(0)
    expect(h.posts).toHaveLength(2)
  })

  it('玩家拒绝：服务器 4xx → 不再重试；客户端退出 → 取消排着的接受', async () => {
    const h = make({
      delay: 0,
      responses: [{ status: 400, data: { errorCode: 'AFK_CHECK_NOT_ACTIVE' } }]
    })
    h.feed([L.mm, L.afk])
    await vi.advanceTimersByTimeAsync(5000)
    expect(h.posts).toHaveLength(1)
    expect(h.ctl.lastAcceptResult).toContain('400')
    expect(h.logs.join('\n')).toContain('AFK_CHECK_NOT_ACTIVE')

    const h2 = make({ delay: 3 })
    h2.feed([L.mm, L.afk, L.exit])
    await vi.advanceTimersByTimeAsync(5000)
    expect(h2.posts).toHaveLength(0)
  })

  it('等待期间关掉自动接受：不接；开关关着时不排', async () => {
    const h = make({ delay: 2 })
    h.feed([L.mm, L.afk])
    h.setEnabled(false)
    await vi.advanceTimersByTimeAsync(3000)
    expect(h.posts).toHaveLength(0)
    h.feed([L.afk])
    await vi.advanceTimersByTimeAsync(3000)
    expect(h.posts).toHaveLength(0)
  })

  it('401 → 重新取令牌重试；5xx / 网络错误 → 重试，最多 3 次', async () => {
    const h = make({
      delay: 0,
      responses: [
        { status: 401, data: '' },
        { status: 204, data: '' }
      ]
    })
    h.feed([L.afk])
    await vi.advanceTimersByTimeAsync(2000)
    expect(h.posts).toHaveLength(2)
    expect(h.posts[0].headers.Authorization).not.toBe(h.posts[1].headers.Authorization)
    expect(h.ctl.lastAcceptResult).toMatch(/^ok/)

    const h2 = make({
      delay: 0,
      responses: [new Error('ECONNRESET'), { status: 503, data: '' }, { status: 502, data: '' }]
    })
    h2.feed([L.afk])
    await vi.advanceTimersByTimeAsync(5000)
    expect(h2.posts).toHaveLength(3)
    expect(h2.ctl.lastAcceptResult).toContain('502')
  })

  it('现取会话失败时用开始匹配时备好的会话', async () => {
    let n = 0
    const h = make({
      delay: 1,
      session: async () => {
        n++
        if (n === 1) return { edge: EDGE, token: 'prefetched' }
        throw new Error('LCU timeout')
      }
    })
    h.feed([L.mm])
    await vi.advanceTimersByTimeAsync(10)
    h.feed([L.afk])
    await vi.advanceTimersByTimeAsync(1000)
    expect(h.posts).toHaveLength(1)
    expect(h.posts[0].headers.Authorization).toBe('Bearer prefetched')
  })

  it('1.6.37：云顶不等接受延时（设了 30 秒也立即 POST），并回报结果', async () => {
    const results: { ok: boolean; noSession: boolean }[] = []
    const posts: string[] = []
    const ctl = new TftAcceptController({
      isEnabled: () => true,
      delaySeconds: () => 30,
      fetchSession: async () => ({ edge: EDGE, token: 't' }),
      post: async (url) => {
        posts.push(url)
        return { status: 200, data: { afkReady: true } }
      },
      log: () => {},
      onResult: (r) => results.push(r)
    })
    ctl.onEvent({ kind: 'party', name: 'AFK_CHECK' })
    await vi.advanceTimersByTimeAsync(0)
    expect(posts).toHaveLength(1)
    expect(results).toEqual([expect.objectContaining({ ok: true, noSession: false })])
  })

  it('取不到会话 → onResult noSession', async () => {
    const results: { ok: boolean; noSession: boolean }[] = []
    const ctl = new TftAcceptController({
      isEnabled: () => true,
      fetchSession: async () => {
        throw new Error('no lcu')
      },
      post: async () => ({ status: 200, data: '' }),
      log: () => {},
      onResult: (r) => results.push(r)
    })
    ctl.onEvent({ kind: 'party', name: 'AFK_CHECK' })
    await vi.advanceTimersByTimeAsync(3000)
    expect(results).toEqual([expect.objectContaining({ ok: false, noSession: true })])
  })
})

describe('normalizeSession', () => {
  it('去掉结尾斜杠和引号；非法值返回 null', () => {
    expect(normalizeSession(`${EDGE}/`, '"abc"')).toEqual({ edge: EDGE, token: 'abc' })
    expect(normalizeSession('http://x', 'abc')).toBeNull()
    expect(normalizeSession(EDGE, '')).toBeNull()
    expect(normalizeSession(undefined, 'a')).toBeNull()
  })
})

describe('1.6.97 指挥台核心手动接受', () => {
  it('自动接受关着也能手动接受一次；在发的时候不重复发', async () => {
    const h = make()
    h.setEnabled(false)
    h.feed([L.mm, L.afk])
    await vi.runAllTimersAsync()
    expect(h.posts.length).toBe(0)
    expect(h.ctl.acceptNow()).toBe(true)
    expect(h.ctl.acceptNow()).toBe(false)
    await vi.runAllTimersAsync()
    expect(h.posts.length).toBe(1)
    expect(h.posts[0].body).toEqual(TFT_AFK_READY_BODY)
    expect(h.ctl.lastAcceptResult).toMatch(/^ok/)
  })
})
