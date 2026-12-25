// 1.6.60：只保留简体中文格式
export const twoFractionDigitsFormatterZhCN = new Intl.NumberFormat('zh-CN', {
  maximumFractionDigits: 2,
  notation: 'compact',
  compactDisplay: 'short'
})

export function useNumberFormatter() {
  const formatter = { value: twoFractionDigitsFormatterZhCN }

  const formatExtremeNumber = (value: number, threshold = 10000000) => {
    if (Math.abs(value) < threshold) {
      return value.toLocaleString()
    }

    return formatter.value.format(value)
  }

  return {
    formatExtremeNumber: (value: number, threshold = 10000000) => {
      return formatExtremeNumber(value, threshold)
    },
    formatNumber: (value: number) => {
      return formatter.value.format(value)
    }
  }
}
