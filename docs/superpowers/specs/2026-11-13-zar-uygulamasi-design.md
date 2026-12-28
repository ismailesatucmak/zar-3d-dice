# DnD Zar Uygulaması — Tasarım Dokümanı

Tarih: 2026-11-13

## 1. Amaç ve neden

Kullanıcı DnD oturumlarında Dungeon Master. Masada sık ve çeşitli zar atışları yapıyor ve bunları
telefonundan (Android) hızlıca, formül yazarak (`3d6+3`, `1d20-1`) atmak istiyor. Atış görsel olarak
tatmin edici olmalı: zarlar 3D olarak ekranda gerçekten yuvarlanmalı. Ama görsellik sonucun adilliğini
asla etkilememeli.

Uygulama yalnızca kullanıcıya özel. Paylaşım, hesap ya da sunucu yok.

## 2. Hedefler

- Formülle atış: zar adedi, yüz sayısı ve modifier (`3d6+3`, `2d8+1d4-2`).
- 5e masasında kullanılan gelişmiş notasyonların hepsi (bkz. §6).
- 3D, fizikli, ekranda yuvarlanan zarlar.
- Kriptografik olarak adil sonuçlar (bkz. §5).
- Hazır zar temalarından seçim (renk, malzeme, desen, rakam rengi).
- Hazır zemin seçimi (keçe, ahşap, taş vb.).
- Mobil öncelikli (Android). Aynı uygulama PC tarayıcısında da çalışır.
- İnternetsiz çalışır.
- Arayüz Türkçe.

## 3. Hedef dışı

- Çok oyunculu, paylaşım, oyunculara sonuç gönderme.
- Kullanıcı hesabı ya da bulut senkronizasyonu.
- Kullanıcının sıfırdan tema tasarlaması veya görsel yüklemesi (yalnızca hazır temalar).
- iOS'a özel paketleme.
- Çoklu dil.

## 4. Başarısızlık sayılacak durumlar (anti-hedefler)

- Sonucun fiziğe veya animasyona bağlı olması, dolayısıyla adilliğin kanıtlanamaması.
- Telefonda takılan veya 3–4 saniyeden uzun süren atışlar. Oyun akışını bozar.
- Formül yazmanın masada hantal olması. Sık atışlar tek dokunuşla yapılabilmeli.
- Ekranda görünen zar yüzü ile sonuç panelindeki sayının uyuşmaması.

## 5. Adillik mekanizması (temel karar)

1. Her zarın sonucu atıştan **önce** `crypto.getRandomValues` ile belirlenir. Modulo yanlılığını
   önlemek için reddetme örneklemesi (rejection sampling) kullanılır.
2. Fizik simülasyonu rastgele başlangıç koşullarıyla (konum, hız, dönüş) **önceden ve görünmeden**
   koşturulur, zar durana kadar her karenin pozisyonu kaydedilir.
3. Zarın durduğunda üstte kalan yüzü tespit edilir. Yüzlerin numaraları, o yüze 1. adımda belirlenen
   sonuç gelecek şekilde yeniden eşlenir (rakam dokuları ya da UV düzeni değiştirilir; zarın geçerli
   bir zar olarak kalması, yani karşılıklı yüzlerin toplamı kuralı ve benzeri, gözetilir).
4. Kaydedilen hareket ekranda oynatılır. Görünen animasyon gerçek fizik, sonuç ise adil üreticiden gelir.

d4 için okuma kuralı "üstteki köşe", d10 için 0–9, d100 için onlar ve birler basamağı olarak iki ayrı
d10 kullanılır (`00` + `0` = 100).

Sonuç üretimi (RNG + notasyon değerlendirme) 3D katmandan tamamen bağımsız, saf TypeScript modüldür ve
birim testleriyle doğrulanır. 3D katman yalnızca "bu zar, bu sonucu göstersin" komutunu alır.

## 6. Zar notasyonu

