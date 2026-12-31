# League Akari Native Win32 x64

Internal Windows-only native bindings for League Akari.

## Build

`yarn build:native:win` (on Windows: node-gyp + Visual Studio 2022 C++ build tools + Python 3).
It rebuilds `addons/*.node` and `dist/`. The prebuilt `.node` files in `addons/` are checked in;
CI (`.github/workflows/release.yml`, Windows job) rebuilds them before packaging and falls back to the
checked-in ones if the compile fails.

## akari-tools-win64

Haru 1.6.93: the TFT window / screen-grab / click functions (tft_window.cc, added 1.6.43 for the
removed "screen click fallback") are deleted. The addon reads no screen and sends no input.
