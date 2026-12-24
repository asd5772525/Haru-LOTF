import { describe, expect, it } from 'vitest'

import { decideSkipLeader, newSkipLeaderMemory } from './skip-leader'

describe('skip leader ping-pong guard (1.6.54)', () => {
  it('passes once when I created the lobby and someone joins', () => {
    let m = newSkipLeaderMemory()
    let r = decideSkipLeader(m, { partyId: 'p', myId: 1, leaderId: 1, memberIds: [1] })
    expect(r.transfer).toBe(false)
    m = r.mem
    r = decideSkipLeader(m, { partyId: 'p', myId: 1, leaderId: 1, memberIds: [1, 2] })
    expect(r.transfer).toBe(true)
    m = r.mem
    // B 也开了 Haru，又转回给我 → 不再转
    r = decideSkipLeader(m, { partyId: 'p', myId: 1, leaderId: 2, memberIds: [1, 2] })
    m = r.mem
    r = decideSkipLeader(m, { partyId: 'p', myId: 1, leaderId: 1, memberIds: [1, 2] })
    expect(r.transfer).toBe(false)
  })
  it('accepts leadership someone hands me', () => {
    let m = newSkipLeaderMemory()
    m = decideSkipLeader(m, { partyId: 'p', myId: 2, leaderId: 1, memberIds: [1, 2] }).mem
    const r = decideSkipLeader(m, { partyId: 'p', myId: 2, leaderId: 2, memberIds: [1, 2] })
    expect(r.transfer).toBe(false)
    expect(r.reason).toBe('handed-to-me')
  })
  it('leader left → I got it by system → pass once', () => {
    let m = newSkipLeaderMemory()
    m = decideSkipLeader(m, { partyId: 'p', myId: 2, leaderId: 1, memberIds: [1, 2, 3] }).mem
    const r = decideSkipLeader(m, { partyId: 'p', myId: 2, leaderId: 2, memberIds: [2, 3] })
    expect(r.transfer).toBe(true)
  })
  it('new party resets', () => {
    let m = newSkipLeaderMemory()
    m = decideSkipLeader(m, { partyId: 'p', myId: 1, leaderId: 1, memberIds: [1, 2] }).mem
    const r = decideSkipLeader(m, { partyId: 'q', myId: 1, leaderId: 1, memberIds: [1, 2] })
    expect(r.transfer).toBe(true)
  })
})
