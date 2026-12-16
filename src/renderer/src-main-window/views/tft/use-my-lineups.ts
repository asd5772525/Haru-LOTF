import {
  type DismissedState,
  type MyLineupSort,
  addDismissed,
  isDismissed,
  moveInOrder,
  normalizeSort,
  parseDismissed,
  removeDismissed,
  sortMyLineupsBy
} from '@shared/tft/my-lineups-batch'
import { decodeTeamCode, resolveTeamCode } from '@shared/tft/team-code'
import { useLocalStorage } from '@vueuse/core'
import { computed, ref, shallowRef, toRaw } from 'vue'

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

const all = shallowRef<MyLineup[]>([])
let loaded = false

/** 排序方式（我的阵容下拉框，记住上次选择）；manual = 拖动排序 */
const sortRaw = useLocalStorage<string>('haru-my-lineups-sort-v1', 'manual')
export const myLineupSort = computed<MyLineupSort>({
  get: () => normalizeSort(sortRaw.value),
  set: (v) => (sortRaw.value = v)
})
/** 拖动排序后的 id 顺序（localStorage） */
const manualOrder = useLocalStorage<string[]>('haru-my-lineups-order-v1', [])

/**
 * 全部「我的阵容」，按当前排序；阵容页按英雄选、小窗阵容列表、按手上的牌都读这一份，
 * 删除 / 清空 / 排序后各处同步变化
 */
const list = computed(() => sortMyLineupsBy(all.value, myLineupSort.value, manualOrder.value))

/** 删除 / 清空过的阵容码和文章：合集自动更新时不再加回来 */
const DISMISSED_KEY = 'haru-my-lineups-dismissed-v1'
const dismissed = ref<DismissedState>(parseDismissed(localStorage.getItem(DISMISSED_KEY)))
const saveDismissed = (s: DismissedState) => {
  dismissed.value = s
  localStorage.setItem(DISMISSED_KEY, JSON.stringify(s))
}
export const isDismissedLineup = (x: { code?: string; articleKey?: string }) =>
  isDismissed(dismissed.value, x)
/** 用户手动再加（粘贴阵容码 / 在合集里点「获取」）时撤销 */
export const undismissLineup = (x: { code?: string; articleKey?: string }) => {
  if (isDismissed(dismissed.value, x)) saveDismissed(removeDismissed(dismissed.value, x))
}

async function reload() {
  all.value = (await tx<MyLineup[]>('readonly', (s) => s.getAll())) ?? []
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

  /** 删除（记入不再自动导入） */
  const remove = async (id: string) => removeMany([id])

  /** 批量删除：dismiss=true 时记下阵容码和来源文章，合集自动更新不再加回 */
  const removeMany = async (ids: string[], dismiss = true) => {
    const set = new Set(ids)
    const items = all.value.filter((x) => set.has(x.id))
    if (dismiss && items.length) saveDismissed(addDismissed(dismissed.value, items))
    for (const x of items) await tx('readwrite', (s) => s.delete(x.id))
    if (items.length) manualOrder.value = manualOrder.value.filter((id) => !set.has(id))
    await reload()
    return items.length
  }

  /** 清空全部（已有的都记入不再自动导入） */
  const clearAll = async () => removeMany(all.value.map((x) => x.id), true)

  /** 拖动排序：切到手动排序并保存新顺序 */
  const reorder = (fromId: string, toId: string, before = true) => {
    const ids = list.value.map((x) => x.id)
    manualOrder.value = moveInOrder(ids, fromId, toId, before)
    myLineupSort.value = 'manual'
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

  /** 上移 / 下移一位（只在同为置顶或同为非置顶的阵容之间换；写进手动排序） */
  const move = async (item: MyLineup, dir: -1 | 1) => {
    const group = list.value.filter((x) => !!x.pinned === !!item.pinned)
    const i = group.findIndex((x) => x.id === item.id)
    const other = group[i + dir]
    if (i === -1 || !other) return
    reorder(item.id, other.id, dir === -1)
  }

  /** 批量删除（换合集地址时清掉旧合集导入的阵容） */
  const removeWhere = async (pred: (x: MyLineup) => boolean) =>
    removeMany(
      all.value.filter(pred).map((x) => x.id),
      false
    )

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
    removeWhere,
    removeMany,
    clearAll,
    reorder,
    sort: myLineupSort,
    dismissed
  }
}
