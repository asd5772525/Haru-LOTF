import { reactive } from 'vue'

/** 设置页里「高级」折叠组的展开状态（搜索跳到折叠里的设置时自动展开） */
export const settingsNav = reactive({
  openAdvanced: new Set<string>()
})

export function setAdvancedOpen(id: string, open: boolean) {
  if (open) settingsNav.openAdvanced.add(id)
  else settingsNav.openAdvanced.delete(id)
}

/** 滚到某条设置并闪一下（行上有 data-sid） */
export function flashSetting(root: ParentNode | null | undefined, id: string) {
  const el = root?.querySelector<HTMLElement>(`[data-sid="${CSS.escape(id)}"]`)
  if (!el) return false
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.classList.remove('settings-flash')
  void el.offsetWidth
  el.classList.add('settings-flash')
  setTimeout(() => el.classList.remove('settings-flash'), 1600)
  return true
}
