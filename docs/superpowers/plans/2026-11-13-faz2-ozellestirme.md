# Faz 2 — Özelleştirme Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 6 hazır zar teması ve 5 masa zemini; seçim anında uygulanır ve kalıcıdır.

**Architecture:** Temalar `src/themes/` altında saf veri modülleridir; görsel katman (`labelTexture`, `dieMesh`, `scene`) bu veriyi tüketir. Zar desenleri canvas'ta prosedürel çizilir (tohumlu, deterministik); zemin dokuları ambientCG'den (CC0) bir kez indirilip 512 px'e küçültülerek `public/textures/` altına konur ve yalnızca seçilen zemin yüklenir. Ayarlar `localStorage`'da `zar.settings.v1` anahtarıyla saklanır.

**Tech Stack:** Vite + TypeScript, three, Vitest (node), Playwright (Pixel 7), `sharp` (yalnızca doku hazırlama betiği, devDependency).

**Spec:** `docs/superpowers/specs/2026-11-13-zar-uygulamasi-design.md` (§8 Temalar, §11 Faz 2, §12 Kısıtlar)

## Global Constraints

- Arayüz metni Türkçe.
- Varlıklar yalnızca CC0 / MIT / OFL; kaynak ve lisans `public/textures/LICENSES.md`'de.
- Ağ bağlantısı gerekmez: dokular uygulamayla paketlenir, çalışma anında dış istek yok.
- Yeni tema eklemek yalnızca veri değişikliğidir (§8).
- Adillik mekanizmasına (§5) dokunulmaz: tema yalnızca görünüşü değiştirir.
- Atış animasyonu ≤ 3 sn; tema/zemin değişimi masada anında görünür.
- Testler PowerShell'den çalıştırılır (`npm test`), Git Bash'ten değil.

## Review Focus

1. Okunabilirlik: her temada rakam/gövde kontrastı ≥ 4.5:1 olmalı; yarı saydam temada da rakam seçilebilmeli.
2. Soluklaşma (yeniden atılan zar) yarı saydam temada da ayırt edilebilmeli: soluk opaklık, temanın opaklığından belirgin düşük.
3. Bozuk/eski ayar (`zar.settings.v1` içinde bilinmeyen id, bozuk JSON, erişilemeyen depolama) uygulamayı bozmamalı: varsayılana düşer.
4. Zemin dokusu yüklenemezse masa düz renkte kalır, atış çalışmaya devam eder.
5. Atış sırasında tema değişirse animasyon kesilmez; yeni tema ekrandaki zarlara da uygulanır.

---

### Task 1: Tema verisi

**Files:**
- Create: `src/themes/types.ts`, `src/themes/diceThemes.ts`, `src/themes/surfaces.ts`
- Test: `tests/themes/themes.test.ts`

**Interfaces:**
- Produces:
  - `type DicePattern = 'none' | 'marble' | 'speckle'`
  - `type DiceTheme = { id: string; name: string; body: string; ink: string; font: string; pattern: DicePattern; patternColor: string; roughness: number; metalness: number; opacity: number; clearcoat: number }`
  - `type Surface = { id: string; name: string; color: string; map: string | null; normalMap: string | null; tileSize: number }` (`map` yolu `textures/...`, `tileSize` dünya birimi cinsinden bir doku tekrarının boyu)
  - `DICE_THEMES: readonly DiceTheme[]`, `DEFAULT_DICE_THEME_ID = 'klasik'`
  - `SURFACES: readonly Surface[]`, `DEFAULT_SURFACE_ID = 'kece'`
  - `contrastRatio(a: string, b: string): number` (WCAG göreli parlaklık, `#rrggbb`)

