import { decodeTeamCode, resolveTeamCode } from '@shared/tft/team-code'
import { shallowRef, toRaw } from 'vue'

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
  /** 置顶 */
  pinned?: boolean
  /** 手动排序的位置，越小越靠前；没调过就是添加时间（默认按添加顺序） */
  order?: number
  /** 从哪个合集导入的（合集文章的 key），换合集地址时按它批量清掉 */
  source?: string
  /** 来源文章的 key，用来判断合集里哪篇已经加过 */
  articleKey?: string
  /** 来源档位，如「S级」 */
  tier?: string
  /** 公众号文章导入：公众号名、文章地址、发布时间（ms） */
  author?: string
  articleUrl?: string
  publishedAt?: number
}

/** IndexedDB 不能存 Vue 的响应式代理（报 could not be cloned），存之前转成普通对象 */
const plain = (x: MyLineup): MyLineup => JSON.parse(JSON.stringify(toRaw(x)))

const orderOf = (x: MyLineup) => x.order ?? x.createdAt

/** 置顶的在前，然后按手动顺序 / 添加顺序 */
export function sortMyLineups(all: MyLineup[]) {
  return [...all].sort(
    (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || orderOf(a) - orderOf(b)
  )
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
  list.value = sortMyLineups(all)
  loaded = true
}

/** 图片压缩：最长边 1600px，JPEG 0.85 */
/** data: URL 转 Blob（不用 fetch，CSP 的 connect-src 不放行 data:） */
export function dataUrlToBlob(dataUrl: string) {
  const [head, b64] = dataUrl.split(',')
  const type = /data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg'
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type })
}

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

  const save = async (
    item: Pick<MyLineup, 'name' | 'code' | 'images'> &
      Partial<
        Pick<MyLineup, 'id' | 'source' | 'articleKey' | 'tier' | 'author' | 'articleUrl' | 'publishedAt'>
      >
  ) => {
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
      usedAt: old?.usedAt,
      pinned: old?.pinned,
      order: old?.order,
      source: item.source ?? old?.source,
      articleKey: item.articleKey ?? old?.articleKey,
      tier: item.tier ?? old?.tier,
      author: item.author ?? old?.author,
      articleUrl: item.articleUrl ?? old?.articleUrl,
      publishedAt: item.publishedAt ?? old?.publishedAt
    }
    await tx('readwrite', (s) => s.put(plain(record)))
    await reload()
    return record
  }

  const remove = async (id: string) => {
    await tx('readwrite', (s) => s.delete(id))
    await reload()
  }

  const markUsed = async (item: MyLineup) => {
    await tx('readwrite', (s) => s.put(plain({ ...item, usedAt: Date.now() })))
    await reload()
  }

  const put = (item: MyLineup) =>
    tx('readwrite', (s) => s.put(plain(item)))

  const togglePin = async (item: MyLineup) => {
    await put({ ...item, pinned: !item.pinned })
    await reload()
  }

  /** 上移 / 下移一位（只在同为置顶或同为非置顶的阵容之间换） */
  const move = async (item: MyLineup, dir: -1 | 1) => {
    const group = list.value.filter((x) => !!x.pinned === !!item.pinned)
    const i = group.findIndex((x) => x.id === item.id)
    const other = group[i + dir]
    if (i === -1 || !other) return
    // 先把整组顺序写实，再交换，避免 createdAt 相同或 order 缺失时换不动
    const orders = group.map((_, k) => k)
    ;[orders[i], orders[i + dir]] = [orders[i + dir], orders[i]]
    for (let k = 0; k < group.length; k++) {
      if (orderOf(group[k]) !== orders[k]) await put({ ...group[k], order: orders[k] })
    }
    await reload()
  }

  /** 批量删除（换合集地址时清掉旧合集导入的阵容） */
  const removeWhere = async (pred: (x: MyLineup) => boolean) => {
    const ids = list.value.filter(pred).map((x) => x.id)
    for (const id of ids) await tx('readwrite', (s) => s.delete(id))
    await reload()
    return ids.length
  }

  /** 连接客户端后补全之前没解析出的英雄 */
  const backfillHeroes = async () => {
    if (!teamPlanner.value) return
    for (const item of list.value) {
      if (item.heroIds.length) continue
      const heroIds = decodeHeroes(item.code)
      if (heroIds.length) {
        await tx('readwrite', (s) => s.put(plain({ ...item, heroIds })))
      }
    }
    await reload()
  }

  return {
    list,
    ensureLoaded,
    save,
    remove,
    markUsed,
    backfillHeroes,
    decodeHeroes,
    togglePin,
    move,
    removeWhere
  }
}
