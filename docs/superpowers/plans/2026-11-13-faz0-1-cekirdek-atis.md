# Faz 0–1: Çekirdek Atış — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Formül yazılarak (`2d20kh1+5`, `4d6r1kh3`) atılan, sonucu kriptografik olarak adil, 3D fizikle ekranda yuvarlanan zarları gösteren mobil öncelikli web uygulaması.

**Architecture:** Saf TypeScript sonuç çekirdeği (RNG → notasyon ayrıştırıcı → değerlendirici) 3D'den tamamen bağımsızdır. 3D katmanı cannon-es ile atışı önceden ve görünmeden simüle eder, kaydeder ve her zarın görsel mesh'ini zarın kendi simetrilerinden biriyle döndürür. Böylece üstte kalan yüz, önceden belirlenen sonucu gösterir. Ardından kayıt Three.js ile oynatılır. Arayüz framework'süz, vanilla TS DOM modülleridir.

**Tech Stack:** Vite + TypeScript (strict), three, cannon-es, Vitest, Playwright (e2e/görsel doğrulama).

**Spec:** `docs/superpowers/specs/2026-11-13-zar-uygulamasi-design.md`

**Kapsam dışı (sonraki planlar):** temalar ve zeminler (Faz 2), kayıtlı atışlar, Avantaj/Dezavantaj/Kritik düğmeleri, ses ve titreşim (Faz 3), PWA, PC düzeni ve APK (Faz 4). Bu planda tek bir varsayılan zar görünümü ve düz yeşil keçe rengi zemin kullanılır.

## Global Constraints

- Sonuçlar yalnızca `crypto.getRandomValues` + reddetme örneklemesiyle üretilir. `Math.random` yalnızca fiziğin başlangıç koşullarında kullanılabilir.
- Desteklenen zarlar: d4, d6, d8, d10, d12, d20, d100 (`d%` eşdeğeri).
- Roll20 lehçesi: `r` sınırsız (100 yineleme tavanı), `ro` bir kez; koşullar `n`, `<n`, `>n`, `=n`; `!` ayrı zar ekler, zincir 100 ek zarla sınırlı; `kh`/`kl`/`dh`/`dl` sayısızsa 1; sıra: yeniden at/patla → tut/at → `min`.
- Geçersiz formül hesaplanmaz; hatalı kısım (başlangıç–bitiş indeksi) işaretlenir.
- Atış animasyonu toplam ≤ 3 sn; ekranda en fazla 20 zar; en fazla 3 dalga. Fazlası yalnızca dökümde.
- d10 yüzleri 0–9 (0 = 10); d100 = onlar d10 (`00`–`90`) + birler d10; `00`+`0` = 100.
- d4 sonucu üstteki köşedir (modelde zarın oturduğu yüzün karşısındaki köşe).
- Arayüz metinleri Türkçe.
- Ağ bağlantısı gerekmez; tüm veri `localStorage`'da.
- Hedef: orta segment Android Chrome, dikey ekran.

## Review Focus

1. **Gevşek yazım:** `3D6 + 3`, `d20` (adet yok = 1), baş/son boşluk, `d%`. Hepsi kabul edilmeli. → Task 3 testleri.
2. **Aşırı girdiler:** `1000d6`, `1d6!` zinciri, `r<7` ile d6 (her yüz yeniden atılır), `99999999` sabiti. Donmamalı, net Türkçe hata veya tavan uygulanmalı. → Task 3 ve Task 4 testleri.
3. **Görünen yüz ≠ sonuç:** her zar tipinde, rastgele yüzlerce atışta üstte görünen etiket her zaman planlanan değere eşit olmalı. → Task 8 testi.
4. **Zar durmuyor veya masadan çıkıyor:** simülasyon 3 sn içinde oturmazsa yeni başlangıç koşullarıyla tekrar denenmeli. Zarlar duvarlarla masada tutulmalı. → Task 7 testi.
5. **Atış sürerken tekrar AT'a basmak:** mevcut animasyon anında son karesine atlar, yeni atış başlar. Sonuç paneli hiçbir zaman eski ve yeni atışı karıştırmaz. → Task 10 testi.

---

### Task 1: Proje iskeleti

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `.gitignore`, `tests/smoke.test.ts`

**Interfaces:**
- Produces: `npm run dev`, `npm test` (Vitest, node ortamı), `npm run build`, `npm run e2e` (Playwright).

