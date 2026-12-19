// verify-shell-b.mjs: NG-only shell static suite (no boot, no IDB, no DOM).
// Usage (cwd = repo root): node tools/verify-shell-b.mjs
// Checks: NG-only registry, ng store keys, GameHost ng dispatch, shell/index
// anchors (NG editor present; other-game editors/wiring absent), build wiring.
import { readFileSync, existsSync } from "fs";
let pass = 0, fail = 0;
const ck = (n, ok, extra) => { console.log((ok ? "PASS " : "FAIL ") + n + (extra ? " " + extra : "")); if (ok) pass++; else fail = 1; };
const rd = (f) => readFileSync(f, "utf8");
const games = rd("src/games.js");
ck('registry ng only', games.includes("GAME_ORDER = ['ng']") && games.includes("build/ng.wasm"));
ck('registry no other games', !/GAMES\.(bm|fq|jts|cv2)\b|['"](bm|fq|jts|cv2)['"]\s*:/.test(games.split('ng:')[1] || ''));
const schema = rd("src/pack/schema.js");
ck('db name ng', schema.includes('"ninja-gaiden-frontend"'));
const store = await import("../src/pack/store.js");
ck('packKey ng', store.packKey('ng') === 'v1-ng');
ck('romKey ng', store.romKey('ng') === 'id-ng');
ck('slotKey ng', store.slotKeyFor(3, 'mypack', 'ng') === 'slot-3::ng::mypack');
ck('wramKey ng', store.wramKey('ng', 'abc12345') === 'wram::ng::abc12345');
const host = rd("src/core/host.js");
ck('host ng stats dispatch', host.includes('ng_stats_reset') && host.includes('ng_kind_set') && host.includes('ng_stats_set_sword'));
ck('host no other-game dispatch', !host.includes('bm_siteovr') && !host.includes('jts_stats') && !host.includes('fq_stats') && !host.includes('cv2_stats'));
const idx = rd("index.html");
ck('index ng editor present', idx.includes('id="ngEditorCtn"') && idx.includes('id="ngDmgTbl"'));
ck('index no other editors', !idx.includes('fqEditorCtn') && !idx.includes('jtsEditorCtn') && !idx.includes('cv2EditorCtn') && !idx.includes('id="editorCtn"'));
ck('index no game picker', !idx.includes('id="gameSel"'));
const app = rd("src/app.js");
ck('app ng editor wiring', app.includes('openNGEditor') && app.includes('closeNGEditor') && app.includes('getNGMod'));
ck('app ng tweaks wiring', app.includes('buildNGTweaksPanel') && app.includes('applyNGTweaks'));
ck('app no other-game wiring', !app.includes('buildFQTweaksPanel') && !app.includes('buildJTSTweaksPanel') && !app.includes('buildEnhancePanel') && !app.includes('openFQEditor') && !app.includes('openEditor('));
ck('app window.NG alias', app.includes('window.NG = window.BM'));
const bng = rd("tools/build_ng.sh");
ck('build_ng standalone resolution', bng.includes('NG_RECOMP') && bng.includes('NES_CORE') && bng.includes('build/ng.wasm'));
ck('other build scripts gone', !existsSync('tools/build_game.sh') && !existsSync('tools/build_fq.sh') && !existsSync('tools/build_jts.sh') && !existsSync('tools/build_cv2.sh'));
const ovl = rd("src/pack/overlay.js");
ck('overlay ng stats only', ovl.includes('if (st.ng !== undefined)') && !ovl.includes('cv2stats') && !ovl.includes('stats:fq') && !ovl.includes('stats:jts'));
console.log(fail ? "RESULT FAIL" : "RESULT ALL-GREEN pass=" + pass);
if (fail) process.exit(1);
