# Little Realms 0.2.0-beta.1 — cihaz test planı

Bu sürüm, Android dokunmatik kontrolleri için hata düzeltmeleri ve regresyon testleri içerir.

## Otomatik kontroller
- TypeScript typecheck
- ESLint
- Vitest birim testleri (blok yerleştirme/çarpışma ve dokunmatik kamera/joystick)
- Vite production build

## Android gerçek cihaz kontrol listesi
1. Chrome'da oyunu aç; başlangıç ekranında `0.2.0 BETA` sürümünü doğrula.
2. Tek başıma oyna: dünya ve karakter görünmeli.
3. Sol joystick'i basılı tut: karakter kesintisiz yürümeli; bırakınca durmalı.
4. Ekranın açık sağ tarafında sürükle: kamera dönmeli; parmağı kaldırınca kamera kendi kendine dönmemeli.
5. Zıpla düğmesine dokun: karakter zıplamalı; basılı tutunca süzülmeli.
6. Kır düğmesine basılı tut: hedef bloklar tekrarlı kırılmalı; bırakınca işlem durmalı.
7. Blok seçip Koy düğmesine dokun: geçerli hedefte blok yerleşmeli; karakterin içine blok konmamalı.
8. Ana ekrana ekle / PWA'dan aç, sayfayı yenile ve kontrolleri yeniden dene.
9. Ekranı dikey-yatay çevir; HUD ve kontroller görünür kalmalı.
10. Arka plana alıp geri dön; joystick ve kamera girdisi takılı kalmamalı.

## Masaüstü kontrol listesi
- WASD, fareyle kamera, sol tık kırma, sağ tık blok koyma ve blok seçimi.
- Pencere boyutunu değiştir ve pointer lock'tan çıkıp tekrar gir.

## Bilinen doğrulama sınırı
CI simüle edilmiş pointer olaylarını ve oyun mantığını test eder. Android telefon, farklı GPU/Chrome sürümleri ve gerçek dokunmatik ekran üzerinde fiziksel test bu otomasyonun parçası değildir. Gerçek cihaz test sonucu ayrıca kaydedilmelidir.
