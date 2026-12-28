# Roadmap

Status is deliberately conservative. Code-only milestones may be marked complete while device acceptance remains unchecked.

## Ürün yönüne göre sıradaki geliştirme sırası

Ürün kimliği, teknik seçimler ve Atölye'nin işlevi için önce [OYUN-TASARIMI.md](OYUN-TASARIMI.md) okunmalıdır. Eski sürüm başlıkları tamamlanmış prototip geçmişini gösterir; bunlar tam oyun kalitesi veya fiziksel cihaz kabulü anlamına gelmez.

1. **Hareket ve fizik:** Rapier 3D kinematik kapsül, sabit zaman adımı, eğim/basamak/iniş/duvar testleri ve kamera çarpışması.
2. **Ana karakter:** Özgün GLB/rig, gerçek yürüyüş-koşu-zıplama-iniş animasyonları ve animasyon harmanlama.
3. **İlk cilalı bölge:** Hibrit akıcı arazi, el yapımı çevre öğeleri, tutarlı stilize malzemeler ve mobil performans profili.
4. **Oynanış döngüsü:** Envanter yığınları, kaynaklar, tarifler, NPC görevleri, görünür ödüller ve güvenilir kayıt.
5. **Atölye entegrasyonu:** Çizimlerin kayıtlı dünya eşyası olarak çerçeveye yerleştirilmesi; ardından ayrı grid tabanlı mimari plan aracı.
6. **Ses ve ortak oyun:** Konumsal ortam sesleri, özgün/lisanslı müzik, gerçek cihaz ve ayrı ağ kabul testleri.

Önce tek bir küçük bölge ve tam bir görev/ödül döngüsü cilalanır. Bu dikey dilim keyifli ve kararlı olmadan yeni biyom veya büyük harita eklenmez.

## v0.1.0 — playable foundation

- [x] Vite + TypeScript + Three.js project skeleton
- [x] Keyboard/touch movement and camera look foundation
- [x] Block mining, placement and local save/load
- [x] JSON world backup import/export
- [x] PWA shell, CI, Pages deployment and unit-test foundation
- [ ] Test on a real iPad and Windows browser

## v0.2.0 — richer Creative world

- [x] Expanded 39×39 generated island with meadow, sun-dune and frost-peak biomes
- [x] Twelve building materials, including brick, marble, glass and glowstone
- [x] Crystal sanctuary, sunstone ruins, lagoon, clouds and day/night sky
- [x] Procedural bunnies, butterflies and Pırıltı guide spirit
- [x] Selective material-batch rebuild for faster block edits
- [x] Two-row twelve-slot hotbar for mobile screens
- [x] First horizontal collision layer for trees and placed blocks
- [x] Five collectible star shards and local/shared progress
- [ ] Chunk streaming beyond the starter island
- [ ] Full capsule collision, terrain step handling and reliable block targeting
- [ ] Inventory stacks, persistent hotbar state and named local save slots
- [ ] More structural pieces: stairs, doors, lights, windows and rounded forms
- [ ] Physical iPad/Windows performance and interaction test

## v0.3.0 — private co-op rooms

- [x] PeerJS client integration using free shared PeerJS Cloud signaling
- [x] Random room identifiers and secret invitation tokens
- [x] Shareable invitation URL and browser-side token validation
- [x] Four players per private room
- [x] Player movement and block state synchronization
- [x] Shared star-shard collection
- [x] Shared drawing stroke synchronization and bounded late-join snapshot
- [x] Player-owned undo and host-only clear for the shared canvas
- [x] Host kick, lock and close controls
- [ ] Cross-network two-client tests on separate home Internet connections
- [ ] Physical iPad Safari ↔ Windows Chrome/Edge playtest
- [ ] Host migration, reconnect and durable shared-world persistence

## v0.4.0 — character feel and atmosphere

- [x] Third-person follow camera and mouse/touch orbit
- [x] Procedural humanoid avatar with walk and idle motion
- [x] Eight outfit palette choices and three hairstyle variants
- [x] Room-side unique outfit assignment for the first four players
- [x] Wind-cape deployment and forward-steered glide
- [x] Synthesized ambience, jump/build/collect sounds and mute control
- [ ] More advanced outfits, accessories and character body types
- [ ] Emotes and character pose/photo mode
- [ ] Longer guide dialogue and side quests
- [ ] More animals and simple interactions
- [ ] Additional musical layers and independent volume control

## v0.5.0 — social creative world

- [x] Shared drawing studio with palette, eraser, undo, host clear and PNG export
- [x] Solo drawing history saved locally
- [ ] Place saved drawings as framed art inside player-built spaces
- [ ] Gallery rooms and group-created architecture showcases
- [ ] Co-op parkour, exploration and timed collection challenges
- [ ] Photo mode and shareable in-game postcards
- [ ] Optional sky-volleyball mini-game for friends

## v0.6.0 — Survival and deeper progression

- [ ] Distinct Creative and optional Survival rules
- [ ] Crafting recipes, crafting stations and progression
- [ ] Inventory stacks and persistent world entities
- [ ] Weather and more environmental events
- [ ] Shared, validated Survival rules for co-op

## v0.8.0 — device, network and offline hardening

- [ ] Physical iPadOS Safari testing
- [ ] Windows Chrome and Edge testing
- [ ] PWA installation and offline solo launch tests
- [ ] Network interruption, reconnect and host-loss testing
- [ ] Large-world save/load and import/export stress testing
- [ ] Accessibility, reduced motion and performance presets
- [ ] Child-safety review of invitations, privacy defaults and room moderation

## v1.0.0 — release

- [ ] All advertised features implemented and verified
- [ ] No critical or high-severity open defects
- [ ] Release notes, support instructions and known limitations
- [ ] GitHub Pages release and tagged downloadable web build
- [ ] Cross-network multiplayer acceptance tests pass
