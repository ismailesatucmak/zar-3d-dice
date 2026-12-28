# Faz 4 — Paketleme Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uygulama telefona APK olarak kurulur ve internetsiz çalışır; tarayıcıdan açıldığında da internetsiz çalışır (PWA); PC'de geniş ekran düzeni ve klavye kısayolları vardır; büyük atışlarda ekran donmaz.

**Architecture:** Fizik simülasyonu ve görsel plan bir Web Worker'a taşınır; sonuç yine ana iş parçacığında güvenli RNG ile önceden belirlenir (adillik §5 değişmez), worker yalnızca animasyonu üretir. PWA için `vite-plugin-pwa` (Workbox, `generateSW`) tüm derleme çıktısını ve dokuları önbelleğe alır. APK, Capacitor 8 ile aynı `dist/` çıktısını Android WebView'a paketler; WebView'da service worker kaydedilmez. PC düzeni yalnızca CSS medya sorgusudur; kısayollar saf bir eşleme fonksiyonu + tek bir `keydown` dinleyicisidir.

**Tech Stack:** Vite 8, TypeScript, three, cannon-es, Web Worker (Vite `?worker`), vite-plugin-pwa 2 + workbox-window 7, Capacitor 8.6 (core/cli/android), Android SDK 36 + JDK 21 (yerelde kurulu), sharp (ikon üretimi), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-13-zar-uygulamasi-design.md` (§7 PC düzeni, §10 hosting notu, §11 Faz 4, §12)

## Global Constraints

- Arayüz metni Türkçe. Uygulama adı: **Zar**.
- Ağ bağlantısı gerekmez: APK ve önbelleğe alınmış PWA, ilk açılıştan sonra internetsiz tam çalışır (dokular dahil).
- Adillik (§5) değişmez: sonuç worker'a gönderilmeden önce belirlenir; worker sonucu değiştiremez, yalnızca kayıt ve yüz döndürmesi üretir.
- Worker kullanılamazsa (eski tarayıcı, hata) aynı plan ana iş parçacığında üretilir; atış asla takılmaz.
- Telefon düzeni değişmez; PC düzeni yalnızca geniş ekranda (≥ 900 px genişlik ve yatay) devreye girer.
- Testler PowerShell'den (`npm test`).

## Kararlar (Claude'un)

- **APK:** imzasız değil, Android'in standart **debug** anahtarıyla imzalı APK (`assembleDebug`). Yalnızca kişisel kullanım olduğu için Play Store/sürüm imzası gerekmez. Paket kimliği `com.zar.dnd`, ad "Zar", dikey yön kilitli, `VIBRATE` izni.
- **İkon:** koyu ahşap zemin üzerinde pirinç renkli d20 silüeti; tek SVG kaynaktan tüm boyutlar (PWA, favicon, Android mipmap ve adaptive foreground) üretilir.
- **Hosting:** spec §10 "hosting seçimi Faz 4'te" diyor. Kişisel kullanım + APK olduğu için hosting **yapılmaz**; PC'de `npm run preview` ile açılır, istenirse `dist/` herhangi bir statik sunucuya kopyalanabilir. Bu karar kod gerektirmez, README'ye yazılır.
- **Kısayollar** (yazı alanı dışında): `A` Avantaj, `D` Dezavantaj, `K` Kritik, `R` son atışı tekrarla, `/` formül kutusuna odaklan. Formül kutusunda: `Enter` at, `↑`/`↓` geçmişteki formüller arasında gezin, `Esc` kutuyu temizle. Geniş düzende ekranın altında kısa bir kısayol satırı görünür.

## Review Focus

1. Worker'dan dönen plan, ana iş parçacığında üretilenle aynı biçimde olmalı: her zarda görünen yüz = belirlenen sonuç (Faz 1 adillik testi worker yolu için de geçmeli).
2. Hızlı ardışık atışta eski atışın worker cevabı geç gelirse oynatılmamalı (yalnızca son atış oynar).
3. Service worker güncellemesi: yeni sürüm yayınlandığında eski önbellek takılı kalmamalı (`autoUpdate`), APK'da service worker hiç kaydedilmemeli.
4. Kısayollar yazı yazarken tetiklenmemeli (formül, kayıt adı alanları; Türkçe klavyede `İ/ı` gibi tuşlar sorun çıkarmamalı); açık bir diyalog varken masa kısayolları çalışmamalı.
5. Android WebView'da ses (AudioContext) ve titreşim çalışmalı; WebView'da `localStorage` kalıcı olmalı.

---

### Task 1: Fizik ve görsel planı Web Worker'a taşı

**Files:**
- Create: `src/roll/planCodec.ts`, `src/roll/plan.worker.ts`, `src/roll/planner.ts`
- Modify: `src/roll/rollController.ts`, `src/ui/app.ts`
- Test: `tests/roll/planCodec.test.ts`, `tests/roll/planner.test.ts`, `tests/roll/rollController.test.ts` (ekle), `e2e/responsive.spec.ts`

**Interfaces:**
- Consumes: `planVisuals(result, bounds, rand)`, `VisualPlan`, `RollResult`, `TableBounds` (Faz 1)
- Produces:
  - `type PlanData` — yapılandırılmış kopyalanabilir biçim: `meshOffset` → `[x, y, z, w]`, kayıtlar `Float32Array` olarak kalır.
  - `encodePlan(plan: VisualPlan): { data: PlanData; transfer: ArrayBuffer[] }`, `decodePlan(data: PlanData): VisualPlan`
  - `type Planner = (result: RollResult, bounds: TableBounds) => Promise<VisualPlan>`
  - `createWorkerPlanner(makeWorker?: () => Worker): Planner` — istek kimliğiyle eşleştirir; worker oluşturulamaz/hata verir/`WORKER_TIMEOUT_MS` (10 sn) içinde cevap vermezse o istek için `planVisuals` ile ana iş parçacığında üretir ve worker'ı bir daha kullanmaz.
  - `syncPlanner: Planner` (testler ve yedek)
  - `new RollController(scene, rng?, yieldToPaint?, planner = syncPlanner)`; `roll` planı `await planner(...)` ile alır ve **await sonrası** `id !== this.seq` ise oynatmaz (`latest: false`).
  - Worker girişi: `{ id, result, bounds }` alır, `{ id, plan: PlanData }` veya `{ id, error }` döner (transfer listesiyle).

- [ ] **Step 1: Write the failing tests**:
  - codec: `round-trips a 3-wave plan` (kayıt dizileri ve quaternion'lar eşit), `transfer list holds every recording buffer once`
  - codec + adillik: `decoded plans still show the decided value on every die` (Faz 1 `plan.test.ts` görünen-yüz yardımcısı, her zar tipi 20 atış, encode→decode sonrası)
  - planner: sahte worker ile `matches replies by id`, `falls back to planVisuals when the worker errors`, `falls back when the worker never answers` (sahte zamanlayıcı), `falls back when no Worker exists`
  - controller: `a roll whose plan arrives after a newer roll started is not played`
  - e2e `responsive.spec.ts`: 4× CPU kısıtlamasında `20d20` atılırken `requestAnimationFrame` aralıklarının en büyüğü < 250 ms (ana iş parçacığı donmuyor); sonuç yine görünür.
- [ ] **Step 2: Run** → FAIL
- [ ] **Step 3: Implement** — worker `import PlanWorker from './plan.worker?worker'`.
- [ ] **Step 4: Run** `npm test`, `npm run build`, `npx playwright test` → PASS
- [ ] **Step 5: Commit** `perf: fizik simülasyonu Web Worker'da`

