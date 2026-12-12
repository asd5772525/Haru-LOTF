/**
 * Akari 快捷键写法（LeftShift+LeftAlt+T）→ Electron 加速键（Shift+Alt+T）
 * 只在没有原生键盘钩子（非管理员）时作为后备使用；转换不了时返回 null
 */
export function shortcutIdToAccelerator(shortcutId: string): string | null {
  const map: Record<string, string> = {
    LeftShift: 'Shift',
    RightShift: 'Shift',
    Shift: 'Shift',
    LeftControl: 'Control',
    RightControl: 'Control',
    Control: 'Control',
    LeftAlt: 'Alt',
    RightAlt: 'Alt',
    Alt: 'Alt',
    LeftMeta: 'Super',
    RightMeta: 'Super',
    Space: 'Space',
    Enter: 'Enter',
    Tab: 'Tab',
    Escape: 'Escape',
    Backspace: 'Backspace',
    Delete: 'Delete',
    Insert: 'Insert',
    Home: 'Home',
    End: 'End',
    PageUp: 'PageUp',
    PageDown: 'PageDown',
    UpArrow: 'Up',
    DownArrow: 'Down',
    LeftArrow: 'Left',
    RightArrow: 'Right',
    Backtick: '`',
    Minus: '-',
    Equals: '=',
    Comma: ',',
    Dot: '.',
    ForwardSlash: '/',
    Semicolon: ';',
    Quote: "'",
    OpenBracket: '[',
    CloseBracket: ']',
    Backslash: '\\'
  }
  const parts: string[] = []
  for (const k of shortcutId.split('+')) {
    if (/^[A-Z0-9]$/.test(k) || /^F([1-9]|1[0-2])$/.test(k)) parts.push(k)
    else if (/^Numpad\d$/.test(k)) parts.push(`num${k.slice(6)}`)
    else if (map[k]) parts.push(map[k])
    else return null
  }
  const uniq = [...new Set(parts)]
  const mods = new Set(['Shift', 'Control', 'Alt', 'Super'])
  // 必须恰好有一个非修饰键
  if (uniq.filter((p) => !mods.has(p)).length !== 1) return null
  return uniq.join('+')
}
