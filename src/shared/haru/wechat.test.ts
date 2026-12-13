import { describe, expect, it } from 'vitest'

import {
  findWechatUrl,
  isWechatArticleUrl,
  isWechatBlockedPage,
  originalImageUrl,
  parseWechatArticle,
  wechatArticleKey
} from './wechat'

// 摘自真实文章页面结构（兔顶之弈「合奏十七」），正文已删减
const HTML = `<html><head><title></title>
<meta property="og:title" content="og 标题" />
<script>var nickname = htmlDecode("兔顶之弈");
var msg_title = '云S+铲X【合奏十七】最强阵容没有之一！'.html(false);
var msg_cdn_url = "https://mmbiz.qpic.cn/sz_mmbiz_jpg/cover/0?wx_fmt=jpeg";</script></head>
<body><div class="rich_media_content" id="js_content" style="visibility: hidden;">
<p><span>在公众号</span><span>“首页”</span>对话框回复“1”获取一图汇总</p>
<p><img class="rich_pages" data-ratio="0.75" data-type="jpeg" data-w="1280" data-src="https://mmbiz.qpic.cn/sz_mmbiz_jpg/AAA/640?wx_fmt=jpeg&amp;from=appmsg" /></p>
<p><img data-w="40" data-src="https://mmbiz.qpic.cn/sz_mmbiz_png/icon/640?wx_fmt=png" /></p>
<p><img data-w="800" data-type="gif" data-src="https://mmbiz.qpic.cn/sz_mmbiz_gif/anim/640?wx_fmt=gif" /></p>
<p>0240041142d4014124193e93fb42a42cTFTSet19</p>
<p><a href="https://mp.weixin.qq.com/s?__biz=MjM5==&amp;mid=1&amp;idx=2&amp;sn=df85&amp;scene=21#wechat_redirect"><img data-w="70" data-src="https://mmbiz.qpic.cn/x/640?wx_fmt=png" /></a></p>
<p><a href="https://mp.weixin.qq.com/s?__biz=MjM5==&amp;mid=1&amp;idx=2&amp;sn=df85&amp;scene=21">dup</a><a href="https://example.com/x">x</a></p>
<p>铲（格式有问题去评论区复制）</p><p>MTA5OTYyOTQyNDgxNzc4MTExNzk2MjY0NjI0MzQ1</p>
</div><script>var first_sceen__time = (+new Date());</script></body></html>`

describe('wechat article', () => {
  it('recognizes links', () => {
    expect(isWechatArticleUrl('https://mp.weixin.qq.com/s/JURxUXO3ujGSczPXbZMQ-g')).toBe(true)
    expect(isWechatArticleUrl('https://example.com/s/x')).toBe(false)
    expect(findWechatUrl('看这个 https://mp.weixin.qq.com/s/JURxUXO3ujGSczPXbZMQ-g 很强')).toBe(
      'https://mp.weixin.qq.com/s/JURxUXO3ujGSczPXbZMQ-g'
    )
    expect(findWechatUrl('没有链接')).toBeNull()
  })

  it('parses title, author, codes and content images', () => {
    const a = parseWechatArticle(HTML, 'u')
    expect(a.title).toBe('云S+铲X【合奏十七】最强阵容没有之一！')
    expect(a.author).toBe('兔顶之弈')
    expect(a.code).toBe('0240041142d4014124193e93fb42a42cTFTSet19')
    expect(a.mobileCode).toBe('MTA5OTYyOTQyNDgxNzc4MTExNzk2MjY0NjI0MzQ1')
    expect(a.imageUrls).toEqual(['https://mmbiz.qpic.cn/sz_mmbiz_jpg/AAA/0?wx_fmt=jpeg&from=appmsg'])
    expect(a.links).toEqual([
      'https://mp.weixin.qq.com/s?__biz=MjM5==&mid=1&idx=2&sn=df85&scene=21'
    ])
    expect(a.linkLabels).toEqual([''])
    expect(wechatArticleKey(a.links[0])).toBe('df85')
    expect(wechatArticleKey('https://mp.weixin.qq.com/s/JURxUXO3ujGSczPXbZMQ-g')).toBe(
      'JURxUXO3ujGSczPXbZMQ-g'
    )
  })

  it('detects blocked pages', () => {
    expect(isWechatBlockedPage('<p>未知错误，请稍后再试</p>')).toBe(true)
    expect(isWechatBlockedPage(HTML)).toBe(false)
  })

  it('falls back to cover image', () => {
    const a = parseWechatArticle(HTML.replace(/<img[^>]*>/g, ''), 'u')
    expect(a.imageUrls).toEqual(['https://mmbiz.qpic.cn/sz_mmbiz_jpg/cover/0?wx_fmt=jpeg'])
  })

  it('keeps original size url', () => {
    expect(originalImageUrl('https://mmbiz.qpic.cn/a/b/640?wx_fmt=png&amp;x=1')).toBe(
      'https://mmbiz.qpic.cn/a/b/0?wx_fmt=png&x=1'
    )
  })
})