### Task 2: Uygulama ikonu

**Files:**
- Create: `assets/icon.svg`, `scripts/make-icons.mjs`, `public/icons/*`, `public/favicon.svg`
- Modify: `package.json` (`"icons": "node scripts/make-icons.mjs"`), `index.html` (favicon, apple-touch-icon, theme-color)

**Interfaces:**
- Produces: `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png` (güvenli alan %80), `apple-touch-180.png`; Task 4 için `scripts/make-icons.mjs --android <resDir>` mipmap (48/72/96/144/192) ve adaptive foreground (108dp: 108/162/216/324/432) PNG'lerini yazar.

- [ ] **Step 1:** SVG ikon çiz (d20 altıgen silüeti + "20", pirinç `#d4a73c` / koyu ahşap `#1d1712`).
- [ ] **Step 2: Run** `npm run icons` → dosyalar oluşur; boyutları `sharp` metadata ile doğrula (betik sonunda yazdırır).
- [ ] **Step 3:** İkonu gözle kontrol et (küçük boyutta okunuyor mu).
- [ ] **Step 4: Commit** `chore: uygulama ikonu`

### Task 3: PWA — internetsiz çalışma

**Files:**
- Modify: `package.json` (`vite-plugin-pwa`, `workbox-window`), `vite.config.ts`, `src/main.ts`, `index.html`
- Create: `src/pwa.ts`
- Test: `e2e/offline.spec.ts`

