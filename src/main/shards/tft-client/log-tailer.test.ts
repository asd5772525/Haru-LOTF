import { appendFileSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { TftAcceptController } from '@shared/haru/tft-accept'
import { parseTftLogLine } from '@shared/haru/tft-client'

import { TftLogTailer } from './log-tailer'

const AFK = '[2026.12.16-11.03.19:880][1402]LogTFTParties: TFTPartiesService_0: Event[AFK_CHECK] received\n'
const MM = '[2026.12.16-11.03.01:204][995]LogTFT: Entering LobbyState[ETFTLobbyState::Matchmaking]\n'
const FRONT = '[2026.12.16-11.03.20:430][1415]LogTFT: Entering LobbyState[ETFTLobbyState::Frontend]\n'

let dir = ''
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true })
})

function setup() {
  dir = mkdtempSync(path.join(os.tmpdir(), 'tftlog-'))
  const file = path.join(dir, 'TFT.log')
  const posts: string[] = []
  const traces: string[] = []
  const ctl = new TftAcceptController({
    isEnabled: () => true,
    delaySeconds: () => 0,
    fetchSession: async () => ({ edge: 'https://edge.example:21019', token: 't' }),
    post: async (url) => {
      posts.push(url)
      return { status: 204, data: '' }
    },
    log: (m) => traces.push(m),
    setTimer: (fn) => {
      fn()
      return 1
    },
    sleep: async () => {}
  })
  let present = true
  const tail = new TftLogTailer({
    findFile: async () => (present ? file : null),
    onLine: (line, initial) => {
      const ev = parseTftLogLine(line)
      if (ev && !initial) ctl.onEvent(ev)
    },
    trace: (m) => traces.push(m),
    searchIntervalMs: 0,
    lostSearchIntervalMs: 0
  })
  const flush = () => new Promise((r) => setTimeout(r, 5))
  return { file, posts, traces, tail, flush, setPresent: (v: boolean) => (present = v) }
}

describe('TftLogTailer + 自动接受（真实文件）', () => {
  it('打开时已有的旧 AFK_CHECK 不触发；之后写入的触发一次', async () => {
    const t = setup()
    writeFileSync(t.file, MM + AFK + FRONT)
    await t.tail.poll()
    await t.flush()
    expect(t.posts).toHaveLength(0)
    appendFileSync(t.file, MM + AFK)
    await t.tail.poll()
    await t.flush()
    expect(t.posts).toHaveLength(1)
  })

  it('半行写入：等整行写完才认', async () => {
    const t = setup()
    writeFileSync(t.file, MM)
    await t.tail.poll()
    appendFileSync(t.file, AFK.slice(0, 40))
    await t.tail.poll()
    await t.flush()
    expect(t.posts).toHaveLength(0)
    appendFileSync(t.file, AFK.slice(40))
    await t.tail.poll()
    await t.flush()
    expect(t.posts).toHaveLength(1)
  })

  it('CRLF 换行也认', async () => {
    const t = setup()
    writeFileSync(t.file, 'x\r\n')
    await t.tail.poll()
    appendFileSync(t.file, AFK.replace('\n', '\r\n'))
    await t.tail.poll()
    await t.flush()
    expect(t.posts).toHaveLength(1)
  })

  it('客户端重启（旧日志改名、新建 TFT.log）：新文件里的 AFK_CHECK 照常接受', async () => {
    const t = setup()
    writeFileSync(t.file, MM + 'x'.repeat(5000) + '\n')
    await t.tail.poll()
    renameSync(t.file, path.join(dir, 'TFT-backup-2026.12.16-11.00.00.log'))
    // 改名和新建之间被我们读到一次（文件不存在）
    t.setPresent(false)
    await t.tail.poll()
    t.setPresent(true)
    writeFileSync(t.file, MM + AFK)
    await t.tail.poll() // 重新找到同一路径
    await t.tail.poll()
    await t.flush()
    expect(t.posts).toHaveLength(1)
    expect(t.traces.join('\n')).toMatch(/re-opened|rotated/)
  })

  it('文件变小（原地截断重写）按轮转处理', async () => {
    const t = setup()
    writeFileSync(t.file, 'y'.repeat(4000) + '\n')
    await t.tail.poll()
    writeFileSync(t.file, MM + AFK)
    await t.tail.poll()
    await t.flush()
    expect(t.posts).toHaveLength(1)
  })
})
