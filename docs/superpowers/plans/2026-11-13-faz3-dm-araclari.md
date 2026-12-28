# Faz 3 — DM Araçları Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sık atışlar tek dokunuşla: kayıtlı atışlar, Avantaj/Dezavantaj/Kritik düğmeleri, zarların masaya çarpmasıyla eş zamanlı ses ve titreşim.

**Architecture:** Avantaj/Kritik, atış anında ayrıştırılmış ifade ağacına uygulanan saf dönüşümlerdir (`src/notation/transform.ts`); geçmişe dönüştürülmüş formül yazılır. Kayıtlı atışlar `history.ts` kalıbında ayrı bir depodur. Ses dosyası kullanılmaz: çarpma anları fizik kaydından çıkarılır (`src/audio/impacts.ts`), sahne oynatırken bu anlarda geri çağırır, Web Audio ile kısa "tık" sesi sentezlenir ve `navigator.vibrate` titreşir.

**Tech Stack:** Vite + TypeScript, three, cannon-es, Web Audio API, Vibration API, Vitest, Playwright (Pixel 7).

**Spec:** `docs/superpowers/specs/2026-11-13-zar-uygulamasi-design.md` (§6 Kısayollar ve Kritik/avantaj kuralı, §7 ekran ve Kayıtlı atışlar/Ayarlar, §11 Faz 3, §12)

## Global Constraints

- Arayüz metni Türkçe.
- Kritik: d20 içermeyen zar gruplarının adedini ikiye katlar (`1d8+2d6+3` → `2d8+4d6+3`); d20 grupları ve sabitler değişmez.
- Avantaj/Dezavantaj yalnızca tek d20'lik gruba uygulanır (`1d20` → `2d20kh1` / `2d20kl1`).
- Avantaj ve Kritik aynı anda açık olabilir; Avantaj ile Dezavantaj birbirini kapatır.
- Dönüşümler formül metnine değil ifade ağacına uygulanır.
- Tüm veri cihazda yerel; ağ bağlantısı gerekmez; ses dosyası indirilmez.
- Adillik (§5) değişmez: ses/titreşim yalnızca oynatmayı izler, sonucu etkilemez.
- Testler PowerShell'den (`npm test`).

## Kararlar (Claude'un, spec'in boş bıraktığı yerler)

- Avantaj/Dezavantaj/Kritik **tek atışlıktır**: atış yapılınca kapanır. Geçmişe dönüştürülmüş formül yazılır (`2d20kh1+5`), böylece geçmişten tekrar atmak aynı atışı verir.
- Avantaj açıkken formülde tek d20'lik grup yoksa atış yapılmaz; formül hatası gibi gösterilir: "Avantaj için formülde 1d20 olmalı". Kritikte d20 dışı zar yoksa: "Kritik için hasar zarı yok".
- Birden fazla `1d20` grubu varsa avantaj hepsine uygulanır.
- Kritik sonrası grup 100 zarı ya da toplam 200 zarı aşarsa parser'ın mevcut sınır hatası gösterilir.
- Kayıtlı atış: dokun = at; uzun bas (500 ms) veya sağ tık = düzenle. Satırın sonundaki `+` yeni kayıt açar, formül kutusundaki metinle dolu gelir.
- Ses ve titreşim varsayılan açık; ayar panelinde iki anahtar.

## Review Focus

1. Çok zarlı atışta (20d6) aynı anda onlarca çarpma: ses patlaması/kırpılma ve sürekli titreşim olmamalı (sınırlama).
2. Atış `skipToEnd` ile kesilirse (hızlı ikinci atış) eski atışın kalan sesleri çalmamalı.
3. Ses kapalıyken AudioContext hiç oluşturulmamalı; tarayıcı sesi engellerse atış yine çalışmalı.
4. Kayıtlı atışlarda bozuk depo verisi, boş ad, geçersiz formül: uygulama bozulmaz, kayıt reddedilir ve nedeni gösterilir.
5. Kritik + avantaj birlikte, `-1d20` gibi negatif grup ve değiştiricili grup (`1d20r1`) gibi uç durumlar beklenen sonucu vermeli.

---

### Task 1: İfade dönüşümleri

