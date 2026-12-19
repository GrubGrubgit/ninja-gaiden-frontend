# SPEC - Ninja Gaiden web frontend (native port shell)

## 1. Goal
Play the statically recompiled Ninja Gaiden engine (ng-recomp pilot TU:
`tools/lift/build/bank{3,4,5,6,7}.c` + `tools/lift/runtime.h`, a wrapper
over the shared nes-core hardware model in `nes_runtime.h`) in any modern
browser through a custom web frontend. Native port, NOT an emulator on
the wasm path: no 6502 CPU, no PPU/APU emulation. The lifted C IS the
game logic; the frontend is its platform layer (frame timing in, video
out, audio out, input in), plus a ROM-supplied asset pack the engine runs
off. A bundled Mesen core remains as an explicitly-labelled alternate
engine (Settings) that executes the user ROM for parity cross-checks;
the wasm build is the primary, shipped-by-default path.

## 2. Non-negotiables
- No ROM, no PRG/CHR bytes, no extracted art/music/text, no Nintendo
  bytes in this repo. Ever. The user supplies their own dumped Ninja
  Gaiden NES ROM locally via file picker / drag-drop. Headered or
  headerless both accepted. Identity by CRC32/MD5 recorded at extract;
  unknown dumps warn but may attempt extraction.
- All extraction happens in-page (no server). Pack caches in browser
  IndexedDB (`ninja-gaiden-frontend` DB: `rom`, `packs`, `saves` stores;
  NG-keyed entries `v1-ng` / `id-ng` / `slot-N::ng::<packId>`). Fresh
  namespace for this standalone fork (no migration from the former
  multi-game app). User can wipe it. Nothing uploads anywhere.
- The wasm module is the lifted game logic compiled from ng-recomp at
  build time - never a CPU core running ROM bytes. The ROM is a data
  source only (PRG/CHR for the pack).
- Graphics via WebGL (256x240 guest framebuffer, CRT overscan view:
  8px hidden on every side like a real TV). Scaling Integer / Fit /
  Fill / Stretch, filter Nearest (default) / Bilinear, fullscreen.
  Audio via WebAudio (unlocked by user gesture). Responsive desktop +
  mobile portrait/landscape. Touch and Bluetooth controllers are
  first-class; keyboard is a dev convenience.
- Modular code: one concern per file under `src/`. No engine logic in
  shells. No demo slices or placeholder systems in shipped paths.

## 3. Engine source (how the C gets here)
- Engine lives in an ng-recomp checkout: pilot TU `bank3.c`..`bank7.c`
  (banks 0-2 are data) plus `tools/lift/runtime.h`, which includes the
  shared core `nes-core/nes_runtime.h` (read-only shared core; needs
  changes are flagged to the core owner, never edited from this fork).
- `tools/build_ng.sh` vendors a copy into `build/vendor_ng/`
  (gitignored) and rewrites it there: APU-ring injection
  (`tools/apu_vendor.py`, $4000-$4017 WR log into the vendored
  nes_runtime.h), trap-stub rewrite (`__builtin_trap()` -> `ng_trap()`),
  and NG stats/observer hooks (`tools/ng_vendor.py`, asserted counts).
  Canonical ng-recomp/nes-core sources are never modified.
- One thin adapter owned here, `src/core/ng_api.c`, exposes the section-5
  interface to the host; the vendored TU is compiled unmodified apart
  from the asserted rewrites above. Freestanding wasm32
  (clang -mtail-call -nostdlib + wasm-ld --export-all), sole import
  `env.host_frame`. Output: `build/ng.wasm` (the only wasm the
  packaging scripts ship).
- Resolution: NG_RECOMP / NES_CORE env vars, else sibling checkouts
  (`../ng-recomp`, `../nes-core`), else the canonical def7cmrvqe tree.

## 4. ROM loader + pack (user data path)
- Loader UI: file picker + drag-drop, iNES/NES2.0 header parse
  (PRG 8x16KB, CHR 16x8KB, mapper 1/MMC1), size + checksum display.
  Unknown layout warns; the builder fails loudly on trailing/trainer/
  short reads (every input byte accounted, gap list in the result).