| Notasyon | Anlamı | Örnek kullanım |
|---|---|---|
| `NdX` | N adet X yüzlü zar | `3d6` |
| `+k` / `-k` | Sabit modifier | `1d20+5` |
| Karma ifade | Birden çok zar grubu ve modifier | `2d8+1d6+3` |
| `kh` / `kl` | En yüksek / en düşük N tanesini tut | `2d20kh1` (avantaj), `4d6kh3` (stat) |
| `dh` / `dl` | En yüksek / en düşük N tanesini at | `4d6dl1` |
| `r` / `ro` | Belirtilen değer(ler)i yeniden at / bir kez yeniden at | `2d6ro<2` (Great Weapon Fighting) |
| `!` | Patlayan zar (maks gelirse bir zar daha) | `1d6!` |
| `min` | Alt sınır | `1d8min2` (Elemental Adept) |
| `d%` / `d100` | Yüzdelik zar | `1d100` |

Kısayollar:
- **Avantaj / Dezavantaj düğmesi**: d20 atışını `2d20kh1` / `2d20kl1` yapar.
- **Kritik düğmesi**: ifadedeki zar adetlerini ikiye katlar, modifier'ları değiştirmez.

**Notasyon lehçesi: Roll20 uyumlu** (Claude'un kararı; en yaygın biçim):
- `r` koşul sağlandıkça yeniden atar (sınırsız, güvenlik için 100 yineleme tavanı). `ro` yalnızca bir kez atar.
- Koşullar: düz sayı (`r1`), `<n`, `>n`, `=n`.
- `!` birikmez, ayrı zar ekler. Zincir 100 ek zarla sınırlı.
- `kh` / `kl` / `dh` / `dl` sayı almazsa 1 kabul edilir.
- Değiştiriciler zar grubuna sırayla uygulanır: önce yeniden atma ve patlama, sonra tutma ve atma, en son `min`. Örnek: `4d6r1kh3`.
- Geçersiz formül sessizce hesaplanmaz. Hatalı kısım işaretlenir ve atış yapılmaz.

**Kritik ve avantaj kuralı** (Claude'un kararı; 5e kuralına göre):
- Kritik düğmesi d20 içermeyen zar gruplarının adetini ikiye katlar (`1d8+2d6+3` → `2d8+4d6+3`). d20 grupları ve modifier'lar değişmez.
- Avantaj ve dezavantaj yalnızca tek d20 içeren gruba uygulanır.
- Avantaj ve kritik aynı anda açık olabilir. Avantaj ile dezavantaj birbirini kapatır.
- Düğmeler formül metnini değil, ayrıştırılmış ifade ağacını dönüştürür.

**3D'de yeniden atma ve patlama** (Claude'un kararı): İlk atış durduktan sonra yeniden atılan veya
patlayan zarlar ikinci bir dalga olarak masaya atılır. Yeniden atılan eski zar soluklaşır. Ek
dalgalar hızlandırılmış oynatılır, toplam süre ≤ 3 sn. 3 dalgadan sonrası 3D'siz yalnızca dökümde gösterilir.
Oynatma katmanı baştan çok aşamalı (dalga dizisi) olarak tasarlanır.

Sonuç dökümü her zarı ayrı gösterir. Atılan veya tutulmayan zarlar üstü çizili, yeniden atılanlar
işaretli, doğal 20 ve doğal 1 vurgulu.

Ekranda aynı anda yuvarlanan zar sayısı performans için sınırlıdır (öneri: 20). Fazlası 3D'siz
hesaplanıp dökümde gösterilir.

## 7. Ekranlar ve akış

Ana ekran (telefon, dikey):

```
┌───────────────────────────┐
│                           │
│      3D zar masası        │  ← zemin burada, zarlar burada yuvarlanır
│                           │
├───────────────────────────┤
│  Sonuç: 17                │
│  1d20(12) + 5             │
├───────────────────────────┤
│ [d4][d6][d8][d10][d12][d20][d100] │ ← dokununca formüle ekler
│ [ 2d20kh1+5          ][AT]│
│ [Avantaj][Dezav.][Kritik] │
│ Kayıtlı: [Goblin saldırı] [Ateş topu] … │
└───────────────────────────┘
```

- **Geçmiş**: son atışlar listesi; dokununca aynı formül tekrar atılır.
- **Kayıtlı atışlar**: isim + formül (ör. "Goblin saldırısı: 1d20+4"). Ekleme, düzenleme, silme.
- **Ayarlar**: zar teması, zemin, ses açık/kapalı, titreşim açık/kapalı.
- **PC düzeni**: geniş ekranda kontroller yanda; klavye kısayolları (Enter = at, geçmişte ↑).

Tüm veriler (ayarlar, kayıtlı atışlar, geçmiş) cihazda yerel olarak saklanır.

## 8. Temalar

Uygulamaya hazır olarak gömülür, kullanıcı listeden seçer:

- **Zar temaları (~6)**: örneğin klasik beyaz/siyah, kırmızı yakut, obsidyen ve altın rakam, mermer,
  kemik/fildişi, mor kristal. Malzeme (mat, parlak, yarı saydam), gövde rengi, rakam rengi, desen dokusu.
- **Zeminler (~5)**: yeşil keçe, koyu ahşap, taş, deri, parşömen.
- Dokular yalnızca CC0 lisanslı kaynaklardan (Poly Haven, ambientCG) alınır, mobil için küçültülür.

Temalar veri dosyası olarak tanımlanır, yeni tema eklemek kod değişikliği gerektirmez.

## 9. Yaklaşımlar

| Yaklaşım | Artı | Eksi |
|---|---|---|
| **A. Özel: Vite + TypeScript + Three.js + cannon-es, PWA + Capacitor ile Android APK** (seçilen) | Adillik mekanizması (§5) tam kontrolde; hafif; tek kod tabanı ile telefon ve PC | Zar geometrisi, rakam dokuları ve yüz eşleme elle yazılır |
| B. Hazır kütüphane (`@3d-dice/dice-box`) | Temalar ve notasyon hazır, hızlı başlangıç | Sonucu fizikten okur, bu yüzden §5 kontrolümüzde değil; Babylon + Ammo ağır; özelleştirme kütüphane sınırında kalır |
| C. Flutter / React Native yerel uygulama | Yerel his | 3D zar fiziği ekosistemi zayıf, PC için ayrı iş |

**Karar: A.** Gerekçe: "rastgelelik bozulmasın" şartı sonuç ile animasyonun ayrılmasını gerektiriyor.
Bu, kendi oynatma katmanımızla en temiz şekilde yapılır. Web tabanı da telefon ve PC'yi tek kodla
karşılıyor. Bu yaklaşım Claude'un kararıdır; kullanıcı teknik seçimi Claude'a bıraktı.

## 10. Teslim şekli

- **Android**: Capacitor ile paketlenmiş APK. Kullanıcı kendi telefonuna kurar, Play Store yok.
  Ara aşamada PWA olarak Chrome "Ana ekrana ekle" ile de kullanılabilir.
- **PC**: aynı build tarayıcıda açılır (yerel olarak `npm run preview` veya istenirse ücretsiz statik
  hosting). Hosting seçimi Faz 4'te yapılacak.

## 11. Yol haritası

| Faz | Teslim | Bitti sayılması için |
|---|---|---|
| 0. Prototip | Telefonda tek bir d20, fizikle yuvarlanıyor; §5 mekanizması çalışıyor | Görünen yüz her zaman RNG sonucuyla aynı; Android Chrome'da akıcı |
| 1. Çekirdek | Tüm zar tipleri, notasyon ayrıştırıcı (§6), sonuç dökümü, geçmiş | Notasyon testleri geçiyor; karma ifadeler doğru |
| 2. Özelleştirme | Zar temaları, zeminler, ayarların saklanması | Tema ve zemin değişimi anında, kalıcı |
| 3. DM araçları | Kayıtlı atışlar, avantaj/dezavantaj/kritik düğmeleri, ses ve titreşim | Sık atış tek dokunuşla |
| 4. Paketleme | PWA (internetsiz), PC düzeni ve kısayollar, Capacitor APK | APK telefonda kuruluyor ve internetsiz çalışıyor |

## 12. Kısıtlar

- Hedef cihaz: orta segment Android telefon. Atış animasyonu ≤ 3 sn, akıcı kare hızı.
- Tüm varlıklar ücretsiz ve ticari kullanıma uygun lisanslı (CC0 / MIT / OFL).
- Ağ bağlantısı gerekmez.

## 13. Builder'a bırakılanlar

- Klasör yapısı, durum yönetimi, test kurulumu ayrıntıları.
- Zar geometrilerinin üretimi ve rakam dokularının çizimi (canvas ile üretme önerilir).
- Kesin tema renkleri ve doku seçimi (§8 çerçevesinde).
- Ses efektleri (CC0 kaynaklardan).