**Files:**
- Modify: `src/notation/format.ts`
- Create: `src/notation/transform.ts`
- Test: `tests/notation/transform.test.ts`

**Interfaces:**
- Consumes: `Expr`, `DiceTerm`, `parse` (Faz 1)
- Produces:
  - `exprToString(expr: Expr): string` — `parse(exprToString(e))` ile `e` eşdeğer; ilk terim pozitifse işaretsiz, sabitler `+5` / `-3`.
  - `type RollMods = { advantage: 'adv' | 'dis' | null; crit: boolean }`
  - `applyMods(expr: Expr, mods: RollMods): { ok: true; expr: Expr } | { ok: false; message: string }` — saf, girdiyi değiştirmez.
  - `prepareFormula(formula: string, mods: RollMods): ParseResult & { formula?: string }` — parse → applyMods → `exprToString` → yeniden `parse` (sınır kontrolü için); hata `ParseError` biçiminde (`start: 0, end: formula.length` dönüşüm hatalarında).

Avantaj, değiştiricisi olmayan **ya da** keep/drop içermeyen tek d20'lik gruplara uygulanır (`1d20r1` → `2d20r1kh1`); grupta zaten keep/drop varsa dokunulmaz.

- [ ] **Step 1: Write the failing tests**:
  - `exprToString round-trips` (`3d6+3`, `2d20kh1+5`, `4d6r1kh3-1d4`, `-1d20+2`, `d%`→`1d100` eşdeğeri)
  - `advantage turns 1d20+5 into 2d20kh1+5`, `disadvantage → 2d20kl1`
  - `advantage applies to 1d20r1 → 2d20r1kh1`, `leaves 2d20kh1 alone`, `applies to every 1d20 group`
  - `advantage without a single-d20 group fails with "Avantaj için formülde 1d20 olmalı"`
  - `crit doubles non-d20 groups: 1d8+2d6+3 → 2d8+4d6+3`, `crit leaves 1d20+5 groups and constants`, `crit keeps keep/drop n (4d6kh3 → 8d6kh3)`
  - `crit without damage dice fails with "Kritik için hasar zarı yok"`
  - `advantage + crit together on 1d20+1d8+3 → 2d20kh1+2d8+3`
  - `crit over the per-group cap returns the parser's limit error` (`60d6` → hata)
  - `applyMods does not mutate its input`
  - `no mods returns the formula unchanged`
- [ ] **Step 2: Run** `npm test -- tests/notation/transform` → FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** → PASS
- [ ] **Step 5: Commit** `feat: avantaj, dezavantaj ve kritik dönüşümleri`

### Task 2: Kayıtlı atış deposu

**Files:**
- Create: `src/storage/savedRolls.ts`
- Test: `tests/storage/savedRolls.test.ts`

**Interfaces:**
- Produces:
  - `type SavedRoll = { id: string; name: string; formula: string }`
  - `type SaveResult = { ok: true; list: SavedRoll[] } | { ok: false; message: string }`
  - `type SavedRollStore = { list(): SavedRoll[]; add(name: string, formula: string): SaveResult; update(id: string, name: string, formula: string): SaveResult; remove(id: string): SavedRoll[] }`
  - `createSavedRollStore(storage: Storage | null, newId?: () => string): SavedRollStore` — anahtar `zar.saved.v1`, en çok 50 kayıt, ekleme sırasıyla.
  - Doğrulama: ad kırpılır, 1–40 karakter ("Bir ad yaz", "Ad en fazla 40 karakter"); formül `parse` ile geçerli olmalı (parser mesajı döner); 50 dolu ise "En fazla 50 kayıtlı atış".

- [ ] **Step 1: Write the failing tests** — boş liste; ekle/güncelle/sil kalıcılığı (yeni store ile oku); boş ad, uzun ad, geçersiz formül, 51. kayıt reddi; bozuk JSON ve geçersiz öğeler atlanır; yazma hatası atmaz; `null` storage bellekte çalışır; bilinmeyen id ile update hata, remove no-op.
- [ ] **Step 2: Run** → FAIL
- [ ] **Step 3: Implement** (`history.ts` kalıbı; varsayılan `newId` = `crypto.randomUUID`)
- [ ] **Step 4: Run** → PASS
- [ ] **Step 5: Commit** `feat: kayıtlı atış deposu`

