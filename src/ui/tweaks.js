// src/ui/tweaks.js -- NG Redux toggle + tune panel (wasm engine only).
// Built dynamically by app.js wiring (no index.html change). Redux/pin
// writes go through ng_redux_set/ng_tw_set at spawn and (when pinned)
// per frame via the host cheatsApply hook. Values persist in prefs.
// NG-only fork: the former BM/FQ/JTS cheat panels left with those engines.
import { loadPrefs, savePrefs } from "./prefs.js";

function numInput(parent, label, value, min, max, onSet) {
  const lab = document.createElement("label");
  lab.textContent = label + " ";
  const inp = document.createElement("input");
  inp.type = "number"; inp.min = String(min); inp.max = String(max);
  inp.value = String(value); inp.style.width = "56px";
  inp.addEventListener("change", () => {
    let v = Math.round(Number(inp.value));
    if (!(v >= min)) v = min;
    if (v > max) v = max;
    inp.value = String(v);
    onSet(v);
  });
  lab.appendChild(inp);
  parent.appendChild(lab);
  return inp;
}
function checkBox(parent, label, value, onSet) {
  const lab = document.createElement("label");
  const inp = document.createElement("input");
  inp.type = "checkbox"; inp.checked = !!value;
  inp.addEventListener("change", () => onSet(!!inp.checked));
  lab.appendChild(inp);
  lab.appendChild(document.createTextNode(" " + label));
  parent.appendChild(lab);
  return inp;
}
function btn(parent, label, onClick) {
  const b = document.createElement("button");
  b.textContent = label;
  b.addEventListener("click", () => { try { onClick(); } catch (e) {} });
  parent.appendChild(b);
  return b;
}
function row(parent) {
  const d = document.createElement("div");
  d.className = "shellRow";
  parent.appendChild(d);
  return d;
}

