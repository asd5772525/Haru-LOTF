import { decodeTeamCode, resolveTeamCode } from '@shared/tft/team-code'
import { shallowRef } from 'vue'

import { useTftData } from './use-tft-data'

/**
 * 我的阵容：用户自己收集的阵容码 + 可选截图。
 * 存在渲染进程的 IndexedDB（本机，容量足够放图片，不占安装包体积）。
 */

export interface MyLineup {
  id: string
  name: string
  code: string
  /** 压缩后的 JPEG data URL */
  images: string[]
  /** 解析出的英雄 ID（客户端 character_id），用于按棋子推荐；未连接客户端时可能为空 */
  heroIds: string[]
  createdAt: number
  usedAt?: number
}

const DB_NAME = 'haru-lotf'
const STORE = 'my-lineups'

let dbPromise: Promise<IDBDatabase> | null = null
function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) {
          req.result.createObjectStore(STORE, { keyPath: 'id' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }
  return dbPromise
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDb()
  return new Promise<T>((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

const list = shallowRef<MyLineup[]>([])
let loaded = false

async function reload() {
  const all = (await tx<MyLineup[]>('readonly', (s) => s.getAll())) ?? []
  list.value = all.sort((a, b) => (b.usedAt ?? b.createdAt) - (a.usedAt ?? a.createdAt))
  loaded = true
}

/** 图片压缩：最长边 1600px，JPEG 0.85 */
export async function compressImage(file: Blob, maxSide = 1600, quality = 0.85) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', quality)
}

export function useMyLineups() {
  const { teamPlanner } = useTftData()

  const ensureLoaded = async () => {
    if (!loaded) await reload()
  }

  const decodeHeroes = (code: string) => {
    if (!teamPlanner.value) return []
    try {
      return resolveTeamCode(code, teamPlanner.value).champions.map((c) => c.character_id)
    } catch {
      return []
    }
  }

  const save = async (item: Omit<MyLineup, 'id' | 'createdAt' | 'heroIds'> & { id?: string }) => {
    decodeTeamCode(item.code) // 格式不对直接抛错
    const old = item.id ? list.value.find((x) => x.id === item.id) : undefined
    const heroIds = decodeHeroes(item.code)
    const record: MyLineup = {
      id: item.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: item.name.trim() || '未命名阵容',
      code: item.code.trim(),
      images: [...item.images],
      heroIds: heroIds.length ? heroIds : (old?.heroIds ?? []),
      createdAt: old?.createdAt ?? Date.now(),
      usedAt: old?.usedAt
    }
    await tx('readwrite', (s) => s.put(record))
    await reload()
    return record
  }

  const remove = async (id: string) => {
    await tx('readwrite', (s) => s.delete(id))
    await reload()
  }

  const markUsed = async (item: MyLineup) => {
    await tx('readwrite', (s) => s.put({ ...item, images: [...item.images], usedAt: Date.now() }))
    await reload()
  }

  /** 连接客户端后补全之前没解析出的英雄 */
  const backfillHeroes = async () => {
    if (!teamPlanner.value) return
    for (const item of list.value) {
      if (item.heroIds.length) continue
      const heroIds = decodeHeroes(item.code)
      if (heroIds.length) {
        await tx('readwrite', (s) => s.put({ ...item, images: [...item.images], heroIds }))
      }
    }
    await reload()
  }

  return { list, ensureLoaded, save, remove, markUsed, backfillHeroes, decodeHeroes }
}