### Task 3: Ses/titreşim ayarları

**Files:**
- Modify: `src/storage/settings.ts`
- Test: `tests/storage/settings.test.ts` (ekle)

**Interfaces:**
- Produces: `Settings` + `sound: boolean; vibration: boolean` (varsayılan ikisi de `true`); boolean olmayan kayıtlı değer varsayılana düşer; `set({ sound: false })` kalıcı.

- [ ] **Step 1: Write the failing tests** — varsayılanlar true; set/persist; `"sound": "evet"` → true (varsayılan); eski kayıt (sadece tema/zemin) → ses/titreşim true.
- [ ] **Step 2–4:** FAIL → implement → PASS (mevcut ayar testleri `toEqual` beklentileri yeni alanlarla güncellenir)
- [ ] **Step 5: Commit** `feat: ses ve titreşim ayarı`

### Task 4: Çarpma anları ve sahnede geri çağırma

**Files:**
- Create: `src/audio/impacts.ts`
- Modify: `src/render/scene.ts`, `src/roll/rollController.ts`
- Test: `tests/audio/impacts.test.ts`, `tests/roll/rollController.test.ts` (ekle)

**Interfaces:**
- Consumes: `Recording`, `FPS` (Faz 1), `Wave`, `VisualDie`
- Produces:
  - `type Impact = { frame: number; die: number; strength: number }` (`strength` 0–1)
  - `findImpacts(recording: Recording): Impact[]` — her zar için dikey hız (kare farkı) aşağıdan yukarı/sıfıra döndüğü ve önceki düşüş hızı `MIN_IMPACT_SPEED` üstünde olduğu kareler; `strength = min(1, hız / FULL_IMPACT_SPEED)`; kareye göre sıralı.
  - `SceneHandle.play(plan, fadeRollIds?, onImpact?: (i: { kind: DieKind; strength: number }) => void)` — oynatma, her dalganın çarpma karesini geçtikçe bir kez çağırır; `skipToEnd` kalan çarpmaları **çağırmaz**.
  - `RollController.roll(formula, onStart?, onImpact?)` geri çağırmayı sahneye geçirir.

- [ ] **Step 1: Write the failing tests** (sentetik kayıt üreten yardımcı ile):
  - `a die dropped onto the table yields one impact at the bounce frame`
  - `a resting die yields no impacts`
  - `a bounce yields a weaker second impact`
  - `strength is clamped to [0, 1]`
  - `real simulateThrow of 3d6 yields at least one impact per die` (gerçek fizik, bounds 7×10)
  - controller: `onImpact is forwarded to scene.play`
- [ ] **Step 2: Run** → FAIL
- [ ] **Step 3: Implement** — sahnede her dalga için `findImpacts` sonucu ve "sonraki çarpma" imleci tutulur; `tick` içinde `frameAt` ile ilerlenen kareye kadar olanlar çağrılır; `forceEnd` ise çağrılmadan atlanır.
- [ ] **Step 4: Run** `npm test` → PASS; `npm run build` → PASS
- [ ] **Step 5: Commit** `feat: fizik kaydından çarpma anları`

### Task 5: Ses sentezi ve titreşim

**Files:**
- Create: `src/audio/diceSound.ts`, `src/audio/haptics.ts`, `src/audio/limiter.ts`
- Test: `tests/audio/limiter.test.ts`, `tests/audio/voice.test.ts`

**Interfaces:**
- Produces:
  - `createLimiter(maxEvents: number, windowMs: number, now: () => number): { allow(): boolean }` — kayan pencerede en çok `maxEvents`.
  - `impactVoice(kind: DieKind, strength: number, rand: () => number): { freq: number; decayMs: number; gain: number }` — saf; küçük zar (d4) daha tiz, d20 daha pes; `gain` ≤ 0.6 ve güçle artar; frekans ±%8 rastgele.
  - `createDiceSound(): { unlock(): void; impact(kind: DieKind, strength: number): void }` — `AudioContext` ilk `unlock()`'ta (kullanıcı dokunuşu) tembel oluşturulur; desteklenmez/engellenirse sessizce hiçbir şey yapmaz. Ses: beyaz gürültü tamponu → bandpass (`freq`, Q≈8) → üstel sönümlü gain → ana gain (0.8) → çıkış. Sınırlayıcı: 50 ms'de en çok 4 ses.
  - `createHaptics(vibrate?: (ms: number) => boolean): { impact(strength: number): void }` — `navigator.vibrate` yoksa no-op; 90 ms'de en çok 1 titreşim; süre `8 + strength * 22` ms.

