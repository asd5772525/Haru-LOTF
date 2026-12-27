/**
 * 1.6.54：「不当房主（自动转交）」防互转。
 * 两个人都开了 Haru 时，A 转给 B、B 又转回 A，会一直来回。规则：
 * - 别人主动转给我（原房主还在房间里）→ 接受，不再转回去；
 * - 同一个房间最多自动转交 1 次。
 * 只在「我建的房间」或「原房主离开、系统把房主给了我」时转交。
 */
export interface SkipLeaderMemory {
  partyId: string | null
  /** 上一次看到的房主 */
  lastLeaderId: number | null
  /** 本房间已自动转交次数 */
  transfers: number
}

export const newSkipLeaderMemory = (): SkipLeaderMemory => ({
  partyId: null,
  lastLeaderId: null,
  transfers: 0
})

export const SKIP_LEADER_MAX_PER_PARTY = 1

export function decideSkipLeader(
  mem: SkipLeaderMemory,
  snap: { partyId: string; myId: number; leaderId: number | null; memberIds: number[] }
): { transfer: boolean; reason: string; mem: SkipLeaderMemory } {
  const m: SkipLeaderMemory =
    mem.partyId === snap.partyId
      ? { ...mem }
      : { partyId: snap.partyId, lastLeaderId: null, transfers: 0 }
  const prevLeader = m.lastLeaderId
  m.lastLeaderId = snap.leaderId
  if (snap.leaderId !== snap.myId) return { transfer: false, reason: 'not-leader', mem: m }
  if (prevLeader === snap.myId) {
    // 一直是我（比如还没人进来），等有人再转；不算新事件
  } else if (prevLeader !== null && snap.memberIds.includes(prevLeader)) {
    return {
      transfer: false,
      reason: 'handed-to-me',
      mem: { ...m, transfers: SKIP_LEADER_MAX_PER_PARTY }
    }
  }
  if (m.transfers >= SKIP_LEADER_MAX_PER_PARTY) return { transfer: false, reason: 'limit', mem: m }
  const others = snap.memberIds.filter((id) => id !== snap.myId)
  if (!others.length) return { transfer: false, reason: 'alone', mem: m }
  m.transfers += 1
  return { transfer: true, reason: 'ok', mem: m }
}
