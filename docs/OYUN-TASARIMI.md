# Little Realms — Oyun Tasarımı ve Teknik Yön

Bu belge, Little Realms'in prototipten tutarlı ve uzun süre oynanabilir bir oyuna dönüşmesi için ürün kararlarını ve geliştirme sırasını sabitler. Her yeni özellik bu belgedeki oyun kimliğine ve kabul ölçütlerine uymalıdır.

## 1. Ürün kararı

**Tür:** Sıcak, anime-esintili fantastik keşif ve yaratıcı yaşam macerası; isteğe bağlı küçük grup eşli oyun.

**Ana vaat:** Oyuncu güzel ve yaşayan bir adayı keşfeder, sevimli karakterlerle tanışır, kendi evini ve sanat eserlerini üretir, küçük hikâyeleri tamamlar ve yaptığı şeyleri arkadaşlarıyla paylaşır.

**Görsel hedef:** Genshin Impact gibi yüksek kaliteli stilize anime-fantastik oyunların karakter okunabilirliği, renk kullanımı, animasyon akıcılığı ve çevresel atmosfer seviyesini hedeflemek; ancak tüm karakter, dünya, arayüz, müzik ve hikâye tasarımları Little Realms'e özgü ve özgün olacaktır. Bu hedef tek bir shader veya efektle değil, modelleme, rig, animasyon, malzeme, ışık, çevre sanatı ve sesin birlikte üretilmesiyle sağlanır.

**Oyun kimliği:** Little Realms yalnızca blok yerleştirme demosu veya bağımsız çizim uygulaması değildir. Keşif, karakter, dekorasyon/inşa, görevler ve sosyal paylaşım tek bir oyunun birbirine bağlı parçalarıdır.

## 2. Kapsam ve platform kararı

İlk hedef Android Chrome, iPad Safari ve Windows Chrome/Edge üzerinde çalışan tarayıcı/PWA sürümüdür. Bu nedenle ilk adımda motoru değiştirmek yerine mevcut Three.js altyapısını koruyup eksik oyun sistemlerini tamamlamak önerilir.

- Görselleştirme: Three.js + WebGL 2.
- Fizik: Rapier 3D (WebAssembly) ile gerçek çarpışma ve karakter hareketi.
- Model/animasyon aktarımı: glTF 2.0 / GLB.
- Karakter ve çevre üretimi: Blender kaynak dosyaları, optimize edilmiş GLB çıktıları.
- Yerel kayıt: IndexedDB; kayıt şeması sürümlü ve geçişleri testli.
- İlk çok oyunculu hedef: 2–4 kişilik davetli odalar; çevrimiçi kalıcı dünya ilk oynanabilir sürümün şartı değildir.

**Motor değiştirme kararı ertelenmiştir.** Three.js + Rapier ile bir dikey prototip tamamlanıp gerçek cihazlarda ölçülmeden Babylon.js veya Godot'a taşıma yapılmamalıdır. Babylon.js + Havok daha bütünleşik fizik/karakter aracı sunar; Godot ise tam oyun editörü ve yerleşik oyun iş akışı sağlar. Ancak ikisine geçiş mevcut sahne, oyun sistemleri, arayüz, kayıt ve çok oyunculu kodun yeniden kurulmasını gerektirir. Godot'un web dışa aktarımı da WebAssembly/WebGL 2 sınırlamalarına tabidir. Mevcut tarayıcı hedefi için bu aşamada yeniden yazımın getirisi kanıtlanmış değildir.

## 3. Oyun döngüsü — oyuncu neden tekrar oynar?

Ana döngü:

1. **Keşfet:** Bir biyomu, gizli bölgeyi, mağarayı veya karakteri keşfet.
2. **Topla:** Bitki, taş, kristal, kumaş, pigment ve özel hatıra parçaları edin.
3. **Üret:** Atölyelerde eşya, mobilya, dekorasyon ve inşa malzemesi üret.
4. **Tasarla ve inşa et:** Evini, bahçeni, küçük yapıları ve sanat galerini kişiselleştir.
5. **Paylaş ve tamamla:** NPC siparişlerini, bölge görevlerini ve arkadaşlarla ortak etkinlikleri tamamla.
6. **Ödül kazan:** Yeni tarifler, renkler, mobilyalar, kıyafet parçaları, ifadeler ve keşfedilecek yeni alanlar aç.

