import { describe, expect, it } from 'vitest'

import { redactSensitive } from './index'

describe('redactSensitive', () => {
  it('hides tokens and passwords', () => {
    const s = redactSensitive(
      '{"password":"abc","token": "x1"} --remoting-auth-token=SECRET Authorization: Basic cmlvdDpzZWNyZXQ= ok'
    )
    expect(s).not.toContain('abc')
    expect(s).not.toContain('x1')
    expect(s).not.toContain('SECRET')
    expect(s).not.toContain('cmlvdDpzZWNyZXQ=')
    expect(s).toContain('ok')
  })
})
