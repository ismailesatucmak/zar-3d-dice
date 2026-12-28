# Zar

DnD için 3D zar atıcı. Formülle atar (`2d20kh1+5`, `4d6dl1`, `8d6!`…), zarlar masada fizikle yuvarlanır. Sonuç önce güvenli rastgele sayı üreteciyle belirlenir; animasyon bu sonucu gösterir, değiştirmez.

## Telefona kurma (Android)

1. APK'yı üret: `npm run apk` → `release/zar.apk` (yaklaşık 5 MB).
2. Dosyayı telefona at (USB kablosu, Google Drive, kendine e-posta…).
3. Telefonda dosyaya dokun. Android "bilinmeyen kaynaklardan yükleme" izni isterse o uygulama (Dosyalar, Drive…) için izin ver.
4. "Zar" ikonu ana ekranda belirir. İnternet gerekmez.

Güncellemede aynı adımlar: yeni APK eskisinin üstüne kurulur, geçmiş, kayıtlı atışlar ve ayarlar korunur.

USB hata ayıklama açıksa doğrudan da kurulabilir: `adb install -r release/zar.apk`.

## Bilgisayarda kullanma

```
npm install
npm run build
npm run preview
```

Tarayıcıda `http://localhost:4173` adresini aç. Aynı Wi-Fi'deki telefondan da bilgisayarın yerel IP adresiyle (`http://<ip>:4173`) açılabilir. Bir kez açıldıktan sonra internetsiz de çalışır ve tarayıcı menüsünden "Ana ekrana ekle" ile uygulama gibi kurulabilir.

Geniş ekranda masa solda, kontroller sağda. Kısayollar:

| Tuş | İş |
|---|---|
| `Enter` | at (formül kutusunda) |
| `↑` / `↓` | geçmişteki formüller (formül kutusunda) |
| `Esc` | formül kutusunu temizle |
| `A` / `D` / `K` | Avantaj / Dezavantaj / Kritik |
| `R` | son atışı tekrarla |
| `/` | formül kutusuna geç |

## Geliştirme

| Komut | İş |
|---|---|
| `npm run dev` | geliştirme sunucusu |
| `npm test` | birim testleri (Windows'ta PowerShell'den çalıştır; Git Bash'te sürücü harfi yüzünden Vitest bozulur) |
| `npx playwright test` | telefon ve masaüstü uçtan uca testleri |
| `npm run apk` | Android APK (JDK 21 ve Android SDK gerekir; `JAVA_HOME`/`ANDROID_HOME` yoksa varsayılan kurulum yerlerine bakılır) |
| `npm run icons` | `assets/icon.svg`'den tüm ikonları üretir |
| `npm run textures` | zemin dokularını ambientCG'den (CC0) yeniden indirir |

Tasarım: `docs/superpowers/specs/`, fazların planları: `docs/superpowers/plans/`.

## Lisans

Bu proje [MIT](LICENSE) lisansıyla paylaşılmıştır. Zemin dokuları CC0 lisanslıdır, ayrıntılar [LICENSES.md](public/textures/LICENSES.md) dosyasındadır.

**Geliştirici:** [İsmail Esat Uçmak](https://github.com/ismailesatucmak)
