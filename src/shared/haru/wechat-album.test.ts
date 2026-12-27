import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  albumJsonUrl,
  albumKey,
  albumPageUrl,
  findArticleAlbums,
  findWechatAlbumUrl,
  mergeAlbumPages,
  parseAlbumJson,
  parseAlbumUrl,
  shouldLoadMore
} from './wechat-album'

const fx = (name: string) => readFileSync(join(__dirname, '__fixtures__', name), 'utf8')
const ref = { biz: 'MzkwMDQ5NjQ0NQ==', albumId: '3456789012345678901' }

describe('wechat album', () => {
  it('parses album urls (also with &amp; and from pasted text)', () => {
    const u =
      'https://mp.weixin.qq.com/mp/appmsgalbum?__biz=MzkwMDQ5NjQ0NQ==&action=getalbum&album_id=3456789012345678901&scene=173#wechat_redirect'
    expect(parseAlbumUrl(u)).toEqual(ref)
    expect(parseAlbumUrl(u.replace(/&/g, '&amp;'))).toEqual(ref)
    expect(parseAlbumUrl('https://mp.weixin.qq.com/s/p_1kHS7P7cdWWNrMK6_0dA')).toBeNull()
    expect(findWechatAlbumUrl(`看这个合集 ${u} 很全`)).toBe(albumPageUrl(ref))
    expect(albumKey(ref)).toBe('album:3456789012345678901')
  })

  it('builds the newest-first json url with paging', () => {
    const u = new URL(albumJsonUrl(ref, { beginMsgid: '2247499000', beginItemidx: '1' }))
    expect(u.searchParams.get('f')).toBe('json')
    expect(u.searchParams.get('is_reverse')).toBe('1')
    expect(u.searchParams.get('__biz')).toBe(ref.biz)
    expect(u.searchParams.get('begin_msgid')).toBe('2247499000')
  })

  it('parses album json newest first, https urls, decoded titles', () => {
    const a = parseAlbumJson(JSON.parse(fx('wechat-album.json')), ref)
    expect(a.title).toBe('云顶阵容一图流')
    expect(a.nickname).toBe('小鱼一图流')
    expect(a.articleCount).toBe(128)
    expect(a.hasMore).toBe(true)
    expect(a.articles.map((x) => x.title)).toEqual([
      '云顶S19最强阵容一图汇总（12月16日）',
      '「S19铲榜」主推天使/铁男/艾希&VN',
      'S18 旧阵容'
    ])
    expect(a.articles[0].url).toBe(
      'https://mp.weixin.qq.com/s?__biz=MzkwMDQ5NjQ0NQ==&mid=2247500100&idx=2&sn=bbbb2222&chksm=2'
    )
    expect(a.articles[0].createdAt).toBe(1797501600_000)
    expect(() => parseAlbumJson({ base_resp: { ret: -3, errmsg: 'no session' } }, ref)).toThrow(
      '-3'
    )
    // 只有一篇时 article_list 是对象
    const single = parseAlbumJson(
      {
        base_resp: { ret: 0 },
        getalbum_resp: {
          article_list: { url: 'http://mp.weixin.qq.com/s/x', title: 't', create_time: '1' }
        }
      },
      ref
    )
    expect(single.articles).toHaveLength(1)
  })

  it('pages while the oldest article is still inside the window', () => {
    const a = parseAlbumJson(JSON.parse(fx('wechat-album.json')), ref)
    const now = 1797501600_000 + 3600_000
    expect(shouldLoadMore(a, 7, now)).toBe(false) // 最旧一篇已超过 7 天
    expect(shouldLoadMore(a, 30, now)).toBe(true)
    expect(shouldLoadMore(a, 0, now)).toBe(false)
    const merged = mergeAlbumPages([a, a])!
    expect(merged.articles).toHaveLength(3)
  })

  it('finds albums an article belongs to', () => {
    expect(findArticleAlbums(fx('wechat-article-with-album.html'))).toEqual([
      { biz: 'MjM5ODUzNDk4NA==', albumId: '3712345678901234567', title: '阵容汇总' },
      { biz: 'MjM5ODUzNDk4NA==', albumId: '3798765432109876543', title: '一图流 S19' }
    ])
    // 2026-12-16 两个默认合集文章的实际情况：album_info_list 为空，没有合集
    expect(findArticleAlbums(fx('wechat-article-no-album.html'))).toEqual([])
  })
})