- Pack builder (`src/pack/builder.js`, pure): header -> meta
  (packVersion, crc32/md5, mapper/mirror, units, provenance, builtAt),
  PRG -> `prg[8]`, CHR -> `chr[16]`. Pack reader version-checks and
  validates shape. Cache: IndexedDB, version-keyed per game (`v1-ng`);
  wipe clears rom/packs/saves stores.
- Custom packs (editor output): overlay patch sets over a stock pack
  (`src/pack/overlay.js`: patches + NG stats validation, base-CRC bound,
  resolved-CRC recorded), stored as `custom-<id>` JSON docs; export as
  JSON or hardware-compatible `.ips`. Applied at spawn to BOTH engines
  (wasm stages patched banks; Mesen rebuilds the ROM from the pack).

## 5. C/JS platform contract (section-6 interface)
- Model: PLAIN single-entry. The host calls `ng_boot()` EXACTLY ONCE per
  instance lifetime; boot never returns. Each vblank edge runs the real
  NMI tail, renders a frame, then calls the `host_frame(frame)` import.
  In the browser that import is `WebAssembly.Suspending`: it latches
  video/audio/hash and suspends the exact wasm continuation, resumed by
  `go()` - no worker, no SharedArrayBuffer, no unwind tricks, no
  asyncify. Re-calling ng_boot mid-run is forbidden.
- Exports the host drives (prefix-dispatched by `src/core/host.js`):
  `ng_stage_ptr` (PRG/CHR load area + audio-drain dst + snap out),
  `ng_load_prg`, `ng_load_chr`, `ng_video_ptr` (256x240x4 RGBA8),
  `ng_set_pad(mask)` (01=A 02=B 04=Select 08=Start 10=Up 20=Down
  40=Left 80=Right, latched per frame), `ng_audio_read(dst,max)` (drains
  the APU ring, 8B/event), `ng_hash` (FNV-1a over machine state),
  `ng_snap` (4160B tracer layout: ram 2048 + vram 2048 + footer 64),
  `ng_trap_flag`, `ng_trap_namep`, `ng_ram_rd` / `ng_ram_wr` (tweaks). NG-stats/editor exports:
  `ng_stats_reset`, `ng_kind_set`, `ng_stats_set_sword`; Redux/tune:
  `ng_redux_set`, `ng_redux_get`, `ng_tw_set`, `ng_tw_get`,
  `ng_tweaks_from_rom`. Observer exports (`ng_afc6_*`, `ng_spf_*`,
  `ng_spr_*`, `ng_w77_*`, `ng_pce_*`, `ng_tape_ptr`, `ng_ev_*`) serve the
  `tools/ng-*.mjs` RE harnesses and are stock-identical (no state change).
- Stepping: `src/core/host.js` (`GameHost`) owns the instance and is the
  ONLY module touching compiled game code besides the adapter. `go(n,pad)`
  consumes exactly n suspended edges; `step(pad)` = `go(1,pad)`;
  pause = stop commanding (engine stays suspended); fast-forward replays
  exact. Frame accounting is consumption-based: the visible state
  (video/hash/audio) is the last CONSUMED edge. Edge 0 (boot) is latched,
  resumed exactly, and not counted.
- Save/load = REPLAY, exact by determinism: `saveSlot` stores
  `{v:2, engine, game, frame, hash, pads[], pack, packCrc}`; load =
  fresh instance + fast-forward the pad log, then hash-compare (mismatch
  throws loudly).
- Battery WRAM (trio S2 pattern): `ng_wram_ptr`/`ng_wram_size` exported
  by the adapter; `ng_boot` does not clear WRAM (fq/jts parity), so the
  host battery hooks (8KB cart image per ROM-CRC in IDB, restore at
  spawn before boot, flush when dirty every ~600 consumed frames) are
  live on the NG wasm path. NG itself barely touches $6000-$7FFF; the
  image is effectively inert but the hooks are no longer no-ops.
  Whole-memory restore is NOT used (JSPI continuations cannot be
  serialized; stale locals diverge).
