# Third-party components

Nothing below is vendored in this repository; the build uses them from your own
checkouts and installation.

| Component | Use | License |
|---|---|---|
| [homm3-engine](https://github.com/dbarbashov/homm3-engine) | Game engine compiled to `game.js`/`game.wasm` | MIT; reconstructed source from [homm3-decomp](https://github.com/sushi-shi/homm3-decomp) under CC0 1.0 |
| [homm3-web](https://github.com/dbarbashov/homm3-web) | `music.js` and `sfx.js` copied into the app at build time | MIT |
| [FFmpeg](https://ffmpeg.org/) 8.0.3 | Bink/Smacker decoders linked into `game.wasm` | LGPL 2.1 or later |
| [Emscripten](https://emscripten.org/) / SDL2 / zlib | Toolchain and runtime libraries in `game.js`/`game.wasm` | MIT/UIUC, zlib |
| Heroes of Might and Magic III Complete | Game data (archives, maps, music) | Proprietary; supplied by the user, never distributed |

If you distribute a built `game.wasm`, follow the FFmpeg LGPL and homm3-engine
notices (see `homm3-engine/THIRD_PARTY.md`). Never distribute IPKs or stages that
contain game data.
