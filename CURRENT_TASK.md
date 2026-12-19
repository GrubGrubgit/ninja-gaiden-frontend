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
