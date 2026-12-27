import { describe, expect, it } from 'vitest'

import {
  HARU_DOWNLOAD_PAGE_URL,
  parseDownloadPageFromNotes,
  resolveDownloadPageUrl
} from './download-page'

describe('download page url', () => {
  it('defaults', () => {
    expect(resolveDownloadPageUrl('', null)).toBe(HARU_DOWNLOAD_PAGE_URL)
  })
  it('reads 下载页 line from notes', () => {
    expect(parseDownloadPageFromNotes('- 修复\n下载页：https://a.example.com/x?c=1')).toBe(
      'https://a.example.com/x?c=1'
    )
    expect(parseDownloadPageFromNotes('下载页: <https://b.example.com/>')).toBe(
      'https://b.example.com/'
    )
  })
  it('custom wins, invalid ignored', () => {
    expect(resolveDownloadPageUrl('https://c.example.com/', '下载页：https://b.example.com/')).toBe(
      'https://c.example.com/'
    )
    expect(resolveDownloadPageUrl('javascript:alert(1)', null)).toBe(HARU_DOWNLOAD_PAGE_URL)
  })
})