Temalar (id — ad — gövde / rakam — not):
`klasik` Fildişi `#efe6d2`/`#1b1712` mat · `yakut` Yakut `#9b1b22`/`#f6e7c8` parlak · `obsidyen` Obsidyen `#17141c`/`#d4a73c` parlak, hafif metalik · `mermer` Mermer `#e9e7e2`/`#2a2a2e` desen `marble` · `kemik` Kemik `#d8c9a3`/`#3b2a1a` desen `speckle`, mat · `kristal` Mor Kristal `#6b3fa0`/`#f6efff` opacity 0.82, clearcoat 1.
Zeminler: `kece` Yeşil Keçe (renk `#2f5d3a`, yalnızca kumaş normal haritası) · `ahsap` Koyu Ahşap · `tas` Taş · `deri` Deri · `parsomen` Parşömen.

- [ ] **Step 1: Write the failing test** — `tests/themes/themes.test.ts`:
  - `has 6 dice themes and 5 surfaces with unique ids`
  - `defaults exist in their lists`
  - `every dice theme has ink/body contrast >= 4.5` (`contrastRatio(t.ink, t.body) >= 4.5`)
  - `contrastRatio('#000000', '#ffffff')` ≈ 21, aynı renk → 1
  - `opacity in (0.5, 1], roughness/metalness/clearcoat in [0, 1]`
  - `surface map paths start with 'textures/' or are null`
- [ ] **Step 2: Run** `npm test -- tests/themes` → FAIL (modül yok)
- [ ] **Step 3: Implement** the three files.
- [ ] **Step 4: Run** `npm test -- tests/themes` → PASS
- [ ] **Step 5: Commit** `feat: zar teması ve zemin verisi`

### Task 2: Ayar deposu

**Files:**
- Create: `src/storage/settings.ts`
- Test: `tests/storage/settings.test.ts`

**Interfaces:**
- Consumes: `DICE_THEMES`, `SURFACES`, varsayılan id'ler (Task 1)
- Produces: `type Settings = { diceTheme: string; surface: string }`, `type SettingsStore = { get(): Settings; set(patch: Partial<Settings>): Settings }`, `createSettingsStore(storage: Storage | null): SettingsStore` — anahtar `zar.settings.v1`; `storage` null ise yalnızca bellekte.

- [ ] **Step 1: Write the failing test**:
  - `returns defaults when empty`
  - `persists set() across store instances` (aynı fake storage ile yeni store)
  - `unknown theme id falls back to default, valid surface kept`
  - `corrupt JSON → defaults`
  - `setItem throwing does not throw; value kept in memory`
  - `set() with unknown id is ignored for that field`
  - `null storage works in memory`