- [ ] **Step 1:** `git init`. Vite vanilla-ts şablonuyla iskeleti mevcut klasöre kur. Bağımlılıklar: `three`, `cannon-es`; geliştirme bağımlılıkları: `@types/three`, `vitest`, `@playwright/test`. `tsconfig` strict olsun.
- [ ] **Step 2:** `tests/smoke.test.ts` → `expect(1 + 1).toBe(2)`. Çalıştır: `npm test` → PASS.
- [ ] **Step 3:** `index.html`'de mobil viewport (`width=device-width, initial-scale=1, maximum-scale=1`); `body`'de `touch-action: manipulation; overscroll-behavior: none`. `npm run build` hatasız olmalı.
- [ ] **Step 4:** Commit (spec ve plan dahil): `chore: proje iskeleti`.

### Task 2: Güvenli RNG

**Files:**
- Create: `src/rng/secureRandom.ts`
- Test: `tests/rng/secureRandom.test.ts`

**Interfaces:**
- Produces: `type RandomSource = (sides: number) => number` (1..sides); `createSecureRandom(fill?: (buf: Uint32Array) => void): RandomSource` (varsayılan `crypto.getRandomValues`).

- [ ] **Step 1: Failing testler**
  - `returns values within 1..sides`: d6 için 10 000 çekim, hepsi 1–6.
  - `uses rejection sampling`: sahte `fill` önce `0xFFFFFFFF` (reddedilmesi gereken bölge, d6 için), sonra `0` döndürür. Sonuç `1` olmalı ve `fill` 2 kez çağrılmalı.
  - `is roughly uniform`: d20 için 200 000 çekim, her yüzün frekansı 10 000 ± %5.
- [ ] **Step 2:** `npx vitest run tests/rng` → FAIL.
- [ ] **Step 3:** Uygula. Sınır: `limit = 2^32 - (2^32 % sides)`, `x >= limit` ise yeniden çek.
- [ ] **Step 4:** Testler PASS.
- [ ] **Step 5:** Commit `feat: kriptografik zar RNG`.

### Task 3: Notasyon ayrıştırıcı

**Files:**
- Create: `src/notation/ast.ts`, `src/notation/parser.ts`
- Test: `tests/notation/parser.test.ts`

**Interfaces:**
- Produces (`ast.ts`):
```ts
export type Sides = 4 | 6 | 8 | 10 | 12 | 20 | 100;
export type Cond = { op: '=' | '<' | '>'; value: number };
export type Modifier =
  | { type: 'keep' | 'drop'; which: 'high' | 'low'; n: number }
  | { type: 'reroll'; once: boolean; cond: Cond }
  | { type: 'explode'; cond: Cond }          // varsayılan { op:'=', value: sides }
  | { type: 'min'; value: number };
export type Term =
  | { kind: 'dice'; sign: 1 | -1; count: number; sides: Sides; mods: Modifier[] }
  | { kind: 'const'; sign: 1 | -1; value: number };
export type Expr = { terms: Term[] };
export type ParseError = { message: string; start: number; end: number };
export type ParseResult = { ok: true; expr: Expr } | { ok: false; error: ParseError };
```
- `parse(formula: string): ParseResult` (`parser.ts`)

Sınırlar: grup başına adet 1–100, toplam zar 1–200, sabit ≤ 10 000. Kurallar: geçersiz yüz sayısı (`d7`) → hata; bütün yüzleri kapsayan `r` koşulu → hata ("Bu koşul her yüzü yeniden attırır"); `!` koşulu bütün yüzleri kapsıyorsa → hata; `kh`/`dh` n > adet → hata.

- [ ] **Step 1: Failing testler** (test adı → beklenti):
  - `parses basic` `3d6+3` → terms `[dice 3×d6, const +3]`
  - `parses negative modifier` `1d20-1` → const sign −1, value 1
  - `parses mixed` `2d8+1d6+3` → 3 terim
  - `implicit count` `d20` → count 1
  - `loose spacing and case` `  3D6 + 3 ` → `3d6+3` ile aynı Expr
  - `percent` `d%` ve `1d100` → sides 100
  - `keep high default n` `2d20kh` → keep high n=1
  - `chained mods in order` `4d6r1kh3` → mods `[reroll{once:false, cond =1}, keep high 3]`
  - `ro with comparison` `2d6ro<2` → reroll once, cond `<2`
  - `explode default` `1d6!` → explode cond `=6`
  - `min` `1d8min2` → min 2
  - `drop low` `4d6dl1`
  - `rejects bad sides` `1d7` → ok:false, start/end `1d7`'yi kapsar
  - `rejects garbage with position` `2d6+abc` → error start=5, end=8
  - `rejects too many dice` `1000d6` → ok:false, mesaj Türkçe
  - `rejects infinite reroll` `1d6r<7` → ok:false
  - `rejects keep more than count` `2d20kh3` → ok:false
  - `rejects empty` `''` → ok:false
