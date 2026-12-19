// IndexedDB cache: rom identity, versioned packs, save slots. Browser only.
import { DB_NAME, STORES } from "./schema.js";
// NG-only IDB namespaces (single game in this fork). Key formats are
// unchanged from the multi-game shell for the ng game: pack v1-ng,
// rom id-ng, saves slot-N::ng::<packId> (bare slot-N legacy fallback).
export function packKey(game) { return 'v1-ng'; }
export function romKey(game) { return 'id-ng'; }
export function gameInfix(game) { return '::ng'; }
export function keyGame(key) { return 'ng'; }

function openDb() {
  return new Promise((res, rej) => {
    const q = indexedDB.open(DB_NAME, 1);
    q.onupgradeneeded = () => {
      for (const k of Object.keys(STORES)) {
        if (!q.result.objectStoreNames.contains(STORES[k])) q.result.createObjectStore(STORES[k]);
      }
    };
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
function tx(db, store, mode, fn) {
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const q = fn(t.objectStore(store));
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
export async function savePack(pack, game) {
  const db = await openDb();
  await tx(db, STORES.packs, "readwrite", s => s.put(pack, packKey(game)));
  await tx(db, STORES.rom, "readwrite", s => s.put({ key: romKey(game), game: game || "ng", sourceName: pack.meta.sourceName, crc32: pack.meta.crc32, md5: pack.meta.md5, savedAt: new Date().toISOString() }, romKey(game)));
  db.close();
}
export async function loadPack(game) {
  const db = await openDb();
  const pack = await tx(db, STORES.packs, "readonly", s => s.get(packKey(game)));
  db.close();
  return pack || null;
}
export async function wipeAll() {
  const db = await openDb();
  for (const k of Object.keys(STORES)) await tx(db, STORES[k], "readwrite", s => s.clear());
  db.close();
}
// Per-game wipe (NG only here): removes the ng pack/rom entries plus
// every ng-marked save key. wipeAll (full clear) stays for headless L1 tests.
export async function wipeGame(game) {
  const g = (typeof game === "string" && game) ? game : "ng";
  const db = await openDb();
  await tx(db, STORES.packs, "readwrite", s => s.delete(packKey(g)));
  await tx(db, STORES.rom, "readwrite", s => s.delete(romKey(g)));
  const keys = await tx(db, STORES.saves, "readonly", s => s.getAllKeys());
  for (const k of (keys || [])) {
    if (keyGame(k) === g) await tx(db, STORES.saves, "readwrite", s => s.delete(k));
  }
  db.close();
}
export async function loadRomId(game) {
  const db = await openDb();
  const id = await tx(db, STORES.rom, "readonly", s => s.get(romKey(game)));
  db.close();
  return id || null;
}

// Save slots are pack-scoped: key "slot-<n>::<packId>" so stock and custom
// packs never clobber each other's saves (PLAN-EDITOR 3.4). Pre-scope
// saves under the legacy key ("slot-<n>") still load as fallback.
export function slotKeyFor(n, packId, game) {
  const base = "slot-" + (n | 0);
  if (typeof packId !== "string" || !packId.length || packId === "unknown") return base;
  if (!/^[A-Za-z0-9-]+$/.test(packId)) return base;
  return base + "::ng::" + packId;
}
export async function saveSlot(n, data) {
  const key = slotKeyFor(n, data && data.pack, data && data.game);
  const db = await openDb();
  await tx(db, STORES.saves, "readwrite", s => s.put(data, key));
  db.close();
}
export async function loadSlot(n, packId, game) {
  const keys = [slotKeyFor(n, packId, "ng")];
  if (typeof packId === "string" && packId && packId !== "unknown" && /^[A-Za-z0-9-]+$/.test(packId)) keys.push("slot-" + (n | 0) + "::" + packId);
  keys.push("slot-" + (n | 0));
  const db = await openDb();
  let d = null;
  for (let ki = 0; ki < keys.length; ki++) {
    d = await tx(db, STORES.saves, "readonly", s => s.get(keys[ki]));
    if (d != null) break;
  }
  db.close();
  return d || null;
}

// Custom packs (P0 editor): full JSON docs under keys "custom-<id>" in the
// same packs store. Stock pack stays untouched at key "v1".
import { CUSTOM_ID_RE } from "./overlay.js";
function customKey(id) {
  if (typeof id !== "string" || !CUSTOM_ID_RE.test(id)) throw new Error("pack-id:" + id);
  return "custom-" + id;
}
export async function saveCustomPack(pack) {
  const db = await openDb();
  await tx(db, STORES.packs, "readwrite", s => s.put(pack, customKey(pack.id)));
  db.close();
}
export async function loadCustomPack(id) {
  const db = await openDb();
  const p = await tx(db, STORES.packs, "readonly", s => s.get(customKey(id)));
  db.close();
  return p || null;
}
export async function deleteCustomPack(id) {
  const db = await openDb();
  await tx(db, STORES.packs, "readwrite", s => s.delete(customKey(id)));
  db.close();
}
export async function listCustomPackIds() {
  const db = await openDb();
  const keys = await tx(db, STORES.packs, "readonly", s => s.getAllKeys());
  db.close();
  return (keys || []).filter(k => typeof k === "string" && k.indexOf("custom-") === 0).map(k => k.slice(7));
}

// Battery-backed WRAM (S2 SRAM-cart): raw 8KB cart image per game+ROM,
// keyed apart from replay/entrance/visits slots. Shape: {v:1, kind:'wram',
// game, crc, savedAt, bytes:[8192]}. No schema change (lives in STORES.saves).
export function wramKey(game, crc) {
  var g = 'ng';
  if (typeof game === 'string' && game && game !== 'bm' && /^[A-Za-z0-9-]+$/.test(game)) g = game;
  var c = String(crc == null ? '' : crc);
  if (!/^[A-Za-z0-9-]+$/.test(c)) c = 'unknown';
  return 'wram::' + g + '::' + c;
}

export function wramDirty(a, b) {
  if (a == null || b == null) return a !== b;
  var x = (a instanceof Uint8Array) ? a : Uint8Array.from(a);
  var y = (b instanceof Uint8Array) ? b : Uint8Array.from(b);
  if (x.length !== y.length) return true;
  for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return true;
  return false;
}
function wramBytesArray(bytes) {
  var u = (bytes instanceof Uint8Array) ? bytes : Uint8Array.from(bytes || []);
  if (u.length !== 8192) throw new Error('wram-bytes:' + u.length);
  return Array.from(u);
}
export async function saveWram(game, crc, bytes) {
  var key = wramKey(game, crc);
  if (/::unknown$/.test(key)) throw new Error('wram-crc:unknown');
  var arr = wramBytesArray(bytes);
  var g = (typeof game === 'string' && game) ? game : 'ng';
  var data = { v: 1, kind: 'wram', game: g, crc: String(crc), savedAt: new Date().toISOString(), bytes: arr };
  const db = await openDb();
  await tx(db, STORES.saves, 'readwrite', s => s.put(data, key));
  db.close();
}
export async function loadWram(game, crc) {
  const db = await openDb();
  const d = await tx(db, STORES.saves, 'readonly', s => s.get(wramKey(game, crc)));
  db.close();
  return d || null;
}

// NG SRAM stage autosave (replaces the continue system): deterministic
// replay anchor captured at each stage entry. Shape: {v:1, kind:'sram-auto',
// game:'ng', crc, stage, frame, hash, pads:[...], savedAt}. Restore =
// fresh spawn + fast-forward pads to frame, then hash-compare (the
// same replay contract as save slots; see host.js restoreSramAutosave).
// Keyed apart from battery/wram and manual slots, per ROM crc.
export function sramAutoKey(game, crc) {
  var g = 'ng';
  if (typeof game === 'string' && game && game !== 'bm' && /^[A-Za-z0-9-]+$/.test(game)) g = game;
  var c = String(crc == null ? '' : crc);
  if (!/^[A-Za-z0-9-]+$/.test(c)) c = 'unknown';
  return 'sram-auto::' + g + '::' + c;
}
export async function saveSramAutosave(game, crc, data) {
  var key = sramAutoKey(game, crc);
  if (/::unknown$/.test(key)) throw new Error('sram-crc:unknown');
  var rec = { v: 1, kind: 'sram-auto', game: (typeof game === 'string' && game) ? game : 'ng', crc: String(crc), stage: data.stage | 0, frame: data.frame | 0, hash: String(data.hash), pads: Array.from(data.pads || []), savedAt: new Date().toISOString() };
  const db = await openDb();
  await tx(db, STORES.saves, 'readwrite', s => s.put(rec, key));
  db.close();
  return rec;
}
export async function loadSramAutosave(game, crc) {
  const db = await openDb();
  const d = await tx(db, STORES.saves, 'readonly', s => s.get(sramAutoKey(game, crc)));
  db.close();
  if (!d || d.kind !== 'sram-auto' || !Array.isArray(d.pads)) return null;
  return d;
}
export async function clearSramAutosave(game, crc) {
  const db = await openDb();
  await tx(db, STORES.saves, 'readwrite', s => s.delete(sramAutoKey(game, crc)));
  db.close();
}
