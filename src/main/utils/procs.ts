/**
 * 1.6.97：查进程统一走 native 的 getPidsByName（只枚举进程快照，不读内存、不起 tasklist）。
 * native 不可用时（addon 没加载上）返回 null，由调用方决定是否退回 tasklist。
 * 注意 getPidsByName 按可执行文件名**精确、区分大小写**匹配，所以名字按常见写法多给几种。
 */
import { getPidsByName } from '@main/native'

import { execFileHelper } from './helper-proc'

export const TFT_PROCESS_NAMES = ['TFT.exe', 'TFT-Win64-Shipping.exe']
export const WEGAME_PROCESS_NAMES = ['wegame.exe', 'WeGame.exe', 'WEGAME.EXE']
export const LOL_PROCESS_NAMES = ['LeagueClient.exe', 'LeagueClientUx.exe', 'League of Legends.exe']

/** 返回在跑的那些名字；native 出错返回 null */
export async function runningProcessNames(names: readonly string[]): Promise<string[] | null> {
  try {
    const out: string[] = []
    for (const n of names) {
      const pids = await getPidsByName(n)
      if (pids?.length) out.push(n)
    }
    return out
  } catch {
    return null
  }
}

/** 兜底：tasklist 全量列进程（只在 native 不可用或需要认新进程名时用） */
export async function tasklistCsv(): Promise<string> {
  const { stdout } = await execFileHelper('tasklist.exe', ['/FO', 'CSV', '/NH'], {
    windowsHide: true,
    timeout: 5000,
    maxBuffer: 4 * 1024 * 1024
  })
  return stdout
}
