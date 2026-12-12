import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'

/** 计算文件 SHA256（十六进制小写） */
export function sha256File(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256')
    createReadStream(filePath)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', () => resolve(hash.digest('hex')))
  })
}

/** expected 为空时跳过校验（旧 Release 没有 digest），返回是否通过 */
export async function verifySha256(filePath: string, expected: string | null | undefined) {
  if (!expected) return { checked: false, ok: true, actual: null as string | null }
  const actual = await sha256File(filePath)
  return { checked: true, ok: actual.toLowerCase() === expected.trim().toLowerCase(), actual }
}
