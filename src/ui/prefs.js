import { GAME_ORDER } from '../games.js';
// src/ui/prefs.js -- shell preferences, persisted in localStorage.
// Scale/filter/volume/muted/slot/engine/pad-swaps survive reload; engine
// saves live in IDB.
const KEY = "ninja-gaiden-prefs-v1";
export const NES_BUTTONS = Object.freeze([
  { key: "up", label: "Up", mask: 16 },
  { key: "down", label: "Down", mask: 32 },
  { key: "left", label: "Left", mask: 64 },
  { key: "right", label: "Right", mask: 128 },
  { key: "b", label: "B", mask: 2 },
  { key: "a", label: "A", mask: 1 },
  { key: "select", label: "Select", mask: 4 },
  { key: "start", label: "Start", mask: 8 },
]);
export const DEFAULT_KEYMAP = Object.freeze({
  ArrowUp: 16, ArrowDown: 32, ArrowLeft: 64, ArrowRight: 128,
  KeyW: 16, KeyS: 32, KeyA: 64, KeyD: 128,
  KeyX: 1, KeyZ: 2, Enter: 8, ShiftLeft: 4, ShiftRight: 4,
});
export const DEFAULT_PADMAP = Object.freeze({
  a: [0, 2], b: [1, 3], select: [8], start: [9], up: [12], down: [13], left: [14], right: [15],
});
export const SCALE_FACTORS = Object.freeze(["auto", "1", "2", "3", "4"]);
export const PREF_DEFAULTS = Object.freeze({
  scale: "integer", filter: "nearest", volume: 0.8, muted: false, slot: 1,
  engine: "wasm", swapAB: false, swapXY: false, touch: true,
  scaleFactor: "auto", touchSize: 1, touchOpacity: 1,
  keymap: null, padmap: null,
  pack: "stock", game: "ng",
  ngRedux: false, ngPin: false, ngBird: 3, ngKnock: 1, ngDrift: 0, ngWrap: 16,
});
const SCALES = ["integer", "fit", "fill", "stretch"];
const FILTERS = ["nearest", "bilinear"];
const ENGINES = ["wasm", "mesen"];
export function loadPrefs() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { p = {}; }
  const out = Object.assign({}, PREF_DEFAULTS, p);
  if (SCALES.indexOf(out.scale) < 0) out.scale = "integer";
  if (FILTERS.indexOf(out.filter) < 0) out.filter = "nearest";
  out.volume = Math.max(0, Math.min(1, Number(out.volume)));
  if (!isFinite(out.volume)) out.volume = 0.8;
  out.muted = !!out.muted;
  out.slot = Math.max(1, Math.min(8, parseInt(out.slot, 10) || 1));
  if (ENGINES.indexOf(out.engine) < 0) out.engine = "wasm";
  if (SCALE_FACTORS.indexOf(out.scaleFactor) < 0) out.scaleFactor = "auto";
  out.touchSize = Math.max(0.5, Math.min(2, Number(out.touchSize)));
  if (!isFinite(out.touchSize)) out.touchSize = 1;
  out.touchOpacity = Math.max(0.2, Math.min(1, Number(out.touchOpacity)));
  if (!isFinite(out.touchOpacity)) out.touchOpacity = 1;
  out.keymap = cleanKeymap(out.keymap) || Object.assign({}, DEFAULT_KEYMAP);
  out.padmap = cleanPadmap(out.padmap) || JSON.parse(JSON.stringify(DEFAULT_PADMAP));
  if (typeof out.pack !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(out.pack)) out.pack = "stock";
  if (GAME_ORDER.indexOf(out.game) < 0) out.game = 'ng';
  out.swapAB = !!out.swapAB;
  out.ngRedux = !!out.ngRedux;
  out.ngPin = !!out.ngPin;
  out.ngBird = Math.max(0, Math.min(255, parseInt(out.ngBird, 10) || 0));
  out.ngKnock = Math.max(0, Math.min(255, parseInt(out.ngKnock, 10) || 0));
  out.ngDrift = Math.max(0, Math.min(255, parseInt(out.ngDrift, 10) || 0));
  out.ngWrap = Math.max(0, Math.min(255, parseInt(out.ngWrap, 10) || 0));
  out.swapXY = !!out.swapXY;
  out.touch = out.touch !== false;
  return out;
}
export function savePrefs(p) {
  const clean = {
    scale: SCALES.indexOf(p.scale) >= 0 ? p.scale : "integer",
    filter: FILTERS.indexOf(p.filter) >= 0 ? p.filter : "nearest",
    volume: Math.max(0, Math.min(1, Number(p.volume) || 0)),
    muted: !!p.muted,
    slot: Math.max(1, Math.min(8, parseInt(p.slot, 10) || 1)),
    engine: ENGINES.indexOf(p.engine) >= 0 ? p.engine : "wasm",
    swapAB: !!p.swapAB,
    ngRedux: !!p.ngRedux,
    ngPin: !!p.ngPin,
    ngBird: Math.max(0, Math.min(255, parseInt(p.ngBird, 10) || 0)),
    ngKnock: Math.max(0, Math.min(255, parseInt(p.ngKnock, 10) || 0)),
    ngDrift: Math.max(0, Math.min(255, parseInt(p.ngDrift, 10) || 0)),
    ngWrap: Math.max(0, Math.min(255, parseInt(p.ngWrap, 10) || 0)),
    swapXY: !!p.swapXY,
    touch: p.touch !== false,
    scaleFactor: SCALE_FACTORS.indexOf(p.scaleFactor) >= 0 ? p.scaleFactor : "auto",
    touchSize: isFinite(Number(p.touchSize)) ? Math.max(0.5, Math.min(2, Number(p.touchSize))) : 1,
    touchOpacity: isFinite(Number(p.touchOpacity)) ? Math.max(0.2, Math.min(1, Number(p.touchOpacity))) : 1,
    keymap: cleanKeymap(p.keymap) || Object.assign({}, DEFAULT_KEYMAP),
    padmap: cleanPadmap(p.padmap) || JSON.parse(JSON.stringify(DEFAULT_PADMAP)),
    pack: (typeof p.pack === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(p.pack)) ? p.pack : "stock",
    game: GAME_ORDER.indexOf(p.game) >= 0 ? p.game : 'ng',
  };
  try { localStorage.setItem(KEY, JSON.stringify(clean)); } catch (e) {}
  return clean;
}