**Interfaces:**
- Produces:
  - Manifest: `name: 'Zar — DnD zar atıcı'`, `short_name: 'Zar'`, `lang: 'tr'`, `display: 'standalone'`, `background_color`/`theme_color` `#14100d`, ikonlar Task 2'den.
  - Workbox `globPatterns: ['**/*.{js,css,html,svg,png,jpg,webmanifest}']`, `maximumFileSizeToCacheInBytes` bundle'ı kapsayacak kadar (≥ 3 MB).
  - `registerPwa(): void` — `registerType: 'autoUpdate'`; `window.Capacitor?.isNativePlatform?.()` ise hiçbir şey yapmaz.

- [ ] **Step 1: Write the failing e2e** — `offline.spec.ts`:
  - `installs a service worker` (`navigator.serviceWorker.ready` çözülür)
  - `works offline after the first visit`: ilk ziyaret → SW hazır → `context.setOffline(true)` → yeniden yükle → `3d6` atılır, sonuç görünür; ayarlardan `ahsap` seçilir ve `ahsap-color.jpg` isteği hatasız (Playwright `response.ok()` ya da `requestfailed` yok)
  - `serves a valid manifest` (`/manifest.webmanifest` JSON, `short_name === 'Zar'`, 192 ve 512 ikon)
- [ ] **Step 2: Run** → FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** tüm suite → PASS
- [ ] **Step 5: Commit** `feat: PWA, internetsiz çalışma`

### Task 4: PC düzeni ve klavye kısayolları

**Files:**
- Create: `src/ui/shortcuts.ts`
- Modify: `src/ui/app.ts`, `src/ui/formulaBar.ts` (geçmişte gezinme), `src/ui/rollMods.ts` (`toggle(key)`), `src/ui/styles.css`, `playwright.config.ts` (ikinci proje: `desktop`, Desktop Chrome 1440×900, yalnız `e2e/desktop.spec.ts`; Pixel 7 projesi bu dosyayı yoksayar)
- Test: `tests/ui/shortcuts.test.ts`, `e2e/desktop.spec.ts`

