# PLAN - Ninja Gaiden standalone build order/status (SPEC is authority)

Rule: a layer is DONE only when its acceptance checks pass. This fork
inherits the finished multi-game frontend layers (loader/pack, wasm host,
video, audio, input, saves/movies, shell) with the NG engine wired in;
only the NG-standalone delta is planned here. History: git baseline
commit (fork as received) -> strip commit -> build/packaging commit.

## DONE - Standalone fork (2026-12-19)
- Inventory: 301 files as received; games registry (bm/fq/jts/ng/cv2, no
  z2 entry), core adapters per game, pack/UI editors per game, build
  scripts per game (all `../<game>-recomp` relative), Cordova/Android
  BM-Web identity (5-wasm packaging).
- Strip: registry/core APIs/packs/UI/tools for BM/FQ/JTS/CV2/Z2 removed;
  shared infra kept with NG behavior identical (host ng dispatch, store
  key formats `v1-ng`/`id-ng`/`slot-N::ng::<id>`, pack schema). Retained
  internal compat names: `window.BM` alias object, `BMApk` Android
  bridge interface, `__bmLastReport` probe readout (Bridge-app facing).
- Build: `tools/build_ng.sh` resolves NG_RECOMP/NES_CORE (env > sibling
  > canonical def7 tree) and builds `build/ng.wasm` from ng-recomp lift
  outputs only. Clean build + wasm-smoke + verify-ng-a ALL-GREEN.
- Packaging: make-www NG-only (ng.wasm), SW `ng-v1`, Cordova widget
  `dev.ngweb.frontend` (NG-Web), hand APK fallback NG-only, VERSION 1.0.0.

## DONE - Inherited layers (acceptance summarized; SPEC sections 4-6)
- L1 loader/pack: ROM -> pack v1, zero unexplained gaps, IDB cache, wipe.
  Gate: `node tools/test_pure.mjs` PASS (synthetic + device ROM argv).
- L2 wasm core: suspension-stepping GameHost, replay save/load, battery
  WRAM. Gate: verify-ng-a (det K=600 x2, tape trap-free, video, tweaks).
- L3/L4 video+audio: WebGL 256x240 present path, live APU ring -> WebAudio.
  Gate: verify-ng-a video-nonblank + ngapu/ng-dmc suites.
- L5 input/shell: keyboard/touch/gamepad, movies/replays, prefs, reports.
  Gate: verify-shell-b (NG static suite) + ng-tas/ng-room1-replay suites.
- Editor: NG editor slices (stats/rooms/spawns/timelines/songs/palette/
  areas/CHR) with det-x2 trap-free gates. Gate: verify-ngeditor + suites.

## Remaining / release checklist
- Browser end-to-end NG boot on the standalone bundle (serve + headless
  Chromium via tools/headless.sh, marker NG-HEADLESS-READY; needs the
  ?headless L2 self-test pack path - dev server /testrom.nes alias).
- Cordova APK build on device (tools/packaging/cordova-build.sh) and
  in-app ROM-pick smoke; hand APK (android/apk_build.sh) as fallback.
- Mesen alternate-engine parity spot-check: verify-mesen-ng.mjs.
- Re-run full NG verify set before tagging a release; bump VERSION.

## Non-goals for this fork
- Other games (BM/FQ/JTS/CV2/Z2 live in the bm-wasm track frontend).
- Editing shared nes-core or ng-recomp engine semantics from here;
  flag needs to the coordinator / core owner instead.
- ROM redistribution in any form (release artifacts are code + wasm
  built from the user-side ng-recomp checkout only; note ng.wasm itself
  is a build output, gitignored, rebuilt per release).