Ödüller sadece ekranda beliren puan olmamalı; dünyada görülebilen veya kullanılabilen yeni içerik sağlamalıdır. Rastgele ganimet kutusu, zorunlu günlük giriş serisi veya para harcamaya yönlendiren mekanikler ana tasarımın parçası değildir.

### İlk oynanabilir dilim

İlk dikey dilim küçük ama tamamlanmış olmalıdır:

- Tek, cilalı bir başlangıç bölgesi.
- Oyuncunun kontrol edebildiği bir ana karakter.
- En az bir konuşulabilir rehber/NPC.
- Bir kısa görev zinciri ve üç keşif nesnesi.
- Oyuncuya ait küçük bir ev/arsa.
- Kaynak toplama ve birkaç üretim tarifi.
- Resim Atölyesi'nde yapılan eseri dünyada sergileme.
- Başlangıç, keşif, üretim ve ödül arasında çalışan tek bir tam döngü.

Bu dilim keyifli olmadan haritayı büyütmek, çok sayıda biyom veya onlarca görev eklemek doğru değildir.

## 4. Hareket ve fizik — birinci teknik öncelik

Mevcut PlayerController özel yazılmış hareket ve çarpışma kontrolleri kullanır; karakter için Rapier tabanlı bir kapsül çarpıştırıcısı henüz yoktur. Mevcut hız doğrudan uygulanır; yürüme/durma ivmesi, animasyonla gerçek hız eşleştirmesi ve sabit zaman adımlı fizik simülasyonu tamamlanmış değildir. Bu, havada durma ve hareketin mekanik hissettirmesi gibi şikâyetlerle tutarlıdır.

Yeni temel:

- Karakter görsel modelinden bağımsız, yaklaşık insan boyutunda bir **kinematik kapsül** ile temsil edilir.
- Zemin, bloklar, ağaç gövdeleri, yapılar ve hareketli platformlar fizik çarpıştırıcılarına sahip olur.
- Rapier karakter denetleyicisi engelden kayma, eğimde duruş, kontrollü basamak çıkma ve zemine tutunma için kullanılır.
- Fizik sabit 60 Hz adımlarla ilerler; render kare süresi değişse bile simülasyon kararlı kalır.
- Hareket girişi ivmelenme/yavaşlama ile hız değerine dönüştürülür; havada kontrol ve yerde kontrol ayrı ayarlanır.
- Zıplamada kısa süreli coyote-time ve jump-buffer kullanılır; oyuncu kenardan yeni ayrılmışken veya tuşa çok az erken basmışken giriş kaybolmaz.
- Düşme, yere iniş, eğim, merdiven, basamak, baş çarpması, duvar kenarı, blok üzerine çıkma ve hareketli platform test edilir.
- Kamera karakteri yumuşak takip eder; duvarların içinden geçmez ve yakın planda karakteri kapatmaz.
- Süzülme bir hileli yavaş düşüş değil, belirgin giriş/çıkış animasyonu, yön kontrolü ve sınırlı aerodinamik davranışı olan ayrı bir hareket durumudur.
- Ayak sesi, iniş sesi ve yürüme animasyonu gerçek yatay hız ve temas edilen yüzeye göre tetiklenir.

**Kabul ölçütü:** Karakter düz zeminde, yokuşta, basamakta, dar geçitte ve zıplama inişinde zemine oturur; görünür biçimde havada asılı kalmaz; duvar/ağaç içine girmez; yön değiştirirken aniden kaymaz. Otomatik testler yanında gerçek Android ve iPad cihazında elle test yapılır.

## 5. Karakter kalitesi ve animasyon

Mevcut karakter procedural kapsül/küre geometrilerinden oluşur; yüz, saç, kıyafet ve yürüyüş hareketi bu yöntemle sınırlıdır. Bu karakterin üstüne yalnızca daha fazla renk eklemek hedeflenen kaliteye ulaştırmaz.

Yeni yaklaşım:

