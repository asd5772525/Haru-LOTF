import { describe, expect, it } from 'vitest'

import {
  type TftWindowFacts,
  assessTftWindow,
  captureModes,
  roiToScreen,
  sameTftWindow
} from './tft-window-guard'

const NAMES = ['TFTTencentClient-Win64-Shipping', 'TFTClient-Win64-Shipping', 'TFT']

function facts(p: Partial<TftWindowFacts> = {}): TftWindowFacts {
  return {
    hwnd: 1001,
    pid: 4242,
    name: 'TFTClient-Win64-Shipping',
    exe: 'TFTClient-Win64-Shipping.exe',
    pathOk: true,
    signed: true,
    signer: 'Riot Games, Inc.',
    cls: 'UnrealWindow',
    owned: false,
    visible: true,
    cloaked: false,
    iconic: false,
    foreground: false,
    rect: { left: 0, top: 0, width: 1920, height: 1080 },
    client: { left: 0, top: 0, width: 1920, height: 1080 },
    dpi: 96,
    count: 1,
    ...p
  }
}

describe('assessTftWindow', () => {
  it('正常的 Riot / 腾讯客户端通过', () => {
    expect(assessTftWindow(facts(), NAMES)).toEqual({ ok: true, problems: [] })
    expect(
      assessTftWindow(
        facts({
          name: 'TFTTencentClient-Win64-Shipping',
          exe: 'TFTTencentClient-Win64-Shipping.exe',
          signer: 'Tencent Technology(Shenzhen) Company Limited',
          rect: { left: 100, top: 80, width: 1282, height: 752 },
          client: { left: 101, top: 111, width: 1280, height: 720 }
        }),
        NAMES
      ).ok
    ).toBe(true)
    // 进程名大小写不同
    expect(assessTftWindow(facts({ name: 'tft', exe: 'TFT.exe' }), NAMES).ok).toBe(true)
  })

  it.each([
    ['没有签名', { signed: false }, /数字签名/],
    ['别的签名者', { signer: 'Evil Corp' }, /不是 Riot/],
    ['窗口类不对（比如浏览器标题里有“云顶之弈”）', { cls: 'Chrome_WidgetWin_1' }, /窗口类/],
    ['进程名不在列表', { name: 'chrome', exe: 'chrome.exe' }, /进程名/],
    ['可执行文件名和进程名不一致', { exe: 'other.exe' }, /对不上/],
    ['查不到路径', { pathOk: false, exe: '' }, /路径/],
    ['有所有者（对话框 / 工具窗口）', { owned: true }, /顶层/],
    ['cloaked', { cloaked: true }, /隐藏/],
    ['不可见', { visible: false }, /不可见/],
    ['多个候选', { count: 2 }, /2 个候选/],
    [
      '太小',
      {
        client: { left: 0, top: 0, width: 400, height: 300 },
        rect: { left: 0, top: 0, width: 400, height: 300 }
      },
      /太小/
    ],
    [
      '宽高比奇怪',
      {
        client: { left: 0, top: 0, width: 3000, height: 700 },
        rect: { left: 0, top: 0, width: 3000, height: 700 }
      },
      /宽高比/
    ],
    [
      '竖屏',
      {
        client: { left: 0, top: 0, width: 1080, height: 1920 },
        rect: { left: 0, top: 0, width: 1080, height: 1920 }
      },
      /宽高比/
    ]
  ] as const)('%s → 不通过', (_name, patch, re) => {
    const a = assessTftWindow(facts(patch as Partial<TftWindowFacts>), NAMES)
    expect(a.ok).toBe(false)
    expect(a.problems.join('；')).toMatch(re)
  })

  it('最小化时不检查尺寸（由调用方按最小化处理）', () => {
    expect(
      assessTftWindow(
        facts({ iconic: true, client: { left: 0, top: 0, width: 0, height: 0 } }),
        NAMES
      ).ok
    ).toBe(true)
  })
})

describe('sameTftWindow / captureModes / roiToScreen', () => {
  it('hwnd、进程、位置大小都一样才算同一个窗口', () => {
    const a = facts()
    expect(sameTftWindow(a, facts())).toBe(true)
    expect(sameTftWindow(a, null)).toBe(false)
    expect(sameTftWindow(a, facts({ hwnd: 7 }))).toBe(false)
    expect(sameTftWindow(a, facts({ pid: 7 }))).toBe(false)
    expect(sameTftWindow(a, facts({ rect: { left: 1, top: 0, width: 1920, height: 1080 } }))).toBe(
      false
    )
    expect(sameTftWindow(a, facts({ iconic: true }))).toBe(false)
  })

  it('不在前台时不从屏幕拷（会拷到别的程序）', () => {
    expect(captureModes({ foreground: false })).toEqual(['window', 'thumbnail'])
    expect(captureModes({ foreground: true })).toEqual(['window', 'screen', 'thumbnail'])
  })

  it('识别区域换算到屏幕坐标', () => {
    expect(
      roiToScreen(
        { left: 100, top: 50, width: 1920, height: 1080 },
        { x: 480, y: 410, width: 960, height: 583 }
      )
    ).toEqual({ left: 580, top: 460, width: 960, height: 583 })
  })
})
