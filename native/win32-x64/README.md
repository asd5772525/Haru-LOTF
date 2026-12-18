# League Akari Native Win32 x64

Internal Windows-only native bindings for League Akari.

## Build

`yarn build:native:win` (on Windows: node-gyp + Visual Studio 2022 C++ build tools + Python 3).
It rebuilds `addons/*.node` and `dist/`. The prebuilt `.node` files in `addons/` are checked in;
CI (`.github/workflows/release.yml`, Windows job) rebuilds them before packaging and falls back to the
checked-in ones if the compile fails.

## akari-tools-win64: TFT window functions (Haru 1.6.43)

`src/tools/tft_window.cc` — used by the TFT "screen click fallback" (replaces a resident PowerShell
helper). All run on the libuv thread pool and return plain objects (`{ ok: false, error }` on failure):

- `findTftWindow(names)` → window facts for the 1.6.41 guard: exe name, Authenticode validity
  (WinVerifyTrust, no network) + signer display name, window class, owned / visible / cloaked /
  iconic / foreground, DWM bounds, client rect, DPI, candidate count.
- `verifyTftWindow(hwnd, pid, rect)` → same window, same process / class / bounds, still visible.
- `grabTftRegion({ hwnd, pid, mode, rect, area })` → BGRA buffer of only `area`:
  `window` = PrintWindow(PW_RENDERFULLCONTENT), `screen` = BitBlt while TFT is foreground and uncovered.
- `clickTftWindow({ hwnd, pid, x, y, rect })` → one left click via SendInput (mouse_event fallback),
  cursor and foreground window restored afterwards.

Older prebuilt binaries lack these; `tools.hasTftWindowApi()` / `tools.getTftWindowApi()` let callers
disable the feature instead of crashing.
