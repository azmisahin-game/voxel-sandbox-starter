# Project vision

Little Realms is an original, welcoming voxel sandbox for a child and family. The product should feel like a small, friendly world rather than a technical demo.

## Product principles

1. **One game across devices:** iPad Safari touch controls and Windows browser keyboard/mouse controls share one codebase.
2. **Safe by default:** no ads, tracking, public chat, stranger matchmaking, or mandatory account in the initial product.
3. **Private co-op with trusted friends:** players may invite a small group into a private world; every guest requires host approval. No public lobby, random pairing, text or voice chat.
4. **Creative freedom:** building and exploration are first-class features.
5. **Honest releases:** never advertise a feature as complete before it exists and passes its acceptance checks.
6. **Local-first privacy:** solo world saves stay on the device unless the player explicitly exports them. Shared worlds use a separate invite-only Cloudflare Worker on its Free plan; no paid server service is part of the plan.
7. **Performance before spectacle:** smooth interaction on a typical iPad matters more than expensive visual effects.

## Product identity

Working title: **Little Realms**. The repository is `azmisahin-game/voxel-sandbox-starter`. This is an original project. Do not use Minecraft logos, names in product branding, ripped textures, proprietary assets, source code, or confusingly similar trade dress.

The multiplayer implementation and safety requirements live in [MULTIPLAYER-DESIGN.md](MULTIPLAYER-DESIGN.md). The room code exists, but the Worker still needs to be deployed to the owner's Free account and tested with real devices before online play is live.
