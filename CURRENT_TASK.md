# CURRENT_TASK - ninja session (NG standalone release track)

Session: ninja, sid sess-20261219-052712-6bca (Bridge __tdBox execR,
absolute Termux paths; real HOME=/data/data/com.termux/files/home).
Owner track: ng-disasm/ + ng-recomp/ + this fork (~/ninja-gaiden-frontend).
bm-wasm track owns def7 root + def7/frontend (read-only here); nes-core
read-only shared core (no needs flagged this session).

## Remote
GrubGrubgit/ninja-gaiden-frontend (PRIVATE), gh authenticated as
GrubGrubgit (HOME=real; token never printed). Commits:
- 9b81c37 baseline: fork as received (292 tracked files; APK/pyc excluded)
- 01c682d strip: NG-only src/index (-15204 lines src)
- 8263a92 build: standalone ng build + packaging (-13314 lines tools)
- 610474b docs: NG-only SPEC/PLAN/README + audit fixes. ls-remote == HEAD verified each push.

## Inventory findings (as received, 301 files)
- src/games.js: bm/fq/jts/ng/cv2 registry (no z2 entry anywhere in src).
- src/core: bm_api.c/bm_spike.c, fq_api.c/fq_enhance.c, jts_api.c,
  cv2_api.c, ng_api.c; generic host.js prefix dispatch + mesen core.
- src/pack: NG models ng{area,chr,cine,pal,rooms,scene,songs,spawn,stats}
  + shared builder/reader/store/overlay/chr/tiles/ips/exportdl; BM libs
  (levels/enemies/doors/world/minimap/gaps/sound/songs/lib-bm/library/...)
  and fq*/jts*/cv2stats per-game packs.
- src/ui: ngeditor (kept) + editor.js BM (exports chrImportBankLabel used
  by ngeditor), fqeditor/jtseditor/cv2editor, enhance.js (BM+FQ), tweaks.js
  (BM/FQ/JTS/NG sections), prefs/report/shell/pwa generic.
- tools: build_{game(bm),fq,jts,ng,cv2,dbg,spike}.sh all wiring
  ../<game>-recomp relative paths; apu_vendor derived ng-recomp+nes-core
  from fork parent (broken standalone); ~90 verify-* suites, ng-* probes.
- android/Cordova: BM-Web identity, dev.bmweb.frontend, 5-wasm APK
  packaging (make-www + apk_build both required all five wasms).
- Docs SPEC/PLAN/README/PLAN-EDITOR were BM-centric multi-game texts.

## Strip list (done)
- Registry NG-only; host ng stats only (bm siteovr, fq/jts/cv2 stats gone);
  overlay stats ng-only; store NG key formats preserved, entrance/visits
  removed; prefs key ninja-gaiden-prefs-v1, game default ng, settings
  push/pull deliberate no-ops (NG engine has no setting store); DB
  ninja-gaiden-frontend (fresh namespace, no cache migration).
- Deleted: 6 core adapters, 29 pack files, 5 ui files (editor/enhance/
  fq/jts/cv2 editors), 110 tool files. chrImportBankLabel extracted to
  src/ui/chrimport.js; tiles.js trimmed to palette+chrBankBytes/decodeTile;
  tweaks NG-only (helpers + Redux section); report snap via prefix dispatch
  (was hardcoded bm_snap), ngbug/ngmovie/ngshot/ng-pack filenames;
  movie parser accepts legacy bm-movie. window.NG added (window.BM alias
  kept). index: other editor containers + game picker removed.
- Retained internal names (invisible compat): window.BM object, BMApk
  Android bridge, __bmLastReport probe (Bridge-facing), bm-movie parse.

## Build retool + verification (done)
- build_ng.sh: NG_RECOMP/NES_CORE env > sibling > canonical def7 tree;
  reads ng-recomp lift bank{3..7}.c + runtime.h, nes-core nes_runtime.h.
  apu_vendor.py NG-only, same resolution. Canonical trees read-only.
- Clean: rm -rf build && HOME=real sh tools/build_ng.sh -> ng.wasm
  1152360B (160 exports). wasm-smoke ok. verify-ng-a ALL-GREEN (det
  K=600 x2, tapes trap-free, video nz=86316, redux/twist values).
- verify-ngeditor ALL-GREEN; verify-shell-b (new NG suite) 19 PASS;
  test_pure PASS; verify-pack-ngstats PASS lines; make-www OK (66
  entries, ng.wasm only, v1.0.0).

## Pending
- Full NG verify set re-run before any release tag (verify-ng-* suites
  beyond the subset run here; several need device ROM/tape fixtures).
- Browser headless NG boot smoke (tools/headless.sh NG-HEADLESS-READY)
  + Cordova APK on-device build/install smoke (packaging wired, not run).
- Mesen parity spot-check (verify-mesen-ng.mjs) on device.
- Note: l2ensurePackForTest/headless L6 browser self-tests are legacy
  BM-tuned frame scripts (oracle pixels) - not NG acceptance; NG gates
  are the node verify-ng-* suites. Revisit if headless browser gate wanted.

## 2026-12-19 assembly + SRAM phase (owner direction)
- GitHub visibility: GrubGrubgit/ninja-gaiden-frontend PRIVATE -> PUBLIC
  (gh repo edit --visibility public --accept-visibility-change-consequences,
  owner-approved; verified visibility=PUBLIC after flip).
- Assembly verification in progress: remaining verify-ng-* batch
  (build/verify-batch.log), Mesen parity spot-check, browser boot +
  editor surface via tools/verify-sram-browser.mjs (headless Chromium,
  assembled build), Cordova APK build from fork.
