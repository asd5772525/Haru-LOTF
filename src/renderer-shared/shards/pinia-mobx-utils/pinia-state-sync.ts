import isObject from 'lodash/isObject'
import lodashSet from 'lodash/set'
import lodashUnset from 'lodash/unset'
import { markRaw } from 'vue'

import { PINIA_MOBX_UTILS_MAIN_NAMESPACE, type PiniaMobxUtilsRendererContext } from './context'

interface PropConfig {
  raw: boolean
}

export class PiniaStateSync {
  constructor(private readonly _context: PiniaMobxUtilsRendererContext) {}

  async sync(namespace: string, stateId: string, store: any) {
    this._context.ipc.onEvent(
      PINIA_MOBX_UTILS_MAIN_NAMESPACE,
      `update-state-prop/${namespace}:${stateId}`,
      (path, value, { action, raw }) => {
        if (action === 'update' || action === 'create') {
          lodashSet(store, path, isObject(value) ? (raw ? markRaw(value) : value) : value)
        } else if (action === 'delete') {
          lodashUnset(store, path)
        }
      }
    )

    const initial: Record<string, { value: any; config: PropConfig }> =
      await this._context.ipc.call(
        PINIA_MOBX_UTILS_MAIN_NAMESPACE,
        'subscribeAndGetInitialState',
        namespace,
        stateId
      )

    Object.entries(initial).forEach(([key, { value, config }]) => {
      lodashSet(store, key, isObject(value) ? (config.raw ? markRaw(value) : value) : value)
    })
  }
}
