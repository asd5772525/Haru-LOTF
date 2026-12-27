const chineseNumber = ['一', '二', '三', '四', '五', '六', '七', '八', '九']

// 1.6.60：只保留简体中文，locale 参数保留只为兼容调用方
export function formatI18nOrdinal(n: number, _locale: string, simplified = false) {
  return simplified ? chineseNumber[n - 1] || ' ? ' : `第${chineseNumber[n - 1] || ' ? '}名`
}
