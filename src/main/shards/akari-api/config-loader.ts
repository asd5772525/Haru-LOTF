import { IntervalTask } from '@main/utils/timer'
import axios from 'axios'
import dayjs from 'dayjs'

import { AKARI_API_CACHED_RESOURCES, type CachedResource } from './cached-resources'
import type { AkariApiMainContext } from './context'
import { isUpdateRepoConfigured, remoteConfigUrls } from './github-release'

export type RemoteConfigFetcher = (file: string) => Promise<unknown>

/** 依次尝试 GitHub 与 jsDelivr，返回第一个成功的 JSON */
export const fetchRemoteConfigFromGithub: RemoteConfigFetcher = async (file) => {
  if (!isUpdateRepoConfigured()) {
    throw new Error('Config repository is not configured')
  }
  let lastError: unknown = null
  for (const url of remoteConfigUrls(file)) {
    try {
      const { data } = await axios.get(url, { timeout: 15000, responseType: 'json' })
      return typeof data === 'string' ? JSON.parse(data) : data
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

export class AkariApiConfigLoader {
  private readonly _tasks = new Map<string, IntervalTask>()

  constructor(
    private readonly _context: AkariApiMainContext,
    private readonly _resources = AKARI_API_CACHED_RESOURCES,
    private readonly _fetch: RemoteConfigFetcher = fetchRemoteConfigFromGithub
  ) {
    for (const resource of this._resources) {
      this._tasks.set(
        resource.id,
        new IntervalTask(() => this._updateAndSave(resource), {
          interval: resource.intervalMs
        })
      )
    }
  }

  async initFromLocal() {
    for (const resource of this._resources) {
      await this._initResourceFromLocal(resource)
    }
  }

  watch() {
    for (const task of this._tasks.values()) {
      task.start({ runImmediately: true })
    }
  }

  dispose() {
    for (const task of this._tasks.values()) {
      task.cancel()
    }
  }

  private async _initResourceFromLocal<T extends object>(resource: CachedResource<T>) {
    const { logger, settingService, state } = this._context

    if (!(await settingService.jsonConfigFileExists(resource.cachePath))) {
      return
    }

    let cached: unknown
    try {
      cached = await settingService.readFromJsonConfigFile(resource.cachePath)
    } catch (error) {
      logger.warn(`Invalid cached ${resource.name}`, error)
      await this._deleteCachedResource(resource)
      return
    }

    const result = resource.schema.safeParse(cached)

    if (!result.success) {
      logger.warn(`Invalid cached ${resource.name}`, result.error)
      await this._deleteCachedResource(resource)
      return
    }

    const cachedUpdatedAt = Date.parse(resource.getTimestamp(result.data))
    const currentUpdatedAt = Date.parse(resource.getCurrentTimestamp(state))

    if (cachedUpdatedAt < currentUpdatedAt) {
      logger.info(`Removed stale cached ${resource.name}`)
      await this._deleteCachedResource(resource)
      return
    }

    if (cachedUpdatedAt > currentUpdatedAt) {
      resource.apply(state, result.data)
    }
  }

  private async _deleteCachedResource<T extends object>(resource: CachedResource<T>) {
    const { logger, settingService } = this._context

    try {
      await settingService.deleteJsonConfigFile(resource.cachePath)
    } catch (error) {
      logger.warn(`Failed to delete cached ${resource.name}`, error)
    }
  }

  private async _updateAndSave<T extends object>(resource: CachedResource<T>) {
    const { logger, settingService, state } = this._context

    if (resource.getUpdating(state)) {
      return
    }

    resource.setUpdating(state, true)

    try {
      const data = await this._fetch(resource.remoteFile)
      const result = resource.schema.safeParse(data)

      if (!result.success) {
        logger.warn(`Invalid ${resource.name} response`, result.error)
        return
      }

      const nextTimestamp = resource.getTimestamp(result.data)
      const currentTimestamp = resource.getCurrentTimestamp(state)

      if (Date.parse(nextTimestamp) > Date.parse(currentTimestamp)) {
        resource.apply(state, result.data)
        await settingService.writeToJsonConfigFile(resource.cachePath, result.data)
        logger.info(`Updated ${resource.name}`, dayjs(nextTimestamp).format('YYYY-MM-DD HH:mm:ss'))
      } else {
        logger.info(
          `${resource.name} is up to date`,
          dayjs(currentTimestamp).format('YYYY-MM-DD HH:mm:ss')
        )
      }
    } catch (error) {
      logger.warn(`Update ${resource.name} failed`, error)
    } finally {
      resource.setUpdating(state, false)
    }
  }
}