- SRAM design (owner spec: SRAM replaces continues, autosave per stage,
  death/game-over restores autosave, survives page reload):
  * ng_api.c: export ng_wram_ptr/ng_wram_size (trio fq/jts pattern);
    ng_boot no longer memsets sram/wram (sticky across boot like
    fq/jts; host batteryRestore-before-boot now live on NG wasm).
    No ng-recomp change needed: wram is the nes-core buffer aliased
    as sram in ng-recomp runtime.h, visible to the adapter TU.
  * Stage autosave = deterministic replay anchor (SPEC: whole-memory
    restore is NOT used; save slots already prove spawn+replay exact):
    {stage, frame, hash, pads} persisted via store.js
    saveSramAutosave/loadSramAutosave (key sram-auto::ng::<crc>, IDB
    saves store, trio battery-store pattern).
  * Triggers (host.js _sramTick, armed only in step()): stage key =
    ram $6D | $6E<<8 sampled per frame; player HP = $8C (empirical:
    0->10h at gameplay entry f995, 10h->0 at deaths f3335/3394/3458/
    3544 on the ng-skip tape; $6D/$6E constant 0 in stage 1-1).
    Capture on first HP-nonzero frame for a new stage key (incl.
    stage 1-1 entry) or stage-key change while HP nonzero.
    Death = HP nonzero->0 with key == autosave stage: queue restore;
    step() then respawns + replays autosave pads + hash-compares
    (throws sram-restore-mismatch loudly). Death anim/game-over card/
    continue flow never runs. Suppressed during load()/restore replay.
  * Reload: spawn loads autosave from IDB (host._loadSramAutosave);
    BM.sramRestore()/sramInfo() exposed for shell + tests.
  * Verification: tools/verify-sram-browser.mjs (capture, death
    restore frame/hash equality, reload restore, editor surface).

  CORRECTION (probe-sram5, empirical): $8C is player-state (hit/death cycles), $65 is HP (damage decrements), $76 is lives (2->1 @f4747, 1->0 @f6415 on the ng-skip tape; init 0->2 @f843 pre-activation). Death trigger implemented as lives-$76 change while activated (NOT $8C); $8C nonzero is only the gameplay-active gate for capture.

## Assembly verification results (2026-12-19, this phase)
- verify-ng-a/bar/bosses/dmc/ngacts/ngapu/ngareas/ngchr/ngcine/
  ngeditor/ngrooms/ngrooms-d7/ngscene/ngsongs/ngspawn/ngstats/
  room1-replay/tas/pack-ngstats ALL-GREEN; verify-shell-b 19 PASS;
  test_pure PASS. Two fork-port tool fixes made en route:
  verify-ngapu wasm path (def7 frontend/build -> fork build/) and
  verify-ng-parity native include (absolute nes-core path) + its
  NGRECOMP/NG_SCRATCH env run: ALL-GREEN, ram bit-exact vs native.
- verify-mesen-ng: NG core proof PASS (determinism x2, video, audio,
  snapshot save/restore exact, both ROMs); 4 stale multi-game
  assertions adapted to fork NG-only semantics -> ALL-GREEN 33 checks.
- Baseline batch suites ran on pre-SRAM wasm; ng-a/ngeditor/shell-b/
  pack-ngstats/test_pure re-run ALL-GREEN on SRAM wasm (1152401B,
  162 exports). wasm-smoke ok.
- Browser assembled build (tools/verify-sram-browser.mjs, headless
  Chromium + serve.js): NG-A-PASS in-page boot; SRAM capture stage 0
  f1003; death restore frame/hash exact, lives=2; full reload ->
  IDB autosave restore frame/hash exact; ROM picker -> NG editor
  opens (52 stats rows, visible); console clean. SRAM-BROWSER-PASS.
  Shots build/sram-gameplay.png + build/sram-editor.png (richly
  rendered per pixel stats). Runs 1-2 were externally killed under
  memory pressure (run1: all PASS except post-restore lives=null,
  since fixed by resampling in _restoreSramAutosave; run3: PASS).
- Cordova APK: make-www OK (66 entries, ng.wasm 1152401B); on-device
  cordova-build.sh run in background (see build/logs/).

- Cordova outcome: full cordova-build.sh reached platform add + bmapk
  bridge patch + prepare, then Gradle compile OOM-died at daemon start
  (device ~200-300MB free under multi-session load) on 3 attempts
  (default 2048m, capped 1024m, --no-daemon 640m single-use). Fallback
  android/apk_build.sh (ARM aapt2 first in PATH) built android/release/
  NG-Web.apk 942430B: apksigner V3 verify OK, badging dev.ngweb.frontend
  v1.0.0/6 min29 target36, assets contain build/ng.wasm + index.html +
  classes.dex. Install-smoke blocked by sandbox: no adb device attached
  and pm install from Termux uid is SELinux-denied (system_server cannot
  read app-private or FUSE paths) - APK build PASS, install NOT smoked.
- ng-recomp: no changes needed (wram_ptr resolves in adapter TU via
  runtime.h sram=wram alias); its pre-existing RE.md/RE-note dirt is
  untouched (HEAD fa322c9 as found).

- Release mirroring (bm-frontend pattern): .github/workflows/pages.yml
  + release.yml added (ng-recomp/nes-core head checkouts, build_ng,
  smoke, make-www/Pages deploy; tag v* -> NG-Web.apk GitHub release).
  Pages enabled (workflow type); run 50508063646 success; live site +
  PACKAGING (git 50475fd) + cloud wasm verified by fetch. Perchance
  generator (sx3edwxxem) synced as full-page iframe mirror of Pages.
