#!/bin/sh
# build_ng.sh: NG wasm build (pilot TU banks 3-7 + runtime, trap rewrite, freestanding).
# Standalone-fork build: engine sources come from an ng-recomp checkout.
# NG_RECOMP resolution: $NG_RECOMP, ../ng-recomp (sibling checkout),
# $HOME/storage/AiAgent/def7cmrvqe/ng-recomp, then the same canonical tree
# under /data/data/com.termux/files/home. NES_CORE resolution: $NES_CORE,
# ../nes-core, <ng-recomp>/../nes-core, then the canonical nes-core paths.
# Canonical sources are only READ; every output lands in this repo build/.
set -e
cd "$(dirname "$0")/.."
pick_dir() {
  _env="$1"; _marker="$2"; shift 2
  if [ -n "$_env" ] && [ -f "$_env/$_marker" ]; then echo "$_env"; return 0; fi
  for _d in "$@"; do
    if [ -n "$_d" ] && [ -f "$_d/$_marker" ]; then echo "$_d"; return 0; fi
  done
  return 1
}
NG=$(pick_dir "${NG_RECOMP:-}" "tools/lift/build/bank3.c" "../ng-recomp" "$HOME/storage/AiAgent/def7cmrvqe/ng-recomp" "/data/data/com.termux/files/home/storage/AiAgent/def7cmrvqe/ng-recomp") || { echo "missing ng-recomp checkout (set NG_RECOMP=/path/to/ng-recomp)" >&2; exit 1; }
NES=$(pick_dir "${NES_CORE:-}" "nes_runtime.h" "../nes-core" "$NG/../nes-core" "$HOME/storage/AiAgent/def7cmrvqe/nes-core" "/data/data/com.termux/files/home/storage/AiAgent/def7cmrvqe/nes-core") || { echo "missing nes-core (set NES_CORE=/path/to/nes-core)" >&2; exit 1; }
export NG_RECOMP="$NG" NES_CORE="$NES"
echo "ng-recomp: $NG"
echo "nes-core: $NES"
for b in 3 4 5 6 7; do
  if [ ! -f "$NG/tools/lift/build/bank$b.c" ]; then echo "missing NG bank lift output" >&2; exit 1; fi
done
if [ ! -f "$NG/tools/lift/runtime.h" ]; then echo "missing NG runtime.h" >&2; exit 1; fi
echo "ng TU source: $NG/tools/lift/build"
mkdir -p build/vendor_ng
python3 tools/apu_vendor.py build/vendor_ng ng
python3 - "$NG" build/vendor_ng <<PYEOF
import sys
ng, vd = sys.argv[1], sys.argv[2]
q = chr(34)
inc = chr(35) + "include " + q + "runtime.h" + q
out = []
for b in ["3", "4", "5", "6", "7"]:
    s = open(ng + "/tools/lift/build/bank" + b + ".c").read()
    assert s.count(inc) == 1, "bank" + b + " include drift"
    out.append(s.replace(inc, ""))
body = "".join(out)
n = body.count("__builtin_trap();")
body = body.replace("__builtin_trap();", "ng_trap(__func__);")
open(vd + "/combined_ng.c", "w").write('#include "runtime.h"' + chr(10) + body)
print("ng traps rewritten:", n)
PYEOF
python3 tools/ng_vendor.py
clang --target=wasm32-unknown-unknown ${O_LEVEL:--O1} -mtail-call -ffreestanding -nostdlib -c -Itools/wasm-shim -Ibuild/vendor_ng src/core/ng_api.c -o build/ng.o
wasm-ld --no-entry --export-all --no-gc-sections --allow-undefined build/ng.o -o build/ng.wasm
ls -la build/ng.wasm
