# PLAN-EDITOR - NG editor (standalone fork)

The former multi-game editor plan (BM tile-map editor) left with the BM
engine. This fork ships the NG editor only: `src/ui/ngeditor.js`, hash
route `#/editor`, opened from the Editor button when a stock NG pack is
cached (pick your ROM on the play page first; Back returns to play).

## Tabs (index.html #ngEditorCtn, ngeditor.js)
- stats: per-kind (00-49) contact damage / HP / defense knobs from the
  ROM tables, applied at spawn + in Mesen via overlay patches; stock
  defaults are bit-identical (verify-ngstats).
- rooms: room table + room-1 pool bytes (verify-ngrooms).
- spawns: spawn records + kind->record pointer table (verify-ngspawn).
- timelines: seed->spawn timeline streams (verify-ngscene/ngspawn).
- songs: song/pulse/triangle stream tables + stage->song map + title
  song identification (verify-ngsongs).
- pal: palette rows + cinema pool/scenes/scripts (verify-ngpal-class
  suites: ngcine/ngscene).
- areas: per-area bg/sprite-bank indices, sp2/sp3/fillT tables, fill
  block, AFC6 area seeds (verify-ngareas).
- chr: 4KB CHR bank tile editor (grayscale decode/encode) with import
  from the stock pack, undoable (verify-ngchr).

## Pack flow
Edits accumulate as a custom pack doc (name required): ROM-byte patches
(diffRuns over bank images) + NG stats (`overlay.js` checkStats, ng only).
Save stores `custom-<id>` in IDB; the pack selector applies it over the
stock pack at spawn for both engines. Export downloads JSON or an `.ips`
patch for hardware/emulators. Undo/redo cover in-session edits.

## Acceptance
`node tools/verify-ngeditor.mjs` (fake-DOM smoke over a real NG ROM:
parse/render/edit/save/undo per tab) plus the per-table verify-ng* suites
(det-x2, trap-free, exact stock-patch assertions).