// ---- NG Redux toggle + tune (wasm engine only) ----
export const ngCheatState = { redux: false, bird: 3, knock: 1, drift: 0, wrap: 16, pinCustom: false };
function ngPersist() {
  try {
    const p = loadPrefs();
    p.ngRedux = !!ngCheatState.redux;
    p.ngPin = !!ngCheatState.pinCustom;
    p.ngBird = ngCheatState.bird | 0;
    p.ngKnock = ngCheatState.knock | 0;
    p.ngDrift = ngCheatState.drift | 0;
    p.ngWrap = ngCheatState.wrap | 0;
    savePrefs(p);
  } catch (e) {}
}
try {
  const ip = loadPrefs();
  ngCheatState.redux = !!ip.ngRedux;
  ngCheatState.pinCustom = !!ip.ngPin;
  ngCheatState.bird = Math.max(0, Math.min(255, ip.ngBird | 0));
  ngCheatState.knock = Math.max(0, Math.min(255, ip.ngKnock | 0));
  ngCheatState.drift = Math.max(0, Math.min(255, ip.ngDrift | 0));
  ngCheatState.wrap = Math.max(0, Math.min(255, ip.ngWrap | 0));
} catch (e) {}
export function applyNGTweaks(ex) {
  if (!ex) return;
  const s = ngCheatState;
  if (typeof ex.ng_redux_set !== "function") return;
  if (s.redux) { ex.ng_redux_set(1); return; }
  if (s.pinCustom && typeof ex.ng_tw_set === "function") {
    ex.ng_tw_set(0, s.bird); ex.ng_tw_set(1, s.knock); ex.ng_tw_set(2, s.drift); ex.ng_tw_set(3, s.wrap);
  }
}
export function buildNGTweaksPanel(env) {
  const log = env.log || (() => {});
  const ram = () => { try { return env.ram() || null; } catch (e) { return null; } };
  const anchor = document.getElementById("logEl");
  if (!anchor) { log("ng tweaks: logEl missing"); return; }
  const det = document.createElement("details");
  det.id = "ngTweaksCtn";
  const sum = document.createElement("summary");
  sum.textContent = "NG Redux + tune (wasm engine only)";
  sum.style.cssText = "cursor:pointer;padding:8px;background:#223;font-size:16px";
  det.appendChild(sum);
  const s = ngCheatState;
  let r = row(det);
  const info = document.createElement("span");
  info.textContent = "ROM auto-detects on boot; toggle overrides. base 3/1/0/16 redux 1/0/1/18.";
  info.style.cssText = "font-size:12px;opacity:0.8";
  r.appendChild(info);
  r = row(det);
  let pinBox = null;
  const reduxBox = checkBox(r, "Redux mode", s.redux, (v) => {
    s.redux = !!v;
    ngPersist();
    const ex = ram();
    if (ex) {
      if (s.redux) { ex.ng_redux_set(1); log("ng: redux ON"); }
      else { s.pinCustom = false; if (pinBox) pinBox.checked = false; ex.ng_tweaks_from_rom(); log("ng: redux OFF (ROM values)"); }
    } else log("ng: redux " + (s.redux ? "ON (applies on Start)" : "OFF"));
  });
  r = row(det);
  const bInp = numInput(r, "bird dmg", s.bird, 0, 255, (v) => { s.bird = v; ngPersist(); });
  btn(r, "Set", () => {
    const ex = ram(); if (!ex) return log("ng tweaks: start the game first (wasm)");
    s.bird = Math.max(0, Math.min(255, Math.round(Number(bInp.value)) || 0));
    if (s.redux) { s.redux = false; reduxBox.checked = false; }
    ngPersist(); ex.ng_tw_set(0, s.bird); log("ng: bird=" + s.bird);
  });
  r = row(det);
  const kInp = numInput(r, "knockback", s.knock, 0, 255, (v) => { s.knock = v; ngPersist(); });
  btn(r, "Set", () => {
    const ex = ram(); if (!ex) return log("ng tweaks: start the game first (wasm)");
    s.knock = Math.max(0, Math.min(255, Math.round(Number(kInp.value)) || 0));
    if (s.redux) { s.redux = false; reduxBox.checked = false; }
    ngPersist(); ex.ng_tw_set(1, s.knock); log("ng: knock=" + s.knock);
  });
  r = row(det);
  const dInp = numInput(r, "drift", s.drift, 0, 255, (v) => { s.drift = v; ngPersist(); });
  btn(r, "Set", () => {
    const ex = ram(); if (!ex) return log("ng tweaks: start the game first (wasm)");
    s.drift = Math.max(0, Math.min(255, Math.round(Number(dInp.value)) || 0));
    if (s.redux) { s.redux = false; reduxBox.checked = false; }
    ngPersist(); ex.ng_tw_set(2, s.drift); log("ng: drift=" + s.drift);
  });
  r = row(det);
  const wInp = numInput(r, "wrap", s.wrap, 0, 255, (v) => { s.wrap = v; ngPersist(); });
  btn(r, "Set", () => {
    const ex = ram(); if (!ex) return log("ng tweaks: start the game first (wasm)");
    s.wrap = Math.max(0, Math.min(255, Math.round(Number(wInp.value)) || 0));
    if (s.redux) { s.redux = false; reduxBox.checked = false; }
    ngPersist(); ex.ng_tw_set(3, s.wrap); log("ng: wrap=" + s.wrap);
  });
  r = row(det);
  btn(r, "Base", () => {
    const ex = ram(); if (!ex) return log("ng tweaks: start the game first (wasm)");
    s.redux = false; reduxBox.checked = false;
    s.bird = 3; s.knock = 1; s.drift = 0; s.wrap = 16; s.pinCustom = false; if (pinBox) pinBox.checked = false;
    bInp.value = "3"; kInp.value = "1"; dInp.value = "0"; wInp.value = "16";
    ngPersist(); ex.ng_tweaks_from_rom(); log("ng: base restored");
  });
  btn(r, "Redux", () => {
    const ex = ram(); if (!ex) return log("ng tweaks: start the game first (wasm)");
    s.redux = true; reduxBox.checked = true;
    s.bird = 1; s.knock = 0; s.drift = 1; s.wrap = 18; s.pinCustom = false; if (pinBox) pinBox.checked = false;
    bInp.value = "1"; kInp.value = "0"; dInp.value = "1"; wInp.value = "18";
    ngPersist(); ex.ng_redux_set(1); log("ng: redux applied");
  });
  pinBox = checkBox(r, "pin custom every frame", s.pinCustom, (v) => { s.pinCustom = !!v; ngPersist(); log("ng: pin custom " + (s.pinCustom ? "on" : "off")); });
  anchor.before(det);
  return det;
}
