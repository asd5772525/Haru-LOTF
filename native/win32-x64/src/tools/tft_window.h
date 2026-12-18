#ifndef LEAGUE_AKARI_NATIVE_TFT_WINDOW_H
#define LEAGUE_AKARI_NATIVE_TFT_WINDOW_H

// Haru 1.6.43: TFT "screen click fallback" Windows helpers (moved out of a resident
// PowerShell + Add-Type C# helper). All coordinates are physical pixels: every call
// switches its own thread to Per-Monitor DPI Aware v2 before touching window geometry.

#include <napi.h>

// findTftWindow(processNames: string[]): Promise<TftFindResult>
Napi::Value FindTftWindowNode(const Napi::CallbackInfo& info);
// verifyTftWindow(hwnd, pid, rect): boolean
Napi::Value VerifyTftWindowNode(const Napi::CallbackInfo& info);
// grabTftRegion({ hwnd, pid, mode, rect, area }): Promise<TftGrabResult>
Napi::Value GrabTftRegionNode(const Napi::CallbackInfo& info);
// clickTftWindow({ hwnd, pid, x, y, rect }): Promise<TftClickResult>
Napi::Value ClickTftWindowNode(const Napi::CallbackInfo& info);

#endif // LEAGUE_AKARI_NATIVE_TFT_WINDOW_H
