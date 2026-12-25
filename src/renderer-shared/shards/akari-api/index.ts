import { Dep, Shard } from '@shared/akari-shard'

import { PiniaMobxUtilsRenderer } from '../pinia-mobx-utils'
import { useAkariApiStore } from './store'

/**
 * 1.6.60：只同步主进程 akari-api 的状态（远程配置、云顶数值表等）。
 * 原来经 akari:// 代理访问 Akari 服务器的 httpClient / staticAssets 已删除（本程序不连接 Akari 服务器）。
 */
@Shard(AkariApiRenderer.id)
export class AkariApiRenderer {
  static readonly id = 'akari-api-renderer'
  static readonly mainId = 'akari-api-main'

  constructor(
    @Dep(PiniaMobxUtilsRenderer)
    private readonly _piniaMobxUtils: PiniaMobxUtilsRenderer
  ) {}

  async onInit() {
    const store = useAkariApiStore()
    await this._piniaMobxUtils.sync(AkariApiRenderer.mainId, 'state', store)
  }
}
