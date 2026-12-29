// 1.6.80：指挥台部件共用的小工具

// 1.6.71：优先显示客户端返回的原因（之前只显示 Request failed with status code 400）
export const errText = (e: unknown) => {
  const r = (e as { response?: { data?: { message?: string; errorCode?: string } } })?.response
    ?.data
  const m = r?.message || r?.errorCode || (e as { message?: string })?.message || String(e)
  return String(m).slice(0, 100)
}
