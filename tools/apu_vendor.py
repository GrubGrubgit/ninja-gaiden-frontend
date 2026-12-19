# apu_vendor.py: NG APU ring injection (standalone fork).
# The vendored runtime.h is the NG wrapper (core include flattened to the
# vendored nes_runtime.h copy), and the $4000-$4017 WR logging goes into
# the vendored nes_runtime.h copy. Canonical ng-recomp/nes-core sources
# are never modified. Fails loudly on anchor drift.
# Usage: python3 tools/apu_vendor.py build/vendor_ng [ng]
# Resolution: NG_RECOMP / NES_CORE env, then sibling checkouts
# (../ng-recomp, ../nes-core, <ng-recomp>/../nes-core), then the canonical
# def7cmrvqe tree under $HOME or /data/data/com.termux/files/home.
import os, sys, pathlib
FE = pathlib.Path(__file__).resolve().parent.parent
A2 = "    if (a < 0x4020) return;"
R2 = ("    if (a >= 0x4000 && a < 0x4018) {\n"
      "        int _ah = apu_head & 255;\n"
      "        apu_ring[_ah].a = a; apu_ring[_ah].v = v;\n"
      "        apu_ring[_ah].c = (uint32_t)(cycles & 0xFFFFFFFFu);\n"
      "        apu_head++;\n"
      "    }\n"
      "    if (a < 0x4020) return;")
def pick(env_name, marker, candidates):
    v = os.environ.get(env_name)
    if v and (pathlib.Path(v) / marker).is_file():
        return pathlib.Path(v).resolve()
    for c in candidates:
        if c and (pathlib.Path(c) / marker).is_file():
            return pathlib.Path(c).resolve()
    raise SystemExit("missing %s (set %s=/path) - tried: %s" % (marker, env_name, ", ".join(str(c) for c in candidates)))
def main():
    vdir = pathlib.Path(sys.argv[1])
    game = sys.argv[2] if len(sys.argv) > 2 else "ng"
    assert game == "ng", game
    home = pathlib.Path(os.environ.get("HOME", ""))
    real = pathlib.Path("/data/data/com.termux/files/home")
    canon = "storage/AiAgent/def7cmrvqe"
    ng_root = pick("NG_RECOMP", "tools/lift/runtime.h", [FE.parent / "ng-recomp", FE.parent / "def7cmrvqe" / "ng-recomp", home / canon / "ng-recomp", real / canon / "ng-recomp"])
    wrapper = ng_root / "tools" / "lift" / "runtime.h"
    rt = wrapper.read_text()
    assert ('#define GAME_ID "ng"') in rt, "wrapper game drift: %s" % wrapper
    _rel = '#include "../../../nes-core/nes_runtime.h"'
    assert rt.count(_rel) == 1, "wrapper core-include drift: %s" % wrapper
    vdir.mkdir(parents=True, exist_ok=True)
    (vdir / "runtime.h").write_text(rt.replace(_rel, '#include "nes_runtime.h"'))
    core_root = pick("NES_CORE", "nes_runtime.h", [FE.parent / "nes-core", ng_root.parent / "nes-core", home / canon / "nes-core", real / canon / "nes-core"])
    nc = (core_root / "nes_runtime.h").read_text()
    assert "ApuEv apu_ring[256];" in nc, "core must carry the APU ring"
    assert nc.count(A2) == 1, "core WR anchor drift"
    (vdir / "nes_runtime.h").write_text(nc.replace(A2, R2))
    print("apu ring injected: %s + nes_runtime.h (ng-recomp=%s nes-core=%s)" % (vdir / "runtime.h", ng_root, core_root))
main()
