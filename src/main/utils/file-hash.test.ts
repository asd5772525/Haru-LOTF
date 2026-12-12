import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { sha256File, verifySha256 } from './file-hash'

describe('file-hash', () => {
  const dir = mkdtempSync(join(tmpdir(), 'haru-hash-'))
  const file = join(dir, 'a.txt')
  writeFileSync(file, 'abc')
  const ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'

  it('hashes a file', async () => {
    expect(await sha256File(file)).toBe(ABC)
  })

  it('verifies or skips', async () => {
    expect((await verifySha256(file, ABC.toUpperCase())).ok).toBe(true)
    expect((await verifySha256(file, 'deadbeef')).ok).toBe(false)
    expect(await verifySha256(file, null)).toEqual({ checked: false, ok: true, actual: null })
  })
})