- [ ] **Step 2:** `npx vitest run tests/notation/parser.test.ts` → FAIL.
- [ ] **Step 3:** Elle yazılmış tokenizer + özyinelemeli iniş ayrıştırıcı. Girdi önce küçük harfe çevrilir; indeksler orijinal string'e göre tutulur.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: Roll20 uyumlu notasyon ayrıştırıcı`.

### Task 4: Değerlendirici (dalgalı sonuç)

**Files:**
- Create: `src/notation/evaluate.ts`
- Test: `tests/notation/evaluate.test.ts`

**Interfaces:**
- Consumes: `Expr`, `Term` (Task 3), `RandomSource` (Task 2)
- Produces:
```ts
export type DieStatus = 'kept' | 'dropped' | 'rerolled';
export type DieRoll = {
  id: number; sides: Sides; value: number;     // min sonrası değer
  rawValue: number;                            // zarın gösterdiği değer
  wave: number;                                // 0 = ilk atış
  status: DieStatus; exploded: boolean; minApplied: boolean;
};
export type GroupResult = { term: Term; dice: DieRoll[]; subtotal: number };
export type RollResult = { formula: string; total: number; groups: GroupResult[]; consts: number };
export function evaluate(expr: Expr, rng: RandomSource, formula: string): RollResult;
```
Dalga kuralı: wave w'deki bir zarın yeniden atılması veya patlaması wave w+1'de yeni bir `DieRoll` üretir. Eski zar `rerolled` olur, patlayan zar `kept` + `exploded: true` kalır. `subtotal`: `kept` zarların `value` toplamı × term.sign.

- [ ] **Step 1: Failing testler** (sıralı değer döndüren sahte RNG ile):
  - `sums with modifier`: `3d6+3`, rng [2,4,6] → total 15
  - `advantage keeps highest`: `2d20kh1`, rng [7,15] → total 15; 7 `dropped`
  - `reroll once marks old die`: `2d6ro<2`, rng [1,5,1] → zarlar: 1 (rerolled, wave0), 5 (kept, wave0), 1 (kept, wave1); total 6
  - `reroll unlimited`: `1d6r1`, rng [1,1,4] → total 4, son zar wave 2
  - `explode adds dice`: `1d6!`, rng [6,6,2] → total 14, waves 0,1,2
  - `explode chain capped at 100 extra`: `1d6!`, rng hep 6 → 101 zar, sonsuz döngü yok
  - `reroll cap 100`: `1d20r<20`, rng hep 1 → 100 yinelemede durur
  - `order: reroll before keep`: `4d6r1kh3`, rng [1,3,4,5,6] → kept 4,5,6 (3 dropped, 1 rerolled), total 15
  - `min applies after keep`: `1d8min2`, rng [1] → value 2, rawValue 1, minApplied
  - `negative dice term`: `1d20-1d4`, rng [10,3] → 7
  - `d100`: `1d100`, rng [100] → 100
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: notasyon değerlendirici`.

### Task 5: Zar modelleri (geometri + yüz verisi)

**Files:**
- Create: `src/dice/models.ts`
- Test: `tests/dice/models.test.ts`

**Interfaces:**
- Produces:
```ts
export type DieKind = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd10tens';
export type FaceInfo = { normal: Vec3; label: string; value: number };  // Vec3 = three.Vector3
export type DieModel = {
  kind: DieKind; vertices: Vec3[]; faces: number[][];  // yüz başına köşe indeksleri
  faceInfo: FaceInfo[]; readFrom: 'top' | 'bottom';     // d4: 'bottom'
  radius: number;
};
export function getDieModel(kind: DieKind): DieModel;           // önbellekli
export function getResultFace(model: DieModel, q: Quaternion): number;  // faceInfo indeksi
```
`getResultFace`: dünya +Y ile en büyük nokta çarpımına sahip normal (`readFrom: 'bottom'` ise −Y). d10 ve d10tens: beşgen trapezohedron, 10 yüz; etiketler `0`–`9` / `00`–`90`, value 10 = `0`. Karşılıklı yüz kuralı: d6 toplam 7, d8 9, d12 13, d20 21. d4'te `label` = bu yüze oturunca üstte kalan köşe değeri.

- [ ] **Step 1: Failing testler**
  - `face counts`: d4 4, d6 6, d8 8, d10 10, d12 12, d20 20
  - `values are a permutation of 1..N` (d10: 1..10; d10tens: 10..100 adımla, 100 = `00`)
  - `opposite faces sum`: her yüz için normal ≈ −normal olan yüzün value toplamı d6 7, d8 9, d12 13, d20 21
  - `normals are unit and outward`: |n| ≈ 1 ve n · (yüz merkezi) > 0
  - `getResultFace identity`: d6 kimlik dönüşünde +Y normalli yüzün indeksini döndürür
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: zar geometrileri ve yüz verisi`.

