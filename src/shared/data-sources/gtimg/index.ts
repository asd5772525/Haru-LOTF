import axios from 'axios'
import { AxiosRetry } from 'axios-retry'

const axiosRetryModule = require('axios-retry')
const axiosRetry = (axiosRetryModule.default ?? axiosRetryModule) as AxiosRetry

export interface GtimgHeroListJs {
  hero: Hero[]
  version: string
  fileName: string
  fileTime: string
}

export interface Hero {
  heroId: string
  name: string
  alias: string
  title: string
  roles: string[]
  isWeekFree: string
  attack: string
  defense: string
  magic: string
  difficulty: string
  selectAudio: string
  banAudio: string
  isARAMweekfree: string
  ispermanentweekfree: string
  changeLabel: string
  goldPrice: string
  couponPrice: string
  camp: string
  campId: string
  keywords: string
  instance_id: string
}

export interface GtimgKiwiAugments {
  augmentID: number
  name_en: string
  name_cn: string
  level: Level
  desc: string
  tooltip: string
  large_Icon: string
  small_Icon: string
}

export enum Level {
  KGold = 'kGold',
  KPrismatic = 'kPrismatic',
  KSilver = 'kSilver'
}

export class GtimgApi {
  static BASE_URL = 'https://game.gtimg.cn/'

  static USER_AGENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36'

  private _http = axios.create({
    headers: {
      'User-Agent': GtimgApi.USER_AGENT
    },
    baseURL: GtimgApi.BASE_URL
  })

  get http() {
    return this._http
  }

  constructor() {
    // 1.6.51：默认条件已覆盖网络 / TLS 断连（GET 幂等），加到 3 次并指数退避（原来立即重试）
    axiosRetry(this._http, {
      retries: 3,
      retryDelay: (n, e) => (axiosRetryModule.exponentialDelay ?? axiosRetryModule.default?.exponentialDelay)(n, e)
    })
  }

  async getHeroList() {
    const { data } = await this._http.get<GtimgHeroListJs>(
      '/images/lol/act/img/js/heroList/hero_list.js'
    )
    return data
  }

  async getKiwiAugments() {
    const { data } = await this._http.get<GtimgKiwiAugments[]>(
      'https://game.gtimg.cn/images/lol/act/img/js/kiwi/kiwi_augments.json'
    )
    return data
  }
}
