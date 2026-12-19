# ninja-gaiden-frontend - Ninja Gaiden web frontend (native port shell)

Plays the statically recompiled Ninja Gaiden engine (ng-recomp pilot TU:
banks 3-7 lift output + runtime wrapper over the shared nes-core hardware
model) in any modern browser. Native port, NOT an emulator: there is no
6502 CPU and no PPU/APU emulation on the wasm path - the lifted C IS the
game logic; this repo is its platform layer (frame timing in, WebGL video
out, WebAudio audio out, keyboard/touch/gamepad input in) plus a
ROM-supplied asset pack the engine runs off. A bundled Mesen core is
included as an alternate engine (selectable in Settings) that runs the
user ROM directly, for accuracy cross-checks.

This repo is the standalone Ninja Gaiden fork of the former multi-game
frontend (Blaster Master / Fester's Quest / Journey to Silius / Castlevania II
were stripped; see git history - baseline commit is the fork as received).

- You supply your own Ninja Gaiden NES ROM locally (file picker /
  drag-drop). Nothing copyrighted ships in this repo or the pack cache
  except what your ROM provided at extract time in your own browser.
  Layout expected: 8x16KB PRG + 16x8KB CHR, mapper 1 (MMC1), headered or
  headerless. Unknown dumps warn but may attempt extraction.
- The same build runs on desktop and mobile browsers, as an installable
  PWA, and inside the Android WebView APK.

## Features

### Play

- Full game executing as compiled game code in WebAssembly (primary), or
  under the bundled Mesen core (alternate engine setting).
- Video: WebGL renderer, 256x240 guest framebuffer, CRT overscan view,
  scale modes (integer / fit / fill / stretch), nearest/bilinear filter,
  fullscreen. Hardware-faithful 8-sprites-per-scanline limit included.
- Audio: live NES APU event stream rendered to WebAudio (no samples).
- Input: keyboard, touch controls, and Bluetooth controllers.
- Saves: replay pad-log slots in IndexedDB (exact by determinism),
  battery-backed WRAM cart saves, movies/replays, screenshots.
- `window.NG` shell for scripting/debugging (`window.BM` kept as a
  compatibility alias to the same object): start/stop/reset/pause,
  frame-step, pad injection, stats, save/load.

### NG Redux + tune tweaks (optional, wasm engine only)

- Redux mode toggle plus per-knob tune (bird damage, knockback, drift,
  wrap) with pin-custom-every-frame; values persist in shell prefs and
  apply through the ng_redux_set / ng_tw_set engine exports.

### Level and asset editor (hash route `#/editor`)

A full pack editor that rebuilds the NG data tables from your ROM:

- Stats: per-kind damage / HP / defense knobs (kind-indexed overrides
  applied at spawn through the ng_stats engine exports).
- Rooms, spawns (kind->record pointers), timelines, songs (song/pulse/
  triangle streams + stage map), palette + cinema scenes, areas
  (bg/sprite/fill tables), CHR banks (tile editor + import from the
  stock pack, undoable).
- Packs save as overlay patch sets; export any pack as JSON or as a
  hardware- and emulator-compatible `.ips` file.

### PWA + Android APK

- `manifest.webmanifest` + `sw.js` (versioned app shell, ROM bytes never
  cached) make the page installable from any static HTTPS host.
- Cordova build (`tools/packaging/`, widget `dev.ngweb.frontend`) builds
  the NG-Web APK; `android/apk_build.sh` is the hand-built fallback.
  No permissions beyond network/foreground-service for the local server
  shell; supply the ROM once in-app and the pack persists there.
- Release channels (mirrors bm-frontend): pushing `main` triggers
  `.github/workflows/pages.yml` (cloud rebuild of ng.wasm from
  ng-recomp + nes-core heads, wasm smoke, make-www, deploy to
  https://grubgrubgit.github.io/ninja-gaiden-frontend/). Tagging `v*`
  triggers `.github/workflows/release.yml` (rebuild, fallback APK
  build, verify zero-ROMs + signature, attach NG-Web.apk to the GitHub
  release). The Perchance generator mirrors the Pages site in an
  iframe, so it tracks every deploy automatically. Gameplay gates
  stay device-side: reference ROMs never enter git and
  `tools/verify-ng-*.mjs` must pass before push.

## Build (standalone wasm)

Prerequisites: an ng-recomp checkout (lift outputs under
`tools/lift/build/bank{3,4,5,6,7}.c` + `tools/lift/runtime.h`) and the
shared nes-core checkout (`nes_runtime.h`), plus clang + wasm-ld,
node, and python3 on PATH.

    NG_RECOMP=/path/to/ng-recomp NES_CORE=/path/to/nes-core sh tools/build_ng.sh
    node tools/wasm-smoke.js

`tools/build_ng.sh` resolves NG_RECOMP / NES_CORE from the environment,
a sibling checkout (`../ng-recomp`, `../nes-core`), or the canonical
def7cmrvqe tree on this device; canonical sources are only read and all
outputs land in this repo `build/` (gitignored). The build vendors the
engine TU into `build/vendor_ng/` (APU-ring injection + trap rewrite +
ng stats/observer hooks), then compiles `src/core/ng_api.c` to
`build/ng.wasm`.

Serve locally: `node tools/serve.js` then open http://127.0.0.1:8901/ and
pick your ROM. Packaging: `python3 tools/packaging/make-www.py` (requires
`build/ng.wasm`; see tools/packaging/README.md).

## Verification

- `node tools/verify-ng-a.mjs [rom] [redux-rom]` - wasm boot determinism
  (K=600 x2), tape trap-free runs, video nonblank, Redux/tweak exports.
- `node tools/verify-ngeditor.mjs` - NG editor headless smoke (fake DOM,
  real ROM from the device tree or argv-equivalent default path).
- `node tools/verify-shell-b.mjs` - NG-only shell static suite.
- `node tools/test_pure.mjs` - pure pack builder/reader tests.
- `node tools/verify-ng-*.mjs`, `verify-mesen-ng.mjs`, plus the
  `tools/ng-*.mjs` probe/playtest scripts - NG parity and RE harnesses.

## Data and privacy

All extraction happens in-page; nothing uploads anywhere. The ROM and
derived pack cache in browser IndexedDB under the `ninja-gaiden-frontend`
database (fresh namespace for this fork - caches from the former
multi-game app are not migrated; re-pick your ROM once). Wipe cache in
the shell clears ROM identity, packs, and saves. Custom packs export
only when you tap Export/IPS (local download).

## Versioning

- Single source: VERSION (semver; standalone NG line starts at 1.0.0).
- The PWA bundle (tools/packaging/make-www.py) and the APK build
  (android/apk_build.sh) both stamp it into PACKAGING.json, shown in-app.

See SPEC.md for the engine contract and PLAN.md for build order/status.