### Task 6: Simetri döndürmesi (yeniden etiketleme)

**Files:**
- Create: `src/dice/symmetry.ts`
- Test: `tests/dice/symmetry.test.ts`

**Interfaces:**
- Consumes: `DieModel` (Task 5)
- Produces: `getSymmetries(model: DieModel): Quaternion[]` (önbellekli; zarın normal kümesini kendine eşleyen tüm dönmeler); `findRelabelRotation(model: DieModel, resultFace: number, desiredValue: number): Quaternion`. Bu dönme S, mesh'in yerel uzayına uygulandığında `resultFace` konumuna `desiredValue` etiketli yüzü getirir.

Yöntem: tüm (yüz a → yüz b, a'nın bir komşusu → b'nin bir komşusu) eşleşmelerinden dönme çıkar. Normal kümesini koruyanları tut, tekilleştir. Beklenen grup boyutu: d4 12, d6 24, d8 24, d10 10, d12 60, d20 60.

- [ ] **Step 1: Failing testler**
  - `symmetry group sizes` (yukarıdaki sayılar)
  - `relabel works for every face/value pair`: her model, her `resultFace`, her `desiredValue` için `S` uygulanmış normaller arasında, `resultFace` normaline denk gelen yüzün `value`'su `desiredValue`.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: simetriyle yüz yeniden etiketleme`.

### Task 7: Başsız fizik simülasyonu

**Files:**
- Create: `src/physics/simulate.ts`
- Test: `tests/physics/simulate.test.ts`

**Interfaces:**
- Consumes: `DieModel`, `getResultFace`
- Produces:
```ts
export type ThrowInput = { kind: DieKind }[];
export type Recording = {
  frameCount: number;                      // 60 fps
  positions: Float32Array[];               // zar başına frameCount*3
  quaternions: Float32Array[];             // zar başına frameCount*4
  resultFaces: number[];
};
export type TableBounds = { width: number; depth: number };
export function simulateThrow(input: ThrowInput, bounds: TableBounds, rand?: () => number): Recording;
```
Sabitler: `FPS = 60`, `MAX_FRAMES = 150` (2.5 sn, dalgalar için pay), uyku eşiği (hız < 0.05 ve açısal hız < 0.05, 10 kare). Masa: zemin + 4 görünmez duvar. Başlangıç: bir kenardan rastgele konum, masaya doğru rastgele hız ve dönüş. `MAX_FRAMES` içinde oturmazsa veya bir zar kenarda kalırsa (en yüksek nokta çarpımı < 0.9) yeni başlangıç koşullarıyla en fazla 5 deneme. 5 denemenin sonunda son kaydı kullan ve son karede zarı en yakın düz yüze oturt.