- [ ] **Step 2: Run** `npm test -- tests/storage/settings` → FAIL
- [ ] **Step 3: Implement** (`history.ts`'teki yükle/doğrula/kaydet kalıbıyla aynı).
- [ ] **Step 4: Run** → PASS
- [ ] **Step 5: Commit** `feat: kalıcı tema/zemin ayarı`

### Task 3: Temalı zar görünüşü

**Files:**
- Create: `src/render/patterns.ts`
- Modify: `src/render/labelTexture.ts` (`DieStyle` → `DiceTheme`), `src/render/dieMesh.ts` (`createDieMesh(model, texture, theme)`), `src/render/playback.ts` (`fadeMesh`)
- Test: `tests/render/patterns.test.ts`, `tests/render/playback.test.ts` (ekle)

**Interfaces:**
- Consumes: `DiceTheme` (Task 1)
- Produces:
  - `type Stroke = { points: [number, number][]; width: number; alpha: number }`
  - `patternStrokes(pattern: DicePattern, size: number, seed: number): Stroke[]` — saf; `marble` 6–10 kıvrımlı damar, `speckle` 300–500 nokta (tek noktalı stroke), `none` boş dizi. Tohumlu basit PRNG (mulberry32); `Math.random` yok.
  - `getDieTexture(model: DieModel, theme: DiceTheme): Texture` — önbellek anahtarı `${kind}|${theme.id}`; sıra: gövde → desen (`patternColor`) → rakamlar.
  - `createDieMaterial(theme: DiceTheme, texture: Texture): MeshPhysicalMaterial` — roughness/metalness/clearcoat temadan; `opacity < 1` ise `transparent = true`.
  - `fadedOpacity(themeOpacity: number): number` = `Math.min(FADED_OPACITY, themeOpacity * 0.45)`; `fadeMesh(mesh)` bunu kullanır (temel opaklık `mesh.userData.baseOpacity`).

- [ ] **Step 1: Write the failing tests**:
  - `patternStrokes is deterministic for the same seed` / `differs for another seed`
  - `none → []`, `marble → 6..10 strokes`, `speckle → 300..500`
  - `all stroke points lie inside [0, size]`
  - `fadedOpacity(1) === 0.35`, `fadedOpacity(0.82) < 0.82 * 0.5`
- [ ] **Step 2: Run** `npm test -- tests/render` → FAIL
- [ ] **Step 3: Implement**; mevcut `DEFAULT_STYLE` kaldırılır, çağıranlar `DICE_THEMES[0]` yerine id ile bulunan temayı geçer.
- [ ] **Step 4: Run** `npm test` → tüm suite PASS; `npm run build` → hata yok
- [ ] **Step 5: Commit** `feat: temalı zar dokusu ve malzemesi`

### Task 4: Zemin dokuları (varlık hazırlama)

**Files:**
- Create: `scripts/fetch-textures.mjs`, `public/textures/*.jpg`, `public/textures/LICENSES.md`
- Modify: `package.json` (devDependency `sharp`, script `"textures": "node scripts/fetch-textures.mjs"`)

**Interfaces:**
- Produces: dosyalar `public/textures/<surfaceId>-color.jpg` ve `<surfaceId>-normal.jpg` (512×512, JPEG kalite 80); `kece` için yalnızca `kece-normal.jpg`. Task 1'deki `Surface.map/normalMap` bu yollara işaret eder.

Betik: ambientCG `https://ambientcg.com/get?file=<AssetId>_1K-JPG.zip` indir → zip'ten `*_Color.jpg` ve `*_NormalGL.jpg` çıkar → sharp ile 512'ye küçült → yaz. İndirme klasörü proje dışında geçici klasör. Varlık seçimi: her kategori için ambientCG API önizlemelerine bakılıp seçilir (adaylar: kumaş `Fabric0xx`, ahşap `Wood09x`, taş `Rock06x`/`Ground1xx`, deri `Leather03x`, kâğıt `Paper00x`); seçilen id'ler betikte sabit listedir ve `LICENSES.md`'ye CC0 notuyla yazılır.

- [ ] **Step 1: Write** betik ve asset listesi.
- [ ] **Step 2: Run** `npm run textures` → 9 dosya; toplam boyut ≤ 1.5 MB (`ls -l public/textures`)
- [ ] **Step 3: Görsel kontrol** — her `-color.jpg`'yi aç, döşeme dikişi bariz olanı değiştir.
- [ ] **Step 4: Commit** `chore: CC0 zemin dokuları`

### Task 5: Sahnede tema ve zemin

**Files:**
- Modify: `src/render/scene.ts`
- Create: `src/render/surfaceMaterial.ts`
- Test: `tests/render/surfaceMaterial.test.ts`

**Interfaces:**
- Consumes: Task 1 tipleri, Task 3 `getDieTexture`/`createDieMaterial`, Task 4 dosyaları
- Produces:
  - `SceneHandle` + `setDiceTheme(theme: DiceTheme): void` ve `setSurface(surface: Surface): void`
  - `createScene(canvas, { topInset, diceTheme, surface })`
  - `surfaceRepeat(planeSize: number, tileSize: number): number` = `planeSize / tileSize`
  - Mesh'ler `userData.kind` taşır; `setDiceTheme` ekrandaki (ve oynayan) zarların malzemesini değiştirir, soluk olanlar soluk kalır; oynatma yoksa bir kare çizer.
  - `setSurface`: önce renk anında uygulanır, dokular `TextureLoader` ile yüklenince eklenir (RepeatWrapping, sRGB yalnız renk haritasında); yükleme hatasında düz renk kalır; eski dokular `dispose` edilir. Son istenen zemin kazanır (hızlı ardışık seçimde eski yükleme sonucu yok sayılır).

- [ ] **Step 1: Write the failing test** — `surfaceRepeat(80, 4) === 20`; `surfaceRepeat(80, 0)` → hata fırlatır.
- [ ] **Step 2: Run** → FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** `npm test` PASS, `npm run build` PASS
- [ ] **Step 5: Commit** `feat: sahnede canlı tema ve zemin değişimi`

### Task 6: Ayarlar arayüzü

**Files:**
- Create: `src/ui/settingsSheet.ts`
- Modify: `src/ui/app.ts`, `src/ui/styles.css`
- Test: `e2e/settings.spec.ts`

**Interfaces:**
- Consumes: `createSettingsStore` (Task 2), `SceneHandle.setDiceTheme/setSurface` (Task 5), tema verisi (Task 1)
- Produces: `createSettingsSheet(root: HTMLElement, opts: { settings: Settings; onChange(patch: Partial<Settings>): void }): { open(): void; close(): void }`
  - Masanın sağ üst köşesinde dişli düğmesi (`data-testid="settings"`, `aria-label="Görünüm ayarları"`, 44 px), sonuç plakasıyla çakışmaz.
  - Alttan açılan `<dialog>` (`data-testid="settings-sheet"`): "Zar" ve "Zemin" başlıklı iki yatay kaydırmalı seçim sırası. Zar seçeneği: gövde renginde, rakam renginde "20" yazan rozet + ad. Zemin seçeneği: `-color.jpg` küçük önizleme (keçe: düz renk) + ad. Seçili olan `aria-pressed="true"` ve pirinç çerçeve. `data-testid="theme-<id>"`, `surface-<id>`.
  - Seçim anında `onChange` → depo + sahne; dışarı dokunma / Esc / "Kapat" kapatır.
  - `#app` üzerinde `data-dice-theme` ve `data-surface` güncel id'yi taşır (test ve hata ayıklama için).

- [ ] **Step 1: Write the failing e2e** — `e2e/settings.spec.ts`:
  - `opening settings shows all 6 themes and 5 surfaces`
  - `choosing a theme updates data-dice-theme and survives reload`
  - `choosing a surface updates data-surface and survives reload`
  - `rolling still works after changing theme` (tema değiştir → `1d20` at → toplam görünür)
  - `corrupt saved settings fall back to defaults` (`localStorage.setItem('zar.settings.v1','{bozuk')` → reload → `klasik`/`kece`)
- [ ] **Step 2: Run** `npx playwright test e2e/settings.spec.ts` → FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** `npm test` ve `npx playwright test` → hepsi PASS
- [ ] **Step 5: Commit** `feat: görünüm ayarları paneli`

### Task 7: Görsel kontrol ve performans

**Files:**
- Create: `e2e/themes-visual.spec.ts` (ekran görüntüsü üretir, karşılaştırma yapmaz)

- [ ] **Step 1:** Her tema için `?debug=3d20` benzeri atış + ekran görüntüsü (`test-results/theme-<id>.png`), her zemin için bir görüntü.
- [ ] **Step 2:** Görüntüleri incele: rakamlar okunuyor, kristal yarı saydam ama rakamlı, mermer damarları rakamı bastırmıyor, zemin dokusu masada bulanık/aşırı tekrarlı değil. Sorunluysa veriyi (Task 1) ayarla.
- [ ] **Step 3:** 4× CPU kısıtlamasında `checklist.spec.ts` süreleri, `kristal` + `ahsap` seçiliyken yeniden ölç; Faz 1 değerlerinden (1d20–20d6: 1.5–3.0 sn) belirgin kötüleşme olmamalı.
- [ ] **Step 4: Commit** `test: tema görsel kontrolü`
