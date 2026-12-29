/**
 * 统一悬停提示（深底金边）：替换系统自带的 title 提示框。
 * 停 400ms 出现，0.15s 淡入，鼠标移开立即消失。全局只有一个提示框 DOM。
 *
 * 用法：`<button v-tip="'打开小窗'">`、`v-tip="{ title, body, kbd }"`。
 * 字符串里第一行是标题，其余是说明。
 */
import type { Directive } from 'vue'

export type TipValue =
  | string
  | null
  | undefined
  | false
  | { title?: string; body?: string; kbd?: string; placement?: 'top' | 'bottom' }

const DELAY = 400
const STYLE_ID = 'haru-tip-style'

const CSS = `
.haru-tip{position:fixed;z-index:10000;max-width:300px;padding:9px 12px;border-radius:10px;
background:linear-gradient(180deg,rgba(28,25,18,.98),rgba(16,15,13,.98));border:1px solid rgba(200, 170, 110,.35);
box-shadow:0 12px 40px rgba(0,0,0,.6);color:#ece6d6;font-size:12px;line-height:1.6;pointer-events:none;
opacity:0;transition:opacity .15s ease;white-space:normal;word-break:normal;overflow-wrap:anywhere}
.haru-tip.is-show{opacity:1}
.haru-tip__t{display:flex;align-items:center;gap:8px;font-weight:800;color:#f4dc8c;font-size:13px;white-space:nowrap}
.haru-tip__t span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.haru-tip__k{font-family:monospace;font-size:11px;font-weight:400;padding:0 6px;border-radius:4px;border:1px solid rgba(200, 170, 110,.35);background:rgba(200, 170, 110,.08);color:#f1dc9a}
.haru-tip__b{color:#cfc8b4;white-space:pre-line}
.haru-tip__t+.haru-tip__b{margin-top:4px}
.haru-tip__a{position:absolute;width:10px;height:10px;transform:rotate(45deg);background:#1c1912;border:1px solid rgba(200, 170, 110,.35)}
.haru-tip.is-bottom .haru-tip__a{top:-6px;border-right:0;border-bottom:0}
.haru-tip.is-top .haru-tip__a{bottom:-6px;border-left:0;border-top:0;background:#100f0d}
`

let el: HTMLDivElement | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let owner: HTMLElement | null = null

function ensureEl() {
  if (el) return el
  if (!document.getElementById(STYLE_ID)) {
    const s = document.createElement('style')
    s.id = STYLE_ID
    s.textContent = CSS
    document.head.appendChild(s)
  }
  el = document.createElement('div')
  el.className = 'haru-tip'
  el.setAttribute('role', 'tooltip')
  document.body.appendChild(el)
  return el
}

export function normalizeTip(v: TipValue): { title?: string; body?: string; kbd?: string; placement?: 'top' | 'bottom' } | null {
  if (!v) return null
  if (typeof v === 'string') {
    const [first, ...rest] = v.split('\n')
    const body = rest.join('\n').trim()
    return body ? { title: first, body } : { body: first }
  }
  if (!v.title && !v.body) return null
  return v
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
}

function show(target: HTMLElement) {
  const tip = normalizeTip((target as any).__haruTip)
  if (!tip) return
  const box = ensureEl()
  box.innerHTML =
    '<i class="haru-tip__a"></i>' +
    (tip.title || tip.kbd
      ? `<div class="haru-tip__t"><span>${esc(tip.title ?? '')}</span>${tip.kbd ? `<b class="haru-tip__k">${esc(tip.kbd)}</b>` : ''}</div>`
      : '') +
    (tip.body ? `<div class="haru-tip__b">${esc(tip.body)}</div>` : '')
  box.style.left = '0px'
  box.style.top = '0px'
  box.classList.remove('is-show', 'is-top', 'is-bottom')
  const r = target.getBoundingClientRect()
  const b = box.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  let placement = tip.placement ?? (r.top > vh / 2 ? 'top' : 'bottom')
  let top = placement === 'bottom' ? r.bottom + 8 : r.top - b.height - 8
  if (top < 4) {
    placement = 'bottom'
    top = r.bottom + 8
  } else if (top + b.height > vh - 4) {
    placement = 'top'
    top = Math.max(4, r.top - b.height - 8)
  }
  const center = r.left + r.width / 2
  const left = Math.min(Math.max(6, center - b.width / 2), vw - b.width - 6)
  box.style.left = `${left}px`
  box.style.top = `${top}px`
  const arrow = box.firstElementChild as HTMLElement
  arrow.style.left = `${Math.min(Math.max(10, center - left - 5), b.width - 20)}px`
  box.classList.add(placement === 'top' ? 'is-top' : 'is-bottom')
  requestAnimationFrame(() => box.classList.add('is-show'))
}

export function hideTip() {
  if (timer) clearTimeout(timer)
  timer = null
  owner = null
  el?.classList.remove('is-show')
}

function onEnter(e: Event) {
  const t = e.currentTarget as HTMLElement
  if (timer) clearTimeout(timer)
  owner = t
  timer = setTimeout(() => {
    if (owner === t && t.isConnected) show(t)
  }, DELAY)
}

export const vTip: Directive<HTMLElement, TipValue> = {
  mounted(node, binding) {
    ;(node as any).__haruTip = binding.value
    node.addEventListener('mouseenter', onEnter)
    node.addEventListener('mouseleave', hideTip)
    node.addEventListener('mousedown', hideTip)
  },
  updated(node, binding) {
    ;(node as any).__haruTip = binding.value
    if (owner === node && el?.classList.contains('is-show')) show(node)
  },
  beforeUnmount(node) {
    node.removeEventListener('mouseenter', onEnter)
    node.removeEventListener('mouseleave', hideTip)
    node.removeEventListener('mousedown', hideTip)
    if (owner === node) hideTip()
  }
}