- [ ] **Step 1: Failing testler**
  - `settles within MAX_FRAMES`: 7 zar tipi × 30 atış, `frameCount <= 150`
  - `resultFaces match final quaternion`: `getResultFace(model, sonQuat) === resultFaces[i]`
  - `dice stay on table`: son konumlar `bounds` içinde
  - `deterministic with seeded rand`: aynı tohumlu `rand` → aynı kayıt
  - `20 dice perf`: 20 d6 simülasyonu < 300 ms (node)
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: başsız fizik simülasyonu`.

### Task 8: Atış planlayıcı (adillik bağlantısı)

**Files:**
- Create: `src/roll/plan.ts`
- Test: `tests/roll/plan.test.ts`

**Interfaces:**
- Consumes: `RollResult`, `DieRoll` (Task 4), `simulateThrow` (Task 7), `findRelabelRotation` (Task 6)
- Produces:
```ts
export type VisualDie = { rollId: number; kind: DieKind; shownValue: number; meshOffset: Quaternion };
export type Wave = { dice: VisualDie[]; recording: Recording };
export type VisualPlan = { waves: Wave[]; hiddenRollIds: number[] };  // 3D'de gösterilmeyenler
export function planVisuals(result: RollResult, bounds: TableBounds, rand?: () => number): VisualPlan;
export function splitD100(value: number): { tens: number; units: number };  // 100 → {tens:100(=“00”), units:10(=“0”)}
```
Kurallar: d100 → `d10tens` + `d10` iki görsel zar. Önce wave sırasına göre ekranda en fazla 20 görsel zar, en fazla 3 dalga; kalanlar `hiddenRollIds`. `rawValue` gösterilir (min öncesi). Her dalga ayrı simüle edilir; `meshOffset = findRelabelRotation(model, recording.resultFaces[i], shownValue)`.

- [ ] **Step 1: Failing testler**
  - `shown face equals planned value for all kinds`: her zar tipi için 200 rastgele sonuç; her görsel zarda `getResultFace(model, sonQuat * meshOffset)` yüzünün value'su `shownValue`.
  - `splitD100` (d10tens'te 100 = `00`, d10'da 10 = `0`): 37 → {tens: 30, units: 7}; 5 → {tens: 100, units: 5} (`00`+`5`); 40 → {tens: 40, units: 10} (`40`+`0`); 100 → {tens: 100, units: 10} (`00`+`0`)
  - `caps visible dice at 20`: `30d6` → görsel 20, hidden 10
  - `caps waves at 3`: `1d6!` rng hep 6, 6 zar → 3 dalga, 3 hidden
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: adil görsel atış planı`. *(Faz 0 adillik kriteri bu testle kanıtlanır.)*

### Task 9: 3D sahne ve oynatma

**Files:**
- Create: `src/render/scene.ts`, `src/render/dieMesh.ts`, `src/render/labelTexture.ts`, `src/render/playback.ts`
- Test: `e2e/render.spec.ts`

**Interfaces:**
- Consumes: `VisualPlan`, `DieModel`
- Produces:
```ts
export type SceneHandle = {
  play(plan: VisualPlan): Promise<void>;   // tüm dalgalar bitince resolve
  skipToEnd(): void;                        // aktif oynatmayı son kareye atlatır, play() resolve olur
  getBounds(): TableBounds;                 // görünür alana göre masa ölçüsü
  dispose(): void;
};
export function createScene(canvas: HTMLCanvasElement): SceneHandle;
```
Yukarıdan hafif açılı kamera, yumuşak gölge, düz yeşil keçe (`#2f5d3a`) zemin. Etiketler canvas ile üretilen dokular (fildişi gövde, koyu rakam; `6` ve `9` altı çizili). Dalgalar: önceki dalganın zarları masada kalır, yeniden atılan zar %35 opaklığa düşer. Sonraki dalgalar 1.5× hızda oynatılır. Toplam ≤ 3 sn ise normal hız, aşıyorsa oynatma hızı ölçeklenir. Piksel oranı `min(devicePixelRatio, 2)`. Yeniden boyutlanmada kamera ve renderer güncellenir.

- [ ] **Step 1:** Geçici `?debug=d20` modu: sayfa açılınca tek d20 atar ve sonucu `document.body.dataset.lastShown`'a yazar.
- [ ] **Step 2:** `e2e/render.spec.ts` → Playwright Pixel 7 emülasyonu, `?debug=d20` aç, `lastShown` 1–20 arası; ekran görüntüsü kaydet; konsolda hata yok.
- [ ] **Step 3:** `npm run e2e` → PASS. Ekran görüntüsünü göz ile kontrol et: üstteki rakam `lastShown` ile aynı. **← Faz 0 kilometre taşı.**
- [ ] **Step 4:** Commit `feat: 3D sahne ve kayıt oynatma`.

