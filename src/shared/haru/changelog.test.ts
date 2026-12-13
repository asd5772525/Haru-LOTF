import { describe, expect, it } from 'vitest'

import { parseChangelog, sectionsSince } from './changelog'

const MD = `# 更新内容\n\n## 1.6.3（x）\n\n- c\n\n## 1.6.2\n\n- b\n\n## 1.6.1\n\n- a\n`

describe('changelog', () => {
  it('parses and picks sections since last seen', () => {
    expect(parseChangelog(MD).map((s) => s.version)).toEqual(['1.6.3', '1.6.2', '1.6.1'])
    expect(sectionsSince(MD, '1.6.1', '1.6.3').map((s) => s.version)).toEqual(['1.6.3', '1.6.2'])
    expect(sectionsSince(MD, null, '1.6.2').map((s) => s.body)).toEqual(['- b'])
    expect(sectionsSince(MD, '1.6.3', '1.6.4').map((s) => s.version)).toEqual(['1.6.3'])
  })
})
