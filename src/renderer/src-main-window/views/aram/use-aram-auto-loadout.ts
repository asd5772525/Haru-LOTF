import { toast } from '@renderer-shared/components/haru-hints/toast'
import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { SUMMONER_SPELL_FLASH_ID } from '@shared/constants/summoner-spells'

import {
  type AutoLoadoutMemo,
  HARU_RUNE_PAGE_PREFIX,
  newMemo,
  runePageName,
  runeSignature,
  runesChangedByUser,
  spellsChangedByUser
} from './auto-loadout'

export interface AramRunes {
  primary_page_id: number
  secondary_page_id: number
  primary_rune_ids: number[]
  secondary_rune_ids: number[]
  stat_mod_ids: number[]
}

export function useAramAutoLoadout() {
  const lc = useInstance(LeagueClientRenderer)
  const lcs = useLeagueClientStore()
  const log = useInstance(LoggerRenderer)

  let memo: AutoLoadoutMemo = newMemo(null)
  let busy: Promise<void> | null = null

  const applySpells = async (ids: number[], flashPosition: 'auto' | 'd' | 'f') => {
    if (memo.spellsLocked || ids.length < 2) return null
    const sel = (await lc.api.champSelect.getMySelections()).data
    const current = [sel.spell1Id, sel.spell2Id]
    if (spellsChangedByUser(memo, current)) {
      memo.spellsLocked = true
      return null
    }
    let [a, b] = ids
    if (flashPosition !== 'auto' && (a === SUMMONER_SPELL_FLASH_ID || b === SUMMONER_SPELL_FLASH_ID)) {
      const flashFirst = flashPosition === 'd'
      if ((a === SUMMONER_SPELL_FLASH_ID) !== flashFirst) [a, b] = [b, a]
    } else if (a === current[1] || b === current[0]) {
      ;[a, b] = [b, a]
    }
    if (a === current[0] && b === current[1]) {
      memo.spells = [a, b]
      return false
    }
    await lc.api.champSelect.setSummonerSpells({ spell1Id: a, spell2Id: b })
    memo.spells = [a, b]
    return true
  }

  const applyRunes = async (runes: AramRunes, championId: number) => {
    if (memo.runesLocked) return null
    const pages = (await lc.api.perks.getPerkPages()).data
    const current = pages.find((p) => p.current) ?? null
    if (runesChangedByUser(memo, current)) {
      memo.runesLocked = true
      return null
    }
    const selectedPerkIds = [
      ...runes.primary_rune_ids,
      ...runes.secondary_rune_ids,
      ...runes.stat_mod_ids
    ]
    const name = runePageName(lcs.gameData.championName(championId))
    let page = pages.find((p) => p.isEditable && p.name.startsWith(HARU_RUNE_PAGE_PREFIX))
    if (!page) {
      const inv = (await lc.api.perks.getPerkInventory()).data
      if (!inv.canAddCustomPage) return 'full' as const
      const { data } = await lc.api.perks.postPerkPage({
        name,
        isEditable: true,
        primaryStyleId: runes.primary_page_id.toString()
      })
      page = data as any
    }
    await lc.api.perks.putPage({
      id: page!.id,
      isRecommendationOverride: false,
      isTemporary: false,
      name,
      primaryStyleId: runes.primary_page_id,
      selectedPerkIds,
      subStyleId: runes.secondary_page_id
    })
    await lc.api.perks.putCurrentPage(page!.id)
    memo.runePageId = page!.id
    memo.runeSig = runeSignature(selectedPerkIds)
    return true
  }

  /** 英雄确定后调用；同一局同一英雄只做一次 */
  const apply = (opts: {
    session: string | number | null
    championId: number
    spells?: number[] | null
    runes?: AramRunes | null
    flashPosition: 'auto' | 'd' | 'f'
    skipSpells?: boolean
    skipRunes?: boolean
  }) => {
    const run = async () => {
      if (memo.session !== opts.session) memo = newMemo(opts.session)
      if (memo.applied.includes(opts.championId)) return
      if (!opts.spells?.length && !opts.runes) return
      memo.applied.push(opts.championId)
      const done: string[] = []
      const notes: string[] = []
      if (!opts.skipSpells && opts.spells?.length) {
        try {
          const r = await applySpells(opts.spells, opts.flashPosition)
          if (r) done.push('召唤师技能')
          else if (r === null && memo.spellsLocked) notes.push('技能你改过，没动')
        } catch (e) {
          log.warn('aram-auto-loadout', 'spells failed', e)
          notes.push('技能没设上')
        }
      }
      if (!opts.skipRunes && opts.runes) {
        try {
          const r = await applyRunes(opts.runes, opts.championId)
          if (r === true) done.push('符文页')
          else if (r === 'full') notes.push('符文页已满，没新建')
          else if (r === null && memo.runesLocked) notes.push('符文你改过，没动')
        } catch (e) {
          log.warn('aram-auto-loadout', 'runes failed', e)
          notes.push('符文没设上')
        }
      }
      if (done.length || notes.length) {
        toast({
          kind: done.length ? 'success' : 'info',
          key: 'aram-loadout',
          title: done.length
            ? `已为${lcs.gameData.championName(opts.championId)}换上${done.join('和')}`
            : '没有自动换符文 / 技能',
          sub: notes.join('；') || 'OP.GG 大乱斗推荐 · 手动改过的不会再被覆盖'
        })
      }
    }
    busy = (busy ?? Promise.resolve()).then(run, run)
    return busy
  }

  return { apply }
}
