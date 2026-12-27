# Project vision

Little Realms is an original, welcoming voxel adventure sandbox for a child and family. The product should feel like a small, beautiful world full of discoveries rather than a technical demo.

## Product principles

1. **One game across devices:** iPad Safari touch controls and Windows browser keyboard/mouse controls share one codebase.
2. **A world worth exploring:** colorful regions, landmarks, friendly creatures, hidden collectibles and small stories should reward curiosity.
3. **Low-friction play:** one-click public quick play is available for casual sessions, with a separate solo mode.
4. **Clear online safety:** public rooms may include strangers. No text chat, voice chat, direct messages, custom free-text names, public profiles or personal-data collection are included. Parents should supervise public matchmaking.
5. **Creative freedom:** building, exploration and gentle discovery are first-class features.
6. **Honest releases:** never advertise a feature as complete before it exists and passes its acceptance checks.
7. **Local-first privacy:** solo world saves stay on the device unless the player explicitly exports them. Public multiplayer worlds are temporary and peer-hosted; no paid hosting plan is part of the project.
8. **Performance before spectacle:** smooth interaction on a typical iPad matters more than expensive visual effects.

## Product identity

Working title: **Little Realms**. The repository is `azmisahin-game/voxel-sandbox-starter`. This is an original project. Do not use Minecraft or Genshin Impact branding, logos, names in product branding, ripped textures, proprietary assets, source code or confusingly similar trade dress.

The multiplayer implementation and safety requirements live in [MULTIPLAYER-DESIGN.md](MULTIPLAYER-DESIGN.md). Online quick play uses a free shared PeerJS Cloud rendezvous service; four players per room is the current design limit. The actual cross-network device experience still needs physical iPad and Windows testing.