- SRAM stage autosave (replaces the continue system; wasm path):
  `GameHost._sramTick` runs per armed `step()` frame (live shell path
  only; suppressed during save-load/movie replay). Stage key = ram
  $6D | $6E<<8 (0-based stage-in-act | act); gameplay-active gate =
  player-state byte $8C nonzero; lives = $76, player HP = $65
  (empirical, ng-skip tape: $76 init 0->2 pre-gameplay, deaths are
  $76 decrements; $8C cycles on hits and is NOT a death signal).
  Capture (stage entry): first active frame for a new stage key -
  replay anchor {stage, frame, hash, pads} persisted via
  `saveSramAutosave` (IDB key `sram-auto::ng::<crc>`). Death/game-over:
  a lives decrement while the key matches the autosave queues a
  restore; the step ends, then fresh spawn + fast-forward the autosave
  pads + hash-compare (mismatch throws `sram-restore-mismatch`). The
  death anim, game-over card, and continue flow never run, so no life
  or continue is consumed. The autosave reloads from IDB at spawn and
  survives full page reloads (`BM.sramRestore()` / `BM.sramInfo()`).
  Verified in assembled Chromium: `tools/verify-sram-browser.mjs`
  (capture f1003 stage 0, death restore frame/hash exact, lives back
  at 2, post-reload restore exact, editor surface, console clean).
- Determinism (acceptance): `node tools/verify-ng-a.mjs` - two boots,
  identical per-frame snap hashes over K=600, tape runs trap-free
  (no-input + ng_start.tape K=1600), video nonblank, Redux/tweak export
  values. Editor/stat suites gate their slices the same way (det-x2,
  trap-free) - see tools/verify-ng-*.mjs.
- Error model: engine traps (`ng_trap_flag` set then `__builtin_trap`)
  are fatal and surfaced via trapInfo + bug reports (movie + snap + log
  tail, saved locally). Host import/fetch failures reject loudly. No
  wall-clock, no randomness in the engine.

## 6. Subsystems (all under `src/`, vanilla ES modules, no framework)
- `src/core/` - `ng_api.c` adapter, `host.js` GameHost (spawn/step/
  replay save-load/battery), `mesen_host.js` + `mesen/` alternate engine.
- `src/rom/` header/crc/loader; `src/pack/` builder/reader/schema/store/
  overlay/ips/exportdl/chr/tiles + NG table models (`ngstats`, `ngrooms`,
  `ngspawn`, `ngsongs`, `ngpal`, `ngarea`, `ngcine`, `ngscene`, `ngchr`).
- `src/video/` WebGL renderer; `src/audio/` APU stream -> WebAudio
  (player + PCM worklets); `src/input/` keyboard/touch/gamepad/agent pad/
  movies; `src/ui/` shell prefs/tweaks (NG Redux)/report/pwa + the NG
  editor (`ngeditor.js`, hash route `#/editor`; see PLAN-EDITOR.md);
  `src/app.js` wires loader, hosts, panels, and the `window.NG` shell.
- `tools/` NG build (`build_ng.sh`, `apu_vendor.py`, `ng_vendor.py`,
  `wasm-shim/`), dev server + headless driver (`serve.js`, `wd.js`,
  `headless.sh`), wasm smoke, `test_pure.mjs`, the `verify-ng-*.mjs` /
  `verify-mesen-ng.mjs` / `verify-shell-b.mjs` suites, `ng-*.mjs` RE
  probes, and `packaging/` (make-www + Cordova). Android fallback shell
  in `android/` (package `dev.ngweb.frontend`).

## 7. Packaging
- PWA: `manifest.webmanifest` + `sw.js` (VERSION `ng-v1` stamped to the
  release version by make-www). ROM bytes are never cached by the SW.
- Offline bundle: `python3 tools/packaging/make-www.py` assembles
  `dist/www/` (index + src + `build/ng.wasm` only), patches INAPP
  detection for Cordova/file/localhost, stamps sw + PACKAGING.json, and
  refuses to build if any https:// URL survives in shipped HTML/JS.
- APK: Cordova (`tools/packaging/cordova-build.sh`, widget
  `dev.ngweb.frontend`, NG-Web) is primary; `android/apk_build.sh`
  (aapt2/d8/apksigner, same package) is the fallback. Both ship only
  ng.wasm. Debug-signed; no embedded ROM.