### Task 10: Arayüz — formül, döküm, geçmiş

**Files:**
- Create: `src/ui/app.ts`, `src/ui/formulaBar.ts`, `src/ui/diceButtons.ts`, `src/ui/resultPanel.ts`, `src/ui/historyList.ts`, `src/roll/rollController.ts`, `src/storage/history.ts`, `src/ui/styles.css`
- Modify: `src/main.ts` (debug modu korunur)
- Test: `tests/storage/history.test.ts`, `tests/ui/breakdown.test.ts`, `e2e/roll.spec.ts`

**Interfaces:**
- Consumes: `parse`, `evaluate`, `createSecureRandom`, `planVisuals`, `SceneHandle`
- Produces:
  - `formatBreakdown(result: RollResult): BreakdownPart[]` (`resultPanel.ts`); `BreakdownPart = { text: string; style: 'normal' | 'dropped' | 'rerolled' | 'nat20' | 'nat1' | 'exploded' | 'op' }`
  - `HistoryStore = { list(): HistoryEntry[]; add(e: HistoryEntry): void; clear(): void }`, `HistoryEntry = { formula: string; total: number; at: number }`; `createHistoryStore(storage: Storage, max = 50)`. Yeni girdiyi en başa ekler, bozuk JSON'da boş liste döner ve atmaz.
  - `RollController.roll(formula: string): Promise<RollResult | ParseError>`: parse → evaluate → `planVisuals` → `scene.play`. Oynatma sürerken yeni `roll` çağrılırsa önce `skipToEnd()`, sonra yeni atış. Sonuç paneli yalnızca son atışın kimliğiyle eşleşen sonucu gösterir.

Düzen spec §7'deki gibi: üstte canvas (ekranın ~%55'i), altında sonuç (büyük toplam + döküm), zar düğmeleri (`d4 … d100`, dokununca formüle `+1dX` ekler veya son aynı grubun adedini artırır), formül kutusu + **AT** düğmesi, **Temizle**, geçmiş listesi (dokununca aynı formülü atar). Hata: formül kutusunun altında Türkçe mesaj, hatalı aralık kırmızı altı çizili, AT pasif değil ama atış yapılmaz. Enter = AT. Dokunma hedefleri ≥ 44 px.

- [ ] **Step 1: Failing birim testleri**
  - `history keeps newest first and caps at 50`
  - `history survives corrupt storage` (`'{bad'` → `[]`)
  - `breakdown marks dropped and nat20`: `2d20kh1` sonuç [20, 3] → `20` nat20, `3` dropped
  - `breakdown shows modifier sign`: `1d20-1` → parçalarda `−` `1`
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS.
- [ ] **Step 5: e2e** `e2e/roll.spec.ts` (Pixel 7):
  - `rolls a typed formula`: `3d6+3` yaz, AT → toplam 6–21, döküm 3 zar + `3`
  - `dice buttons build formula`: d6, d6, d20 → kutuda `2d6+1d20`
  - `shows error for bad formula`: `2d6+abc` → hata mesajı görünür, toplam değişmez
  - `rapid double tap shows only latest`: AT'a 2 kez hızlı bas → panelde tek sonuç, geçmişte 2 girdi, konsolda hata yok
  - `history replays`: geçmişteki girdiye dokun → aynı formül tekrar atılır
- [ ] **Step 6:** `npm test && npm run e2e` → PASS.
- [ ] **Step 7:** Commit `feat: formül arayüzü, döküm ve geçmiş`.

### Task 11: Telefonda doğrulama

**Files:**
- Modify: gerekirse `vite.config.ts` (`server.host: true`)

- [ ] **Step 1:** `npm run build && npx vite preview --host`. Telefon aynı Wi-Fi'de, adres Android Chrome'da açılır.
- [ ] **Step 2:** Kontrol listesi (kullanıcıyla birlikte): `1d20`, `2d20kh1+5`, `4d6dl1`, `8d6`, `20d6`, `1d100`, `1d6!` atılır. Her atış ≤ 3 sn, takılma yok, görünen yüzler dökümle aynı, çift dokunmada sayfa yakınlaşmıyor.
- [ ] **Step 3:** Bulunan sorunlar ilgili task'a geri dönülerek düzeltilir. Commit `chore: faz 0-1 telefonda doğrulandı`.