const NES_MASKS = [1, 2, 4, 8, 16, 32, 64, 128];
const PAD_ACTIONS = ["a", "b", "select", "start", "up", "down", "left", "right"];
function cleanKeymap(km) {
  if (!km || typeof km !== "object") return null;
  const out = {};
  for (const k of Object.keys(km)) {
    if (typeof k !== "string" || !k) continue;
    const m = km[k] | 0;
    if (NES_MASKS.indexOf(m) < 0) continue;
    out[k] = m;
  }
  return Object.keys(out).length ? out : null;
}
function cleanPadmap(pm) {
  if (!pm || typeof pm !== "object") return null;
  const out = {};
  for (const a of PAD_ACTIONS) {
    const v = pm[a];
    if (!Array.isArray(v)) continue;
    const idx = [];
    for (const n of v) { const i = n | 0; if (i >= 0 && i < 16 && idx.indexOf(i) < 0) idx.push(i); }
    if (idx.length) out[a] = idx;
  }
  if (!out.a || !out.b) return null;
  for (const a of PAD_ACTIONS) if (!out[a]) out[a] = JSON.parse(JSON.stringify(DEFAULT_PADMAP))[a] || [];
  return out;
}

// ---- Settings sync (shell <-> engine core store) ----
// The NG engine (ng_api.c) carries no shell-settings store (the former
// BM E4 core is gone with the BM engine in this NG-only fork), so push/pull
// are deliberate no-ops: shell controls are local and authoritative.
// Kept as named exports so app.js wiring stays unchanged.
export function pushPrefsToEngine(ex, q) { return false; }
export function pullEngineToPrefs(ex, q) { return false; }

