import { describe, expect, it } from 'vitest'

import {
  findWechatUrl,
  isWechatArticleUrl,
  isWechatBlockedPage,
  originalImageUrl,
  parseWechatArticle,
  unwrapWechatUrl,
  wechatArticleKey,
  wechatPublishTime,
  wechatTierGroups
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
    expect(a.imageUrls).toEqual([
      'https://mmbiz.qpic.cn/sz_mmbiz_jpg/AAA/0?wx_fmt=jpeg&from=appmsg'
    ])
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

const link = (sn: string, text = '') =>
  `<a href="https://mp.weixin.qq.com/s?__biz=X==&amp;mid=1&amp;idx=1&amp;sn=${sn}&amp;scene=21#wechat_redirect">${text}</a>`
const page = (body: string) =>
  `<script>var msg_title = '合集'.html(false);</script><div id="js_content">${body}</div><script>var first_sceen__time = 1;</script>`

describe('wechat collection tiers', () => {
  it('uses text headings (云顶S级 / A+级 / 专属强化)', () => {
    const a = parseWechatArticle(
      page(
        `<p>云顶S级：（点击图片跳转一图和阵容码）</p>${link('a1')}${link('a2')}<p>云顶A+级：</p>${link('b1')}<p>专属强化：</p>${link('c1')}`
      ),
      'https://mp.weixin.qq.com/s/idx'
    )
    const g = wechatTierGroups(a)
    expect(g.map((x) => [x.label, x.top, x.items.length])).toEqual([
      ['S级', true, 2],
      ['A+级', false, 1],
      ['专属强化', false, 1]
    ])
  })

  it('falls back to banner images, first group is S', () => {
    const banner =
      '<img data-ratio="0.0648" data-w="2004" data-src="https://mmbiz.qpic.cn/b/640?wx_fmt=png" />'
    const a = parseWechatArticle(
      page(
        `${banner}${link('a1', '爵士天使')}${link('a2', '编舞铁男')}${banner}${link('b1', '永恩阿狸')}`
      ),
      'https://mp.weixin.qq.com/s/idx'
    )
    const g = wechatTierGroups(a)
    expect(g.map((x) => [x.label, x.top, x.items.map((i) => i.label)])).toEqual([
      ['第1档', true, ['爵士天使', '编舞铁男']],
      ['第2档', false, ['永恩阿狸']]
    ])
  })
})

describe('wechat captcha link', () => {
  const cap =
    'https://mp.weixin.qq.com/mp/wappoc_appmsgcaptcha?poc_token=HHclHmujKKQAPfMy1GN06bdL6WRQAbuyYjBw6JHx&target_url=https%3A%2F%2Fmp.weixin.qq.com%2Fs%3F__biz%3DMjM5ODUzNDk4NA%3D%3D%26mid%3D2247626420%26idx%3D2%26sn%3Ddf8b591713c147efee36b6468a418a2c%26token%3D2037506528%26lang%3Dzh_CN%26scene%3D21#wechat_redirect'
  it('unwraps target_url to the article', () => {
    const url = unwrapWechatUrl(cap)!
    expect(url).toMatch(/^https:\/\/mp\.weixin\.qq\.com\/s\?/)
    expect(url).toContain('sn=df8b591713c147efee36b6468a418a2c')
    expect(url).not.toContain('token=')
    expect(wechatArticleKey(url)).toBe('df8b591713c147efee36b6468a418a2c')
    expect(findWechatUrl(`看这个 ${cap} 谢谢`)).toBe(url)
  })
  it('rejects other mp pages', () => {
    expect(unwrapWechatUrl('https://mp.weixin.qq.com/mp/profile_ext?action=home')).toBeNull()
  })
})

describe('wechatPublishTime', () => {
  it('reads ct / createTime', () => {
    expect(wechatPublishTime('var ct = "1765872000";')).toBe(1765872000000)
    expect(wechatPublishTime("var createTime = '2026-12-16 07:30';")).toBe(
      Date.parse('2026-12-16T07:30:00+08:00')
    )
    expect(wechatPublishTime('nothing')).toBeNull()
  })
})
