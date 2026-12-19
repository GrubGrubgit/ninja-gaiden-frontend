# Packaging - NG-Web (Cordova APK)

One shared offline web bundle feeds the installable APK.

Frontend (index.html, src/, build/ng.wasm, manifest, sw.js)
  -> make-www.py -> dist/www/ (offline, Cordova WebView-safe)
    -> cordova-build.sh -> dist/cordova/.../app-debug.apk

make-www.py patches one anchor and fails loudly if it vanishes:
- index.html INAPP detection also true under Cordova (window.cordova,
  file: protocol, localhost host) so the APK never registers the browser
  PWA service worker.
- sw.js VERSION stamped to --version (browser PWA only).
- Refuses to build if any https:// URL survives in shipped HTML/JS.
- Requires build/ng.wasm only (build it first: sh tools/build_ng.sh).

Pinned: SDK platforms;android-36 + build-tools;36.0.0,
  cordova-android 15.1.0, JDK 17, minSdk 29, targetSdk 36.
Widget id dev.ngweb.frontend.
NOTE: debug signatures differ per signing key, so first Cordova install
may need any earlier multi-game BM-Web build uninstalled first (different
package id dev.ngweb.frontend, so Android treats NG-Web as a new app).

Build:
  sh tools/build_ng.sh
  python3 tools/packaging/make-www.py --version 1.0.0
  nohup sh tools/packaging/cordova-build.sh > ~/.packaging-logs/ng-cordova-build.log 2>&1 &
  poll with: tail ~/.packaging-logs/ng-cordova-build.log

Output lands in Downloads as NG-Web-cordova-debug.apk (tap to install).

Why Cordova: Cordova owns the WebView, asset serving, and file chooser.
android/ (hand-built aapt2/d8/apksigner + MainActivity/LocalServer) stays
intact as fallback; Cordova is the primary APK path.
