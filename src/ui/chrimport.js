// src/ui/chrimport.js -- CHR import bank labels (NG editor). Extracted from
// the former multi-game BM editor when this fork went NG-only: the NG
// editor imports a source CHR bank (from the stock NG pack) into the
// current edit bank, and labels each 4KB bank with its proven NG role.
import { ngChrBankLabel } from "../pack/ngchr.js";
export function chrImportBankLabel(game, bank) {
  return "NG " + ngChrBankLabel(bank | 0);
}

