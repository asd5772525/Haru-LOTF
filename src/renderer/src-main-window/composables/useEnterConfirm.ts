import { useEventListener } from '@vueuse/core'

/**
 * 弹窗里按 Enter = 点「确定」：
 * - naive 的 dialog：点它的 primary 主按钮（warning / error 类的危险确认不接管）
 * - 自己写的确认弹窗：给确定按钮加 data-enter-confirm
 * 焦点在多行输入框、按钮、链接上时不接管（让它们自己处理回车）；Esc 由 naive 自带（closeOnEsc）。
 */
export function pickEnterConfirmTarget(root: ParentNode): HTMLElement | null {
  const modals = Array.from(root.querySelectorAll<HTMLElement>('.n-modal'))
  const top = modals[modals.length - 1]
  if (!top) return null
  const explicit = top.querySelector<HTMLElement>('[data-enter-confirm]')
  const btn =
    explicit ??
    (top.classList.contains('n-dialog')
      ? // 只接管主按钮（primary）；警告 / 危险类（卸载、导入覆盖、关硬件加速）必须用鼠标点，避免误触
        top.querySelector<HTMLElement>('.n-dialog__action .n-button--primary-type')
      : null)
  if (!btn || btn.hasAttribute('disabled') || btn.classList.contains('n-button--disabled'))
    return null
  return btn
}

export function useEnterConfirm() {
  useEventListener(window, 'keydown', (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.isComposing || e.repeat || e.defaultPrevented) return
    const t = e.target as HTMLElement | null
    if (
      t &&
      (t.tagName === 'TEXTAREA' ||
        t.tagName === 'BUTTON' ||
        t.tagName === 'A' ||
        t.isContentEditable)
    )
      return
    const btn = pickEnterConfirmTarget(document)
    if (!btn) return
    e.preventDefault()
    btn.click()
  })
}
