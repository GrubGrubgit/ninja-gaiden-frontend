// verify-sram-browser.mjs: assembled-build SRAM + editor proof (device-only).
// Real Chromium (chromedriver, SwiftShader) against tools/serve.js:
//  A) boot to NG-A-PASS in-page (ng.wasm + host contract, assembled build)
//  B) SRAM stage autosave: play via armed step() (START taps -> stage 1-1),
//     expect capture at gameplay entry, then death -> restore to the
//     autosave frame/hash WITHOUT consuming the stock life/continue flow
//  C) full page reload (same profile): autosave survives in IDB and
//     BM.sramRestore() reproduces the exact frame/hash
//  D) editor surface: ROM picker handler (testrom alias bytes through a
//     real File/change event), open #/editor, NG stats table populated
// Shots: build/sram-gameplay.png, build/sram-editor.png. Exit 1 on fail.
import { spawn } from "child_process";
import { writeFileSync, rmSync, statSync, mkdirSync } from "fs";
const PORT = 9516;
const BASE = "http://127.0.0.1:8901/";
const PROFILE = "build/profile-sram";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ck = (ok, name, extra) => { console.log((ok ? "PASS" : "FAIL") + " " + name + (extra ? " " + extra : "")); if (!ok) fails = 1; };
async function api(method, path, body) {
  const r = await fetch("http://127.0.0.1:" + PORT + path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json();
  if (j.status || (j.value && j.value.error)) throw new Error("wd " + method + " " + path + ": " + JSON.stringify(j.value).slice(0, 300));
  return j.value;
}
async function shot(sid, file) {
  const png = await api("GET", "/session/" + sid + "/screenshot");
  writeFileSync(file, Buffer.from(png, "base64"));
  console.log("shot " + file + " " + statSync(file).size + "B");
}
async function waitTitle(sid, prefix, tmo) {
  const t0 = Date.now();
  for (;;) {
    const t = await api("GET", "/session/" + sid + "/title");
    if (t.indexOf(prefix) === 0) return t;
    if (t.indexOf("FAIL") !== -1) throw new Error("page-fail title=" + t);
    if (Date.now() - t0 > tmo) throw new Error("timeout want " + prefix + " last=" + t);
    await sleep(700);
  }
}
async function execAsync(sid, script, args) {
  await api("POST", "/session/" + sid + "/timeouts", { script: 600000 });
  return await api("POST", "/session/" + sid + "/execute/async", { script, args: args || [] });
}
const srv = spawn("node", ["tools/serve.js"], { stdio: "ignore" });
rmSync(PROFILE, { recursive: true, force: true });
mkdirSync(PROFILE, { recursive: true });
const drv = spawn("chromedriver", ["--port=" + PORT, "--silent"], { stdio: "ignore" });
let sid = null;
try {
  await sleep(1500);
  const chromeArgs = ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required", "--window-size=1100,900", "--user-data-dir=" + PROFILE];
  const s = await api("POST", "/session", { capabilities: { alwaysMatch: { browserName: "chrome", "goog:chromeOptions": { args: chromeArgs }, "goog:loggingPrefs": { browser: "ALL" } } } });
  sid = s.sessionId;
  // ---- A: in-page assembled boot (NG-A self-test) ----
  await api("POST", "/session/" + sid + "/url", { url: BASE + "index.html?headless&test=ng-a" });
  const tA = await waitTitle(sid, "NG-A-PASS", 240000);
  ck(true, "in-page boot NG-A-PASS", tA);
  // ---- B: SRAM capture + death restore via armed step() ----
  const playScript = [
    "const cb = arguments[arguments.length - 1];",
    "(async () => {",
    "  const BM = window.BM;",
    "  const info = () => BM.sramInfo();",
    "  const maskFor = (f) => {",
    "    let m = 0;",
    "    if (f >= 300 && f < 3000 && (f - 300) % 300 < 12) m = 0x08;",
    "    if (f >= 3200) m = 0x80;",
    "    if (f >= 3400 && (f - 3400) % 150 < 10) m |= 0x01;",
    "    if (f >= 3600 && (f - 3600) % 260 < 10) m |= 0x02;",
    "    return m;",
    "  };",
    "  await BM.resetL2();",
    "  let guard = 0;",
    "  while (guard++ < 6000) {",
    "    await BM.stepL2(maskFor(info().frame));",
    "    const inf = info();",
    "    if (inf.autoFrame && inf.hp !== 0 && inf.frame > inf.autoFrame + 80) break;",
    "  }",
    "  const act = info();",
    "  guard = 0;",
    "  while (guard++ < 40000 && info().restores < 1) await BM.stepL2(maskFor(info().frame));",
    "  const end = info();",
    "  return { act: act, end: end, hashOk: end.hash === end.autoHash, frameOk: end.frame === end.autoFrame };",
    "})().then(r => cb(r)).catch(e => cb({ err: String((e && e.message) || e) }));",
  ].join("\n");
  const play = await execAsync(sid, playScript);
  console.log("play=" + JSON.stringify(play).slice(0, 600));
  if (play.err) throw new Error("play: " + play.err);
  ck(play.act && play.act.autoFrame > 0, "sram autosave captured at stage entry", play.act ? ("stage=" + play.act.stage + " autoFrame=" + play.act.autoFrame) : "");
  ck(play.act && play.act.captures >= 1, "capture count>=1");
  ck(play.end && play.end.restores >= 1, "death restored from autosave (no continue consumed)", play.end ? ("restores=" + play.end.restores) : "");
  ck(play.frameOk === true, "restore lands on autosave frame", play.end ? ("frame=" + play.end.frame + " autoFrame=" + play.end.autoFrame) : "");
  ck(play.hashOk === true, "restore hash == autosave hash");
  ck(play.end && play.end.lives === 2, "lives at autosave value 2 (death did not consume a life)", play.end ? ("lives=" + play.end.lives) : "");
  await api("POST", "/session/" + sid + "/execute/sync", { script: "try { return window.BM.shellScreenshot ? 'has-shot' : 'no-shot'; } catch (e) { return 'err'; }", args: [] }).catch(() => null);
  await sleep(400);
  await shot(sid, "build/sram-gameplay.png");
  const expFrame = play.end.autoFrame, expHash = play.end.autoHash;
  // ---- C: full reload persistence ----
  await api("POST", "/session/" + sid + "/url", { url: BASE + "index.html?headless&test=ng-a" });
  await waitTitle(sid, "NG-A-PASS", 240000);
  const restoreScript = [
    "const cb = arguments[arguments.length - 1];",
    "const expF = arguments[0], expH = arguments[1];",
    "(async () => {",
    "  const before = window.BM.sramInfo();",
    "  const ok = await window.BM.sramRestore();",
    "  const after = window.BM.sramInfo();",
    "  return { before: before, restoreOk: ok, after: after, frameOk: after.frame === expF, hashOk: after.hash === expH };",
    "})().then(r => cb(r)).catch(e => cb({ err: String((e && e.message) || e) }));",
  ].join("\n");
  const rel = await execAsync(sid, restoreScript, [expFrame, expHash]);
  console.log("reload-restore=" + JSON.stringify(rel).slice(0, 600));
  if (rel.err) throw new Error("reload-restore: " + rel.err);
  ck(rel.before && rel.before.autoFrame === expFrame, "autosave survived reload (IDB)", rel.before ? ("autoFrame=" + rel.before.autoFrame) : "");
  ck(rel.restoreOk === true && rel.frameOk === true, "post-reload restore lands on autosave frame");
  ck(rel.hashOk === true, "post-reload restore hash == autosave hash");
  // ---- D: editor surface via real picker handler ----
  await api("POST", "/session/" + sid + "/url", { url: BASE + "index.html" });
  await sleep(1500);
  const pickScript = [
    "const cb = arguments[arguments.length - 1];",
    "(async () => {",
    "  const resp = await fetch('testrom-ng.nes');",
    "  const buf = await resp.arrayBuffer();",
    "  const file = new File([buf], 'ng-usa.nes');",
    "  const inp = document.getElementById('romInput');",
    "  const dt = new DataTransfer();",
    "  dt.items.add(file);",
    "  inp.files = dt.files;",
    "  inp.dispatchEvent(new Event('change', { bubbles: true }));",
    "  return 'picked';",
    "})().then(r => cb(r)).catch(e => cb({ err: String((e && e.message) || e) }));",
  ].join("\n");
  const picked = await execAsync(sid, pickScript);
  if (picked.err) throw new Error("pick: " + picked.err);
  let meta = "";
  for (let i = 0; i < 60; i++) {
    meta = await api("POST", "/session/" + sid + "/execute/sync", { script: "return (document.getElementById('metaEl')||{}).textContent || '';", args: [] });
    if (meta && meta.length > 3) break;
    await sleep(700);
  }
  ck(meta.length > 3, "ROM picker loaded pack (metaEl)", meta.slice(0, 80));
  await api("POST", "/session/" + sid + "/execute/sync", { script: "document.getElementById('editorBtn').click(); return 'clicked';", args: [] });
  let ed = null;
  for (let i = 0; i < 40; i++) {
    ed = await api("POST", "/session/" + sid + "/execute/sync", { script: "const c = document.getElementById('ngEditorCtn'); const t = document.getElementById('ngDmgTbl'); return { hidden: !c || c.hidden, display: c ? getComputedStyle(c).display : 'none', rows: t ? t.querySelectorAll('tr').length : 0, status: (document.getElementById('ngEdStatus')||{}).textContent || '' };", args: [] });
    if (ed && ed.rows > 5 && ed.display !== 'none') break;
    await sleep(700);
  }
  console.log("editor=" + JSON.stringify(ed));
  ck(ed && ed.rows > 5, "NG editor opened in assembled build (stats table rows)", ed ? ("rows=" + ed.rows) : "");
  ck(ed && ed.display !== 'none', "editor container visible");
  await sleep(400);
  await shot(sid, "build/sram-editor.png");
  const logs = await api("POST", "/session/" + sid + "/log", { type: "browser" });
  const bad = logs.filter(e => e.level === "SEVERE" || /Uncaught|Failed to load/.test(e.message || ""));
  if (bad.length > 0) { console.log("CONSOLE-ERRORS:"); for (const e of bad.slice(0, 8)) console.log(String(e.message).slice(0, 300)); }
  ck(bad.length === 0, "console clean", bad.length + " severe");
} catch (e) {
  console.log("FAIL exception: " + e.message);
  fails = 1;
  if (sid) { try { await shot(sid, "build/sram-fail.png"); } catch (e2) {} }
} finally {
  if (sid) await api("DELETE", "/session/" + sid).catch(() => {});
  drv.kill();
  srv.kill();
}
console.log(fails ? "SRAM-BROWSER-FAIL" : "SRAM-BROWSER-PASS");
process.exit(fails);