- Önce tek bir özgün ana karakter tasarlanır; oranları, silüeti, yüzü, saç tutamları, kıyafet katmanları, aksesuarları ve renk paleti tutarlı bir sanat rehberine bağlanır.
- Karakter Blender'da düzgün topoloji, UV, materyal, iskelet ve yüz ifadeleriyle hazırlanır; GLB olarak oyuna aktarılır.
- Başlangıç animasyon seti: idle, start-walk, walk, run, stop, turn, jump-start, rise/fall, land, glide-start, glide-loop, glide-land ve birkaç emote.
- Animasyonlar AnimationMixer ile çapraz harmanlanır; sadece oyuncu tuşuna değil gerçek hız, yön, havadaki durum ve zemine temas bilgisine tepki verir.
- Saç, pelerin ve aksesuarlar için ölçülü ikincil hareket kullanılır; mobil cihaz performansı korunur.
- Yüzde göz, kaş, ağız ve temel duygu ifadeleri bulunur; NPC konuşmalarında yüz/poz tepkisi verilir.
- Önce ana karakter bitirilir; ardından aynı teknik kaliteyle bir rehber ve birkaç NPC yapılır. Çok sayıda düşük kaliteli karakter eklenmez.
- Kıyafet, saç, aksesuar ve renk değiştirme gerçek model parçalarını/uygun varyantları kullanır; yalnızca bütün gövdeyi tek renge boyamakla sınırlı kalmaz.

**Kabul ölçütü:** Karakter dururken, yürürken, koşarken, dönerken, zıplarken ve süzülürken doğal görünür; ayaklar kaymaz; ayak tabanları zemine oturur; animasyon geçişlerinde ani poz sıçraması olmaz.

## 6. Dünya ve görsel sanat

Mevcut dünya küçük, blok tabanlı ve büyük ölçüde prosedürel geometrilerle üretilmiştir. Bu yöntem prototip için hızlıdır fakat anime-fantastik el yapımı dünya kalitesini tek başına sağlayamaz.

Önerilen hibrit dünya:

- Dağ, vadi, kıyı, yol ve çayırlar daha akıcı, optimize edilmiş arazi yüzeyleriyle oluşturulur.
- Blok/grid sistemi oyuncunun inşa ettiği yapıların bir aracı olarak kalır; bütün doğal dünya küp yığınları gibi görünmek zorunda değildir.
- Ana rotalar, ev alanı, küçük köy, önemli yapılar ve görev noktaları el yapımı sahne öğeleriyle tasarlanır.
- Ağaç, çiçek, taş, çalı, mantar, lamba ve küçük dekorlar tematik setler halinde üretilir.
- Toon/stilize malzeme, renk rampası, kontrollü kontur, rim light ve yumuşak gölge gibi yöntemler sanat yönüyle birlikte uygulanır.
- Su, rüzgâr, bulut, yaprak, ışık parçacıkları ve mevsimsel efektler hareketli dünyayı destekler; ekranı efektle doldurmaz.
- Önce tek bölge görsel olarak tamamlanır; sonra yeni biyomlar aynı kalite standardıyla eklenir.

Performans kuralları: düşük/orta/yüksek kalite profilleri, görünürlük mesafesi, instancing, LOD, sıkıştırılmış doku/mesh ve gölge bütçesi kullanılır. Mobil cihazlarda gerçek cihaz profili olmadan pahalı post-processing açılmaz.

## 7. Resim Atölyesi — oyunun içindeki bir sistem

Resim Atölyesi ayrı bir ürün veya oyun dışı uygulama değildir. Oyuncu dünyadaki bir tasarım masasına, şövale veya rehberin atölyesine yaklaşarak onu açar. Arayüz geçici olarak tam ekran olabilir; fakat kayıt, envanter, görevler ve dünya ile aynı oyuna aittir.

İki farklı üretim aracı birbirine karıştırılmamalıdır:

### A. Resim Atölyesi — ilk sürüm

- Serbest çizim, renk, fırça kalınlığı, silgi, geri al ve yeniden yap.
- Çizim bir **eser öğesi** olarak kaydedilir; sadece PNG indirmekle kalmaz.
- Oyuncu bir çerçeve seçer ve resmi kendi evi, odası veya ortak galeride duvara asar.
- Eser, dünya kaydında ve özel odada izin verilen boyut/format sınırlarıyla saklanır.
- NPC siparişleri belirli renk, tema veya ölçüde resim ister. Sipariş tamamlanınca oyuncu pigment, çerçeve, dekor veya ilham puanı kazanır.
- PNG dışa aktarma ek özellik olarak kalır; oyundaki eserin kendisi kayıt sisteminden yönetilir.

### B. Mimari Plan Masası — sonraki sürüm