**Interfaces:**
- Produces:
  - `type ShortcutAction = 'adv' | 'dis' | 'crit' | 'reroll' | 'focus' | null`
  - `shortcutFor(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }, ctx: { typing: boolean; dialogOpen: boolean }): ShortcutAction` — yazarken, diyalog açıkken ya da Ctrl/Meta/Alt basılıyken `null`; harfler büyük/küçük ve Türkçe büyük harf (`'A'`, `'D'`, `'K'`, `'R'`) için çalışır.
  - `RollModsControl.toggle(key: 'adv' | 'dis' | 'crit'): void`
  - `FormulaBar` içinde `↑`/`↓`: `historyFormulas()` geri çağırmasıyla en yeniden eskiye gezer; yazılmış metin ilk `↑`'da saklanır, en alta inince geri gelir. `Esc` kutuyu temizler.
  - CSS `@media (min-width: 900px) and (orientation: landscape)`: `#app` iki sütun (`grid-template-columns: 1fr 400px`); masa solda tam yükseklik, kontroller + geçmiş sağda; kısayol ipucu satırı (`.shortcut-hint`) yalnız bu düzende görünür.

- [ ] **Step 1: Write the failing tests**:
  - unit: her eylem için doğru tuş, `typing` iken `null`, `dialogOpen` iken `null`, `ctrl+r` → `null`, büyük harf çalışır, bilinmeyen tuş `null`
  - e2e desktop: `two-column layout: table on the left, controls on the right` (bounding box), `A then Enter on 1d20+3 rolls 2d20kh1+3`, `R rerolls the last formula`, `/ focuses the formula box`, `↑ walks history formulas, ↓ comes back to the typed text`, `typing "a" in the formula box does not toggle advantage`, `Escape clears the formula box`
- [ ] **Step 2: Run** → FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** `npm test`, `npx playwright test` (iki proje) → PASS
- [ ] **Step 5: Commit** `feat: PC düzeni ve klavye kısayolları`

### Task 5: Android APK (Capacitor)

**Files:**
- Create: `capacitor.config.ts`, `android/` (Capacitor üretir; `android/app/build`, `.gradle` vb. `.gitignore`'a), `scripts/build-apk.mjs`, `README.md`
- Modify: `package.json` (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`; `"apk": "node scripts/build-apk.mjs"`), `android/app/src/main/AndroidManifest.xml` (`VIBRATE`, `screenOrientation="portrait"`), `.gitignore`

**Interfaces:**
- Consumes: `dist/` (Task 1–4), ikon betiği `--android` modu (Task 2)
- Produces: `npm run apk` → `npm run build` → `npx cap sync android` → ikonları `android/app/src/main/res`'e yaz → `gradlew assembleDebug` (JAVA_HOME ve `sdk.dir` betikte bulunur: `JAVA_HOME` yoksa `C:\Program Files\Android\Android Studio\jbr` veya `C:\Program Files\Java\jdk-21`; SDK `%LOCALAPPDATA%\Android\Sdk`) → `release/zar.apk`.
- `capacitor.config.ts`: `appId: 'com.zar.dnd'`, `appName: 'Zar'`, `webDir: 'dist'`, `android.backgroundColor: '#14100d'`.

- [ ] **Step 1:** Capacitor kur, `npx cap add android`, manifest ve yapılandırma.
- [ ] **Step 2: Run** `npm run apk` → `release/zar.apk` oluşur.
- [ ] **Step 3: Verify** — `aapt dump badging release/zar.apk` (build-tools 36): paket `com.zar.dnd`, etiket `Zar`, `android.permission.VIBRATE`, `minSdkVersion` ≤ 26.
- [ ] **Step 4: Verify on emulator** (kurulu sistem imajı varsa): AVD başlat, `adb install`, uygulamayı aç, ağ kapalıyken (`adb shell svc wifi disable; svc data disable`) `1d20` at, `adb exec-out screencap` ile ekran görüntüsü; sonuç görünüyor, dokular yüklü. Emülatör yoksa bu adım kullanıcının telefonuna bırakılır ve son mesajda söylenir.
- [ ] **Step 5:** README: APK'yı telefona kurma (USB/dosya aktarımı, "bilinmeyen kaynaklar"), PC'de çalıştırma, `npm run apk`.
- [ ] **Step 6: Commit** `feat: Android APK paketi`
