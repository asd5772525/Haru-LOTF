import { open, stat } from 'node:fs/promises'

export interface TftLogTailerOptions {
  /** 找日志文件；找不到返回 null */
  findFile: () => Promise<string | null>
  /** 每一整行；initial = 第一次打开文件时读的旧内容（只用来建立状态，不触发接受） */
  onLine: (line: string, initial: boolean) => void
  trace: (msg: string) => void
  /** 找不到文件时多久再找（ms） */
  searchIntervalMs?: number
  /** 刚丢掉文件（客户端重启改名）时多久再找（ms） */
  lostSearchIntervalMs?: number
  /** 第一次打开只读最后多少字节 */
  initialTailBytes?: number
  now?: () => number
}

/**
 * 云顶客户端日志的增量读取（和 1.6.22 一样按字节切行、只读新增）。
 * 客户端每次启动会把旧日志改名为 TFT-backup-*.log 再新建 TFT.log：
 * 文件 ID 变了 / 文件变小 / 文件暂时消失后在同一路径重新出现，都按轮转处理，从头读新文件（新内容照常触发）。
 */
export class TftLogTailer {
  file: string | null = null
  lostFile: string | null = null
  ino: number | bigint | null = null
  offset = 0
  carry: Buffer = Buffer.alloc(0)
  lastWriteAt = 0
  private _searchAt = 0
  private _busy = false

  constructor(private readonly _o: TftLogTailerOptions) {}

  private _now() {
    return this._o.now ? this._o.now() : Date.now()
  }

  async poll() {
    if (this._busy) return
    this._busy = true
    try {
      if (!this.file) {
        const gap = this.lostFile
          ? (this._o.lostSearchIntervalMs ?? 2_000)
          : (this._o.searchIntervalMs ?? 15_000)
        if (this._searchAt && this._now() - this._searchAt < gap) return
        this._searchAt = this._now()
        const f = await this._o.findFile()
        if (!f) return
        this.file = f
        if (f === this.lostFile && this.ino !== null) {
          this._o.trace(`TFT log file re-opened: ${f}`)
        } else {
          this._o.trace(`TFT log file: ${f}`)
          this.ino = null
          this.offset = 0
          this.carry = Buffer.alloc(0)
        }
        this.lostFile = null
      }

      let st
      try {
        st = await stat(this.file)
      } catch {
        this.lostFile = this.file
        this.file = null
        this._searchAt = 0
        return
      }
      const rotated = this.ino !== null && (st.ino !== this.ino || st.size < this.offset)
      const initial = this.ino === null
      if (rotated) {
        this._o.trace('TFT log rotated (client restarted), reading new log from start')
        this.offset = 0
        this.carry = Buffer.alloc(0)
      }
      this.ino = st.ino
      if (st.size === this.offset) return
      this.lastWriteAt = st.mtimeMs

      if (initial) this.offset = Math.max(0, st.size - (this._o.initialTailBytes ?? 2 * 1024 * 1024))
      const fh = await open(this.file, 'r')
      let chunk: Buffer
      try {
        const len = Math.min(st.size - this.offset, 4 * 1024 * 1024)
        chunk = Buffer.alloc(len)
        const { bytesRead } = await fh.read(chunk, 0, len, this.offset)
        chunk = chunk.subarray(0, bytesRead)
        this.offset += bytesRead
      } finally {
        await fh.close()
      }
      const data = Buffer.concat([this.carry, chunk])
      const lastNl = data.lastIndexOf(0x0a)
      if (lastNl === -1) {
        this.carry = data
      } else {
        this.carry = data.subarray(lastNl + 1)
        const lines = data.subarray(0, lastNl).toString('utf-8').split('\n')
        for (const line of lines) this._o.onLine(line.replace(/\r$/, ''), initial)
      }
      if (initial) this._o.trace(`TFT log initial read (${st.size} B, events not fired)`)
    } catch (e: any) {
      this._o.trace(`TFT log read failed: ${e?.message ?? e}`)
    } finally {
      this._busy = false
    }
  }
}