- Serbest çizimi sihirli biçimde 3D binaya çevirme vaadi verilmez.
- Bunun yerine grid tabanlı plan aracı sunulur: duvar, zemin, pencere, kapı, merdiven, çatı ve dekor modülleri seçilir.
- Planın dünyadaki hayalet önizlemesi gösterilir; oyuncu döndürür, boyutunu ve konumunu ayarlar.
- Onaylandığında gerekli malzemeler envanterden düşülür ve yapı oluşturulur.
- Paylaşılan planlar arkadaşlarla birlikte inşa edilebilir.

**Önemli ürün kararı:** Resim Atölyesi ve Mimari Plan Masası aynı oyun içi Atölye binasının iki ayrı masası olabilir; fakat çıktıları farklıdır. Birincisi duvara asılan sanat eseri, ikincisi dünyada inşa edilen yapıdır.

## 8. Envanter, üretim ve ödüller

- Toplanan kaynaklar adetli envanter yığınlarına girer.
- Hotbar, yalnızca malzeme seçimi değil; oyuncunun sahip olduğu ve kullanabildiği eşyaları gösterir.
- Üretim tezgâhında tarif ve gereksinimler açıkça görünür.
- Görevler; keşif, toplama, üretim, inşa, NPC yardımı ve sanat siparişleri kategorilerine ayrılır.
- Ödüller: yeni tarif, yapı parçası, mobilya, boya/pigment, kıyafet, aksesuar, ifade, ev dekoru ve yeni keşif bölgesi.
- Ödül ilerlemesi yerel kayıtta saklanır. Oyuncu çevrimdışı oynadığında da tek oyunculu ilerleme kaybolmaz.
- Bir çizim yapmak tek başına otomatik ve sınırsız kaynak üretmez; ödül, tamamlanan siparişin açık hedeflerine veya oyuncunun sergilediği esere bağlıdır.

## 9. Ses ve atmosfer

Mevcut ses sistemi Web Audio ile üretilen kısa tonlar ve sentetik rüzgâr/drone katmanlarından oluşur. Bu, sesin teknik olarak çalıştığını gösterir; tamamlanmış bir oyun ses tasarımı değildir.

Ses katmanları:

- **Müzik:** Ana tema, sakin keşif, köy/atölye, gizemli alan ve özel etkinlik için özgün veya lisansı açık müzik parçaları; bölgeye göre yumuşak geçiş.
- **Ortam:** Kuşlar, böcekler, rüzgâr, yaprak, su, mağara yankısı ve uzaktaki yaşam; konum ve biyoma göre değişir.
- **3D ses:** Su, NPC, hayvan, kapı, mekanizma ve çevre olayları oyuncunun konumuna göre uzaktan/yakından duyulur.
- **Karakter:** Çim, taş, kum ve ahşap üzerinde farklı ayak sesleri; zıplama, iniş, kıyafet/pelerin ve etkileşim sesleri.
- **Arayüz ve üretim:** Envanter, tarif, çizim, boya, blok/nesne yerleştirme, ödül ve görev tamamlanması için kısa ama ayırt edilebilir sesler.
- **Duygu:** Önemli keşifte kısa müzikal vurgu, NPC karşılaşmasında tema, görev sonunda olumlu geri bildirim.

Ses ayarlarında ana ses, müzik, ortam ve efekt ayrı ayrı kısılabilir. Mobilde ilk kullanıcı etkileşiminden sonra başlatma ve arka plana geçiş davranışı test edilir.

## 10. Çok oyunculu ve kayıt sınırları

Mevcut oda modeli tarayıcıdaki bir oyuncuyu ev sahibi yapar; oda geçici ve dört oyuncuyla sınırlıdır. GitHub Pages tek başına kalıcı oyun sunucusu değildir. Kalıcı ortak dünya, sunucu tarafında kayıt ve doğrulanmış envanter/ödül gerektirir.

Aşamalandırma:

1. Önce tek oyunculu oyun döngüsü ve yerel kayıt güvenilir olur.
2. Sonra davetli özel odada hareket, inşa, çizim, görev ve ödül senkronizasyonu test edilir.
3. Oyuncuların oda sahibi çevrimdışıyken de gireceği kalıcı dünya istenirse ayrı bir backend ve sunucu taraflı dünya kaydı planlanır.