- [ ] **Step 1: Write the failing tests** — limiter: pencere içinde `maxEvents` sonrası ret, pencere geçince tekrar izin; voice: d4 frekansı > d20 frekansı (aynı rand), gain aralığı ve güçle monoton, aynı rand → aynı çıktı; haptics: sahte `vibrate` ile çağrı süresi ve sınırlama, `vibrate` yoksa atmaz.
- [ ] **Step 2: Run** → FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** → PASS
- [ ] **Step 5: Commit** `feat: sentezlenen zar sesi ve titreşim`

### Task 6: Arayüz — değiştirici düğmeleri, kayıtlı atışlar, ayar anahtarları

**Files:**
- Create: `src/ui/rollMods.ts`, `src/ui/savedRolls.ts`
- Modify: `src/ui/settingsSheet.ts`, `src/ui/app.ts`, `src/ui/styles.css`
- Test: `e2e/dm-tools.spec.ts`

**Interfaces:**
- Consumes: Task 1–5 API'leri
- Produces:
  - `createRollMods(root): { get(): RollMods; reset(): void }` — üç `aria-pressed` düğmesi (`data-testid` `mod-adv`, `mod-dis`, `mod-crit`); Avantaj ile Dezavantaj birbirini kapatır.
  - `createSavedRolls(root, opts: { store: SavedRollStore; currentFormula(): string; onRoll(formula: string): void })` — yatay kaydırmalı çip satırı (`data-testid="saved-<id>"`, ekle `saved-add`); düzenleyici alttan açılan `<dialog>` (`saved-editor`): Ad, Formül alanları, Kaydet (`saved-save`), Sil (`saved-delete`, yalnız düzenlemede), Vazgeç; hata metni `saved-error`. `prompt()`/`confirm()` kullanılmaz.
  - Ayar panelinde "Ses" ve "Titreşim" anahtarları (`setting-sound`, `setting-vibration`, `role="switch"`, `aria-checked`).
  - `app.ts` `roll()`: `prepareFormula(formula, mods.get())` → hata ise `formulaBar.showError`; değilse dönüştürülmüş formülle atış, `mods.reset()`; ses açıksa `sound.unlock()` tıklama anında; `onImpact` → ayarlara göre ses/titreşim.
  - Yerleşim (§7): zar düğmeleri → formül satırı → değiştirici satırı → kayıtlı atış satırı → geçmiş.

- [ ] **Step 1: Write the failing e2e**:
  - `advantage turns 1d20+5 into 2d20kh1+5 in the history and switches itself off`
  - `advantage and disadvantage cancel each other`
  - `crit doubles damage dice: 1d8+2d6+3 → 2d8+4d6+3`
  - `advantage on a formula without 1d20 shows an error and does not roll`
  - `save the current formula, roll it with one tap, survives reload`
  - `long-press opens the editor; edit name; delete removes the chip`
  - `empty name is rejected with a message`
  - `sound and vibration switches persist across reload`
  - `rolling with sound on raises no page errors` (sayfa hatası yok)
- [ ] **Step 2: Run** `npx playwright test e2e/dm-tools.spec.ts` → FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** `npm test` ve `npx playwright test` → hepsi PASS
- [ ] **Step 5: Commit** `feat: DM araçları arayüzü`

### Task 7: Görsel ve hız kontrolü

- [ ] **Step 1:** Ekran görüntüsü: ana ekran (değiştirici + kayıtlı satırları dolu), kayıt düzenleyici, ayar paneli anahtarları. Telefon yüksekliğinde (Pixel 7) masa ≥ ekranın %38'i, geçmiş görünür kalmalı.
- [ ] **Step 2:** `checklist.spec.ts` 4× CPU kısıtlamasıyla yeniden: Faz 2 sürelerinden belirgin kötüleşme yok.
- [ ] **Step 3: Commit** `test: DM araçları görsel kontrolü`
