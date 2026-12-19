// src/pack/tiles.js -- NES palette + CHR bank helpers (generic, shared by
// the NG editor). Trimmed to NG-only: the former BM level-map painters
// (BG_CHR_BANK/blockTiles/paintMap/bitGrid) left with the BM editor.
// Master palette mirrors the engine NESPAL (ng_api.c) so editor previews
// match wasm-engine colors exactly.
export const NES_PALETTE = ["#757575","#271b8f","#0000ab","#47009f","#8f0077","#ab0013","#a70000","#7f0b00","#432b00","#004700","#005100","#003a6b","#000000","#000000","#000000","#000000","#bcbcbc","#0078f8","#0058f8","#6844fc","#d800cc","#e40058","#f83800","#e45c10","#ac7c00","#00b800","#00a800","#00a844","#008888","#000000","#000000","#000000","#f8f8f8","#3cbcfc","#6888fc","#9878f8","#f878f8","#f85898","#f87858","#fca044","#f8b800","#b8f818","#58d854","#58f898","#00e8d8","#787878","#000000","#000000","#fcfcfc","#a4e4fc","#b8b8f8","#d8b8f8","#f8b8f8","#f8a8c0","#f0d0b0","#fce0a8","#f8d878","#d8f878","#b8f8b8","#b8f8d8","#00fcfc","#f8d8f8","#000000","#000000"];
// pack chr = 16 x 8KB; 4KB bank B lives at chr[B>>1] + (B&1)*4096.
export function chrBankBytes(chrBanks, bank4k) {
  const b = chrBanks[bank4k >> 1];
  if (!b) return null;
  return b.subarray((bank4k & 1) * 4096, (bank4k & 1) * 4096 + 4096);
}
export function decodeTile(bank4kBytes, tile) {
  const o = (tile & 255) * 16;
  const px = new Uint8Array(64);
  for (let y = 0; y < 8; y++) {
    const lo = bank4kBytes[o + y], hi = bank4kBytes[o + 8 + y];
    for (let x = 0; x < 8; x++) {
      const bit = 7 - x;
      px[y * 8 + x] = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
    }
  }
  return px;
}

