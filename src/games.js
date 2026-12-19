// src/games.js -- single-game registry (Ninja Gaiden standalone). The app
// NEVER ships a ROM: this entry names the NG engine wasm + IDB namespace;
// the user supplies their own NES ROM via the in-page picker and it is
// cached in the browser. Layout: 8x16KB PRG + 16x8KB CHR, mapper 1 (MMC1).
// Engines: 'wasm' = statically recompiled ng-recomp engine (primary);
// 'mesen' = bundled Mesen core running the user ROM (alternate).
export const GAMES = {
  ng: { id: 'ng', title: 'Ninja Gaiden', short: 'NG', wasm: 'build/ng.wasm', prefix: 'ng', prgBanks: 8, chrBanks: 16, engines: ['wasm', 'mesen'], editor: true },
};
export const GAME_ORDER = ['ng'];
export function gameDef(id) { return GAMES[id] || GAMES.ng; }
export function gameTitle(id) { return gameDef(id).title; }

