import axios, { type AxiosError, type AxiosInstance } from 'axios'
import type { AxiosRetry } from 'axios-retry'

// 与 shared/data-sources 一致：CJS 默认导出用 require 取，避免打包后 default 互操作问题
const retryModule = require('axios-retry')
const axiosRetry = (retryModule.default ?? retryModule) as AxiosRetry
const isNetworkError = (retryModule.isNetworkError ?? retryModule.default?.isNetworkError) as (e: any) => boolean
const exponentialDelay = (retryModule.exponentialDelay ?? retryModule.default?.exponentialDelay) as (
  n?: number,
  e?: AxiosError
) => number

/** 只重试网络错误和 429（掌盟限流）；其它 4xx/5xx、超时不重试 */
export function shouldRetryZm(error: AxiosError) {
  return isNetworkError(error) || error.response?.status === 429
}

/**
 * 1.6.42（代码审查 4）：掌盟 / 腾讯数据专用 axios 实例。
 * - timeout 15s（个别慢接口在请求里单独加长）；
 * - axios-retry：3 次、指数退避，只重试网络错误和 429；
 * - retryCondition 自定义后对 POST 同样生效（axios-retry 默认条件会跳过非幂等请求，掌盟 proxy 全是 POST）；
 * - 只挂在这个实例上，不动全局 axios（全局重试会重放 LCU 接受对局等请求）。
 */
export function createZmHttp(): AxiosInstance {
  const http = axios.create({ timeout: 15000 })
  axiosRetry(http, {
    retries: 3,
    retryDelay: (n, e) => exponentialDelay(n, e),
    retryCondition: shouldRetryZm
  })
  return http
}
