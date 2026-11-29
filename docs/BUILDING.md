# Building the engine

The webOS app uses `game.js` and `game.wasm` from
[homm3-engine](https://github.com/dbarbashov/homm3-engine). Use the engine revision
pinned in `homm3-web/engine.lock.json` (tested: `64cc11f4c70c1d5f1abb71effb7889db0d826872`)
and the Emscripten version pinned in `homm3-engine/port/toolchain.lock.json`
(tested: 6.0.13).

```sh
git clone https://github.com/dbarbashov/homm3-web.git
git clone https://github.com/dbarbashov/homm3-engine.git
git -C homm3-engine checkout 64cc11f4c70c1d5f1abb71effb7889db0d826872
```

On Linux or macOS follow the homm3-web README (`python3 scripts/setup-port.py`,
`npm run build`).

## Windows

Upstream does not test Windows builds. This worked with Git Bash, Python 3 and
Visual Studio 2022 installed:

1. CMake and Ninja from PyPI:

   ```sh
   python -m pip install --target buildtools cmake ninja
   # cmake: buildtools/cmake/data/bin/cmake.exe, ninja: buildtools/bin/ninja.exe
   ```

2. Emscripten into `homm3-engine/.local/emsdk`:

   ```sh
   git clone https://github.com/emscripten-core/emsdk.git homm3-engine/.local/emsdk
   git -C homm3-engine/.local/emsdk checkout d7b4130688bfa348392b921ab04015aa15c4f154
   homm3-engine/.local/emsdk/emsdk.bat install 6.0.13
   homm3-engine/.local/emsdk/emsdk.bat activate 6.0.13
   ```

3. FFmpeg (Bink/Smacker decoders only). `scripts/build-video.py` cannot run the
   `configure` shell script on Windows, so run it from Git Bash. Two differences
   from the script: `TMPDIR` must be a POSIX path, and `--host-cc=clang` is needed
   because Windows has no `cc`. `make` from MSYS2 works.

   ```sh
   cd homm3-engine
   R=$(pwd)
   # download ffmpeg-8.0.3.tar.xz into .local/, check its SHA-256 against build-video.py, extract it
   mkdir -p build/ffmpeg-web build/fftmp && cd build/ffmpeg-web
   export TMPDIR="$R/build/fftmp"
   export PATH="$R/.local/emsdk/upstream/emscripten:$R/.local/emsdk/upstream/bin:$PATH"
   "$R/.local/ffmpeg-8.0.3/configure" --prefix="$R/build/ffmpeg-web/install" \
     --disable-autodetect --disable-everything --disable-programs --disable-doc \
     --disable-network --disable-avdevice --disable-avfilter --disable-asm \
     --disable-shared --enable-static --enable-small --enable-avcodec \
     --enable-avformat --enable-avutil --enable-swscale --enable-swresample \
     --enable-decoder=bink,smacker,binkaudio_dct,binkaudio_rdft,smackaud,pcm_s16le,pcm_u8 \
     --enable-demuxer=bink,smacker --enable-protocol=file --disable-pthreads \
     --disable-w32threads --disable-os2threads --target-os=none --arch=wasm32 \
     --enable-cross-compile --cc=emcc --cxx=em++ --ar=emar --ranlib=emranlib \
     --nm=llvm-nm --extra-cflags=-O2 --disable-runtime-cpudetect \
     --disable-inline-asm --host-cc=clang
   make -j8 && make install
   printf 8.0.3 > install/version.txt   # lets build-video.py skip the rebuild
   ```

4. The engine itself:

   ```sh
   cd homm3-engine
   cmake -G Ninja -S . -B build/client-cmake -DCMAKE_BUILD_TYPE=Release \
     -DCMAKE_TOOLCHAIN_FILE="$PWD/.local/emsdk/upstream/emscripten/cmake/Modules/Platform/Emscripten.cmake" \
     -DHOMM3_WEB_OUTPUT="$PWD/build/client-cmake/artifacts" \
     -DCMAKE_MAKE_PROGRAM=/path/to/buildtools/bin/ninja.exe
   cmake --build build/client-cmake -j 8
   ```

   The result is `build/client-cmake/artifacts/game.js` and `game.wasm` (~7.8 MB).

## Testing on the TV

The app can be inspected with `ares-inspect -d YOUR_TV -a com.local.heroes3`.
The engine logs `{"ready":true,...,"screen":"main"}` to the console when the
main menu is up.
