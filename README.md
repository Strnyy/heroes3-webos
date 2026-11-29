# Heroes III for LG webOS TV

Play **Heroes of Might and Magic III: Complete** natively on an LG webOS TV, from a
locally installed app, with the Magic Remote. No streaming, no PC running during play.

This repository is only a thin webOS wrapper. The game itself runs on
[homm3-engine](https://github.com/dbarbashov/homm3-engine), a portable C++ engine
reconstructed from the original game and compiled to single-threaded WebAssembly.
**No game files are included.** You need your own copy of Heroes III Complete
(e.g. from GOG); the build script copies its data into a private IPK for your TV.

## Status

Tested on an LG 75QNED80T6A (webOS 24, Chromium 120, 1.25 GB RAM):

| Works on the TV | Not verified yet |
|---|---|
| Start to main menu in ~7 s | Magic Remote colour keys |
| Scenario selection, adventure map (~10 s) | Playing through a campaign (selection works in a desktop browser) |
| Computer players' turns (3 AI, under 5 s) | Hot Seat |
| Save, app restart, load | Videos (not packaged, see below) |
| Sound effects and music | |
| Magic Remote pointer, clicks, long OK (info popups), Back | |
| Battles and towns | |

Memory use of the app process stays around 120–190 MB, so it fits comfortably
within what webOS allows a web app.

## Why not VCMI or an emulator?

- **x86 emulation (BoxedWine + Wine in WebAssembly)** reaches the main menu after
  ~4 minutes and gets killed by webOS for using too much memory.
- **VCMI in WebAssembly** needs threads, i.e. `SharedArrayBuffer`. The webOS 24
  web app runtime never grants cross-origin isolation, not even on `localhost`
  with COOP/COEP headers served by a local JS service, so threads are unavailable.
- **homm3-engine** is single-threaded (Asyncify) and uses JavaScript exceptions,
  which the TV's Chromium 120 supports.

## How it works

- `app/boot.js` mounts the game archives into the Emscripten file system as lazy
  read-only files. Blocks are read on demand with synchronous ranged XHR straight
  from the app package, so the ~230 MB of LOD archives are never copied into RAM
  (the TV only allows ~150 MB of app storage and a few hundred MB of memory).
- Saves live in IndexedDB (`/runtime/games`) and survive app restarts.
- `app/remote.js` maps the Magic Remote: pointer = mouse, short OK = click,
  long OK (> 0.5 s) = right button (info popups), Back = Escape,
  red/green/yellow/blue = end turn / next hero / kingdom overview / spell book.
- `music.js` and `sfx.js` come from [homm3-web](https://github.com/dbarbashov/homm3-web)
  at build time; the music cache is reduced to one decoded track.

## Build

You need: Python 3.11+, Node.js 22+, the [webOS CLI](https://webostv.developer.lge.com/develop/tools/cli-installation)
(`ares-*`), a TV in Developer Mode, and Heroes III Complete installed on your PC.

1. Build the engine (`game.js`, `game.wasm`) from `homm3-engine` at the revision
   pinned by `homm3-web/engine.lock.json`. See [docs/BUILDING.md](docs/BUILDING.md)
   (includes notes for Windows).
2. Package the app with your game data:

   ```sh
   python tools/build.py --game "C:/Games/HoMM 3 Complete" \
       --engine ../homm3-engine/build/client-cmake/artifacts \
       --web ../homm3-web/web/port --stage stage --ipk-out dist
   ```

   The IPK is about 350 MB (archives, sounds, maps and music; `VIDEO.VID` is left
   out to save TV storage, so campaign videos are skipped).
3. Install. A regular `ares-install` needs a second copy of the IPK on the TV's
   internal storage; `tools/install-large.cjs` stages the transfer in `/tmp` instead:

   ```sh
   node tools/install-large.cjs -d YOUR_TV dist/com.local.heroes3_0.2.0_all.ipk
   ares-launch -d YOUR_TV com.local.heroes3
   ```

## Legal

Heroes of Might and Magic is a trademark of its respective owners; this project is
not affiliated with or endorsed by them. Do not publish IPKs or stages: they contain
copyrighted game data from your installation. This repository contains only original
wrapper code (MIT, see [LICENSE](LICENSE)); see [THIRD_PARTY.md](THIRD_PARTY.md) for
the components used at build time.