Çocuk/aile odağı korunur: serbest metin sohbeti, sesli sohbet, açık profil, reklam, izleyici takibi ve gereksiz kişisel veri toplama eklenmez. Arkadaş odaları davet bağlantısı ve açık izinle çalışır.

## 11. Geliştirme sırası

### Aşama 0 — tasarım ve ölçüm
- Bu belge ürün kararı olarak kabul edilir.
- Hareket, kamera, karakter görünümü, dünya ve ses için başlangıç ekran görüntüsü/video ve performans ölçümü kaydedilir.
- Android, iPad ve Windows hedef cihazları belirlenip fiziksel test planı hazırlanır.

### Aşama 1 — gerçek hareket temeli
- Rapier 3D entegrasyonu ve kinematik kapsül.
- Sabit zaman adımlı fizik.
- Zemin/eğim/basamak/duvar/baş çarpması/iniş/yerleştirilen blok çarpışması.
- Yürüyüş ivmesi, zıplama pencereleri, kamera çarpışması ve gerçek hızdan animasyon sinyali.
- Birim testleri, tarayıcı testleri ve fiziksel cihaz testi.

### Aşama 2 — tek kaliteli ana karakter
- Blender/GLB karakter varlık hattı.
- Rig, yüz, saç, kıyafet ve temel animasyon seti.
- AnimationMixer ile geçişler ve karakter özelleştirme.
- Uzak oyuncularda animasyon durumunun doğru harmanlanması.

### Aşama 3 — ilk cilalı bölge
- El yapımı arazi/landmark/bitki/prop seti.
- Stilize malzeme ve ışık.
- LOD/instancing ve mobil performans profili.
- Bölgeye özgü çevresel sesler.

### Aşama 4 — çalışan oyun döngüsü
- Envanter yığınları, kaynak toplama, tarif ve tezgâhlar.
- NPC görevleri, ödül ve kayıt.
- Tek ev alanı, dekorasyon ve kişiselleştirme.
- Baştan sona oynanabilir kısa görev zinciri.

### Aşama 5 — Atölye entegrasyonu
- Resim Atölyesi'ndeki çizimi dünya kaydında eser öğesine dönüştür.
- Çerçeveye yerleştir ve ev/galeride sergile.
- NPC sanat siparişleri ve ödül sistemi.
- Daha sonra grid tabanlı Mimari Plan Masası.

### Aşama 6 — ses, atmosfer ve sosyal cilalama
- Özgün/lisansı açık müzik ve konumsal sesler.
- Bölgesel ortam katmanları, ayak sesi ve etkileşim sesleri.
- Özel oda senkronizasyonu ve gerçek ağ testi.
- Android/iPad/Windows performans ve erişilebilirlik kontrolü.

## 12. Genel kalite kapısı

Bir özellik yalnızca ekranda göründüğü için tamamlanmış sayılmaz. Her aşama için:

- Typecheck, lint, birim testi ve production build başarılı olmalı.
- Kritik hareket/etkileşim Playwright veya uygun otomatik testle doğrulanmalı.
- En az bir gerçek hedef cihazda fiziksel kabul testi yapılmalı.
- Mobil performans, bellek ve uzun oturum davranışı ölçülmeli.
- Kaydet/yükle/yeniden başlat sonrası ilerleme korunmalı.
- Çok oyunculu özellikler iki gerçek cihaz ve ayrı ağlarda test edilmeden tamamlandı sayılmamalı.
- Bilinen eksikler README ve cihaz test belgesinde açıkça yazılmalı.

## 13. Teknik referanslar

- Rapier JavaScript karakter denetleyicisi: https://rapier.rs/docs/user_guides/javascript/character_controller/
- Rapier JavaScript kurulumu: https://rapier.rs/docs/user_guides/javascript/getting_started_js/
- Three.js GLTFLoader: https://threejs.org/docs/pages/GLTFLoader.html
- Three.js animasyon sistemi: https://threejs.org/manual/pages/animation-system.html
- Three.js positional/global audio: https://threejs.org/docs/pages/Audio.html
- Babylon.js Havok entegrasyonu (alternatif motor araştırması): https://doc.babylonjs.com/features/featuresDeepDive/physics/havokPlugin/
- Godot web dışa aktarımı (alternatif motor araştırması): https://docs.godotengine.org/en/4.4/tutorials/export/exporting_for_web.html
